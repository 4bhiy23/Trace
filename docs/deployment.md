# Deploying Trace (Vercel Frontend + VPS Backend via GHCR, Docker Compose & Nginx)

Trace deploys as two parts:

1. **Frontend (`@trace/web`)** on **Vercel** (`apps/web`, auto-deployed from Git).
2. **Backend + Live Yjs Rooms (`@trace/server`) + PostgreSQL 16** on a **VPS** using **GHCR**, **Docker Compose** ([compose.prod.yaml](../compose.prod.yaml)), and **Nginx** ([deploy/nginx/trace-api.conf](../deploy/nginx/trace-api.conf)).

> Keep the `api` service as a single container. Hocuspocus holds active Yjs rooms in memory per database (see `docs/trace.md`).

---

## Architecture & CI/CD Flow

```text
Push to main
  └─ GitHub Actions (.github/workflows/ci-cd.yml)
       ├─ 1. quality: format:check, lint, typecheck, turbo build
       ├─ 2. test-server: Drizzle migrations + server tests against Postgres 16
       ├─ 3. build-and-push: builds ./Dockerfile -> pushes to ghcr.io/<owner>/trace-server
       └─ 4. deploy-vps: syncs compose.prod.yaml + .env from GitHub Secrets,
                         pulls image on VPS, runs docker compose up -d,
                         verifies http://127.0.0.1:8085/api/health
```

- On **Pull Requests to `main`**: runs `quality`, `test-server`, and verifies `./Dockerfile` builds cleanly (without pushing or deploying).
- On **Pushes to `main`** (or manual `workflow_dispatch`): runs all checks, pushes the verified image to GHCR, and deploys to the VPS.

---

## 1. One-Time VPS Setup (Ubuntu / Debian)

### Install Docker, Compose, Nginx & Certbot

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg nginx certbot python3-certbot-nginx

# Install Docker Engine + Docker Compose plugin
curl -fsSL https://get.docker.com | sudo sh
```

### Create a Deploy User & Directory

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy
sudo mkdir -p /opt/trace
sudo chown deploy:deploy /opt/trace
```

Generate a dedicated SSH key pair for GitHub Actions (on your local machine):

```bash
ssh-keygen -t ed25519 -C "github-actions-trace" -f ~/.ssh/trace_vps_deploy
```

- Copy the **public** key (`trace_vps_deploy.pub`) into `/home/deploy/.ssh/authorized_keys` on the VPS (`chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys`).
- Save the **private** key (`trace_vps_deploy`) as the `VPS_SSH_KEY` GitHub Secret.

### Configure Firewall (UFW)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

> Port `8085` is bound to `127.0.0.1` only in `compose.prod.yaml` (forwarding to container port `4000`), and PostgreSQL has no host port exposed. All external traffic enters through Nginx on ports `80`/`443`.

### Configure Nginx & HTTPS

1. Copy [deploy/nginx/trace-api.conf](../deploy/nginx/trace-api.conf) to `/etc/nginx/sites-available/trace-api.conf` on the VPS and replace `api.yourdomain.com` with your API domain.
2. Enable the site and test the config:

```bash
sudo ln -s /etc/nginx/sites-available/trace-api.conf /etc/nginx/sites-enabled/trace-api.conf
sudo nginx -t
sudo systemctl reload nginx
```

3. Point your DNS `A` record for `api.yourdomain.com` to the VPS public IP, then issue a Let's Encrypt certificate:

```bash
sudo certbot --nginx -d api.yourdomain.com
```

Nginx is configured with `Upgrade` / `Connection` headers and `3600s` read/send timeouts so Hocuspocus/Yjs WebSocket connections stay open.

---

## 2. GitHub Actions Secrets

Add these under **GitHub → Settings → Secrets and variables → Actions**:

### VPS & Registry Secrets

