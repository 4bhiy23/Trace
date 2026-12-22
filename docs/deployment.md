# Deploying Trace (Vercel Frontend + Render Docker Backend)

Trace deploys as two services:

1. **Frontend (`@trace/web`)** on **Vercel** (`apps/web`).
2. **Backend + Live Yjs Rooms (`@trace/server`)** as a **single-instance Docker Web Service** on **Render** (`Dockerfile` + `render.yaml`) backed by PostgreSQL 16.

> Keep `numInstances: 1` on Render. Hocuspocus holds active Yjs rooms in memory per database (see `docs/trace.md`).

---

## 1. Backend Setup on Render (Docker)

1. In Render, click **New → Blueprint** and connect this repository (reads `render.yaml`), or create a **Web Service** with **Runtime: Docker**, **Dockerfile Path**: `./Dockerfile`, **Docker Build Context**: `.`, and **Auto-Deploy**: `No` (so GitHub Actions deploys only after CI passes).
2. Set the required environment variables on `trace-api`:

| Variable             | Example Value                    | Notes                                                                      |
| -------------------- | -------------------------------- | -------------------------------------------------------------------------- |
| `NODE_ENV`           | `production`                     | Set by `render.yaml`                                                       |
| `PORT`               | `4000`                           | Set by `render.yaml`                                                       |
| `RUN_MIGRATIONS`     | `true`                           | Applies `apps/server/drizzle` SQL migrations on container boot             |
| `DATABASE_URL`       | `postgres://...`                 | Linked automatically from `trace-db` in `render.yaml`                      |
| `BETTER_AUTH_SECRET` | `<32+ random chars>`             | Generated automatically in `render.yaml`                                   |
| `BETTER_AUTH_URL`    | `https://trace-api.onrender.com` | Public URL of your Render service (or `https://api.yourdomain.com`)        |
| `WEB_URL`            | `https://trace.vercel.app`       | Public URL of your Vercel app (or `https://app.yourdomain.com`)            |
| `COOKIE_DOMAIN`      | `.yourdomain.com`                | _(Optional)_ Set only when frontend & backend share a custom parent domain |
| `RESEND_API_KEY`     | `re_...`                         | _(Optional)_ Workspace invite emails                                       |
| `RESEND_FROM_EMAIL`  | `Trace <noreply@yourdomain.com>` | _(Optional)_ Verified sender address                                       |

3. Copy the service's **Deploy Hook URL** from **Render → Service → Settings → Deploy Hook**.

---

## 2. Frontend Setup on Vercel

1. Import the repository in Vercel and set **Root Directory** to `apps/web` (`apps/web/vercel.json` configures `pnpm install --frozen-lockfile` and `pnpm --filter @trace/web... build`).
2. Set the Vercel project environment variable:

| Variable                      | Example Value                    | Notes                                                                         |
| ----------------------------- | -------------------------------- | ----------------------------------------------------------------------------- |
| `NEXT_PUBLIC_BETTER_AUTH_URL` | `https://trace-api.onrender.com` | Your Render backend origin (drives REST, Better Auth, and `wss://` Yjs rooms) |

3. _(Optional, for GitHub Actions CLI-gated deploys instead of Vercel auto-deploy)_ Disable Vercel's automatic Git push deploys or keep GitHub Actions as the deployment gate using the secrets below.

---

## 3. GitHub Actions Secrets (`.github/workflows/ci-cd.yml`)

Add these under **GitHub → Settings → Secrets and variables → Actions**:

| Secret / Variable        | Purpose                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| `VERCEL_TOKEN`           | Vercel Personal Access Token                                                             |
| `VERCEL_ORG_ID`          | `orgId` from `.vercel/project.json` (or Team/Account ID)                                 |
| `VERCEL_PROJECT_ID`      | `projectId` from `.vercel/project.json`                                                  |
| `RENDER_DEPLOY_HOOK_URL` | Render Deploy Hook URL for `trace-api` _(or use `RENDER_API_KEY` + `RENDER_SERVICE_ID`)_ |
| `RENDER_HEALTHCHECK_URL` | _(Optional)_ `https://trace-api.onrender.com/api/health` for post-deploy verification    |

### Pipeline Flow

- **Pull Requests to `main`**:
  - `quality`: Prettier check, ESLint, TypeScript across all packages, and Turborepo build.
  - `test-server`: Applies Drizzle migrations against an ephemeral PostgreSQL 16 service container and runs server unit + OpenAPI contract tests.
  - `docker-backend`: Builds the multi-stage `Dockerfile` and smoke-tests the running container against PostgreSQL 16 (`GET /api/health`).
  - `deploy-vercel`: Deploys a Vercel Preview environment (when Vercel secrets are present).
- **Pushes to `main`**:
  - Runs all three verification jobs, pushes the verified backend image to `ghcr.io/<owner>/trace-server`, deploys the frontend to **Vercel Production**, triggers the **Render Docker** deployment for the exact commit SHA, and verifies `/api/health`.