| Secret           | Required | Example / Notes                                                                             |
| ---------------- | -------- | ------------------------------------------------------------------------------------------- |
| `VPS_HOST`       | Yes      | VPS IP address or hostname                                                                  |
| `VPS_USER`       | Yes      | `deploy`                                                                                    |
| `VPS_SSH_KEY`    | Yes      | Private SSH key matching `/home/deploy/.ssh/authorized_keys`                                |
| `VPS_PORT`       | No       | Defaults to `22`                                                                            |
| `VPS_DEPLOY_DIR` | No       | Defaults to `/opt/trace`                                                                    |
| `GHCR_TOKEN`     | No       | Optional PAT with `read:packages` (CI falls back to `github.token` automatically for pulls) |

### Application & Database Secrets (Synced to `/opt/trace/.env` on Deploy)

| Secret                | Required | Example / Notes                                                                      |
| --------------------- | -------- | ------------------------------------------------------------------------------------ |
| `POSTGRES_PASSWORD`   | Yes      | URL-safe random password (e.g. `openssl rand -hex 24`)                               |
| `POSTGRES_DB`         | No       | Defaults to `trace`                                                                  |
| `POSTGRES_USER`       | No       | Defaults to `trace`                                                                  |
| `AUTH_SESSION_SECRET` | Yes      | At least 32 random chars (e.g. `openssl rand -hex 32`)                               |
| `SESSION_TTL_DAYS`    | No       | Defaults to `7`                                                                      |
| `API_URL`             | Yes      | `https://api.yourdomain.com`                                                         |
| `WEB_URL`             | Yes      | `https://app.yourdomain.com` (or your Vercel URL)                                    |
| `COOKIE_DOMAIN`       | No       | Set only if frontend & backend share a custom parent domain (e.g. `.yourdomain.com`) |
| `KAEL_ISSUER_URL`     | Yes*     | Your Kael OIDC issuer URL                                                            |
| `KAEL_CLIENT_ID`      | Yes*     | Kael OIDC client ID                                                                  |
| `KAEL_CLIENT_SECRET`  | Yes*     | Kael OIDC client secret                                                              |
| `RESEND_API_KEY`      | No       | Workspace invite emails                                                              |
| `RESEND_FROM_EMAIL`   | No       | `Trace <noreply@yourdomain.com>`                                                     |

\* Required when Kael OIDC authentication is enabled.

---

## 3. Migrating from Render to the VPS

Follow this order to switch cleanly from Render + Render Postgres to the VPS:

1. **First deploy to VPS**: Push to `main` (or trigger `workflow_dispatch`) so Docker Compose starts PostgreSQL 16 and the `api` container on the VPS.
2. **Copy database data from Render (if keeping existing data)**:
   - Pause traffic / stop the Render web service briefly so no writes are missed.
   - Dump from Render's External Database URL:
     ```bash
     pg_dump --no-owner --no-acl "<RENDER_EXTERNAL_DATABASE_URL>" -Fc -f trace-render.dump
     ```
   - Copy `trace-render.dump` to the VPS and restore into the VPS Postgres container:
     ```bash
     cd /opt/trace
     docker compose -f compose.prod.yaml stop api
     docker compose -f compose.prod.yaml exec -T postgres \
       pg_restore -U trace -d trace --clean --if-exists --no-owner --no-acl < trace-render.dump
     docker compose -f compose.prod.yaml start api
     ```
3. **Update Kael OIDC Client URIs**:
   - Redirect URI: `https://api.yourdomain.com/api/auth/callback`
   - Post-Logout Redirect URI: `https://app.yourdomain.com/login`
   - Back-Channel Logout URI: `https://api.yourdomain.com/api/auth/backchannel-logout`
4. **Update Vercel Frontend**:
   - Set `NEXT_PUBLIC_API_URL=https://api.yourdomain.com` in Vercel Project Settings and redeploy.
5. **Verify**:
   - `curl https://api.yourdomain.com/api/health` returns `{"status":"ok", ...}`.
   - Sign in via Kael OIDC, open a canvas, and confirm live Yjs collaboration (`wss://api.yourdomain.com/api/canvases/collaboration`) connects.
6. **Retire Render**: Once verified, suspend/delete the old Render service and database.
