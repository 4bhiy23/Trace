<p align="center">
  <img src="./apps/web/public/trace_logo.png" alt="Trace" width="220" />
</p>

<h3 align="center">Docs and software diagrams in one collaborative workspace.</h3>

<p align="center">
  Write technical docs in <strong>Markdown</strong> and draw <strong>UML Class</strong>, <strong>UML Sequence</strong>, <strong>Flow</strong>, <strong>Architecture</strong>, and <strong>DBML</strong> diagrams side by side—backed by <strong>CodeMirror 6</strong>, <strong>Mermaid</strong>, and real-time <strong>Yjs</strong> sync.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/Express-5-111111?style=flat-square&logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/CodeMirror-6-d30707?style=flat-square&logo=codemirror&logoColor=white" alt="CodeMirror 6" />
  <img src="https://img.shields.io/badge/Mermaid-12-ff3670?style=flat-square&logo=mermaid&logoColor=white" alt="Mermaid 12" />
  <img src="https://img.shields.io/badge/Yjs-Hocuspocus-216c4e?style=flat-square" alt="Yjs + Hocuspocus" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
</p>

<p align="center">
  <a href="#canvases">Canvases</a> &nbsp;·&nbsp;
  <a href="#workspaces--permissions">Workspaces</a> &nbsp;·&nbsp;
  <a href="#collaboration--offline-drafts">Collaboration</a> &nbsp;·&nbsp;
  <a href="#run-locally">Run Locally</a> &nbsp;·&nbsp;
  <a href="#repository">Repository</a>
</p>

---

## What is Trace?

Engineering docs usually live in one tab, Mermaid diagrams in another, and database schemas somewhere else entirely. Trace puts them under the same roof.

Every project in Trace holds a collection of **independent canvases**—each with its own **CodeMirror 6** editor, live visual view, real-time collaboration room, and local offline draft cache. Edit text on the left, manipulate the diagram on the right, and keep both in sync as your team works together.

---

## Canvases

All six canvas formats run on **CodeMirror 6** and sync live over **Yjs**:

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Markdown</h3>
      <p><strong>Format:</strong> GitHub Flavored Markdown (GFM)</p>
      <p>
        Live inline preview directly inside CodeMirror 6—headings, bold/italic, links, bullet lists, and clickable task checkboxes render in place as you move the cursor. Fenced <code>```mermaid</code> blocks autocomplete and render inline as SVG diagrams.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>UML Class &amp; Sequence</h3>
      <p><strong>Format:</strong> Mermaid <code>classDiagram</code> &amp; <code>sequenceDiagram</code></p>
      <p>
        Split-pane CodeMirror 6 source editor paired with a pan/zoom <strong>Mermaid + Visimer</strong> canvas. Add classes or participants visually, double-click labels to edit inline (with live box resizing), hover lifelines to add messages, and drag sequence messages to reorder.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Flow</h3>
      <p><strong>Format:</strong> Mermaid <code>flowchart</code></p>
      <p>
        Custom CodeMirror 6 flowchart highlighting, smart indentation, and autocompletion synced bidirectionally with an interactive pan/zoom <strong>Mermaid + Visimer</strong> diagram.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>Architecture</h3>
      <p><strong>Format:</strong> Mermaid <code>architecture-beta</code></p>
      <p>
        Custom CodeMirror 6 tokenizer and completion for <code>architecture-beta</code>, <code>service</code>, <code>group</code>, <code>junction</code>, and <code>in</code>, paired with an interactive <strong>React Flow</strong> overlay to add services/groups, inspect nodes, and wire connections directly into Mermaid source.
      </p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h3>Database Schema (DBML)</h3>
      <p><strong>Format:</strong> DBML parsed with <code>@dbml/core</code> in a Web Worker</p>
      <p>
        CodeMirror 6 with custom DBML syntax highlighting, code folding, autocompletion, and live lint diagnostics paired with an interactive <strong>React Flow</strong> ERD. Add or rename tables and columns, double-click columns for inline editing, connect foreign-key references visually, persist table positions in Yjs (<code>draft.layout</code>), and see live drag previews from other editors.
      </p>
    </td>
  </tr>
</table>

---

## Workspaces & Permissions

Trace organizes work in three levels:

```text
Workspace  ──▶  Project  ──▶  Canvas
```

- **Personal Default Workspace:** Signing up automatically creates `<Name>'s Workspace` (marked `PRIVATE` in the sidebar). Each account gets one default workspace, which cannot be renamed, transferred, or deleted.
- **Shared Workspaces:** Create additional workspaces for teams, invite collaborators by email (sent via Resend using SHA-256 hashed tokens—raw tokens are never stored), manage roles in the Collaborators directory, transfer ownership, or delete non-default workspaces.
- **Projects:** Every member of a workspace can view all of its projects. Owners and admins can create, rename, archive (locking all canvases inside to read-only), and permanently delete archived projects.
- **Audit Log:** Workspace, membership, invitation, and project changes are recorded in `workspace_audit` and preserved even after a workspace is deleted.

### Role Breakdown

| Role                | Scope     | What they can do                                                                                                                                      |
| :------------------ | :-------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Owner**           | Workspace | Full control: rename/transfer/delete non-default workspaces, manage admins & members, invite/revoke, manage all projects & canvases, edit everything. |
| **Admin**           | Workspace | Rename non-default workspaces, invite/remove members, manage projects, grant/revoke project editors, rename/delete canvases, edit everything.         |
| **Member (Editor)** | Project   | View all workspace projects; edit and collaborate on projects where an Owner or Admin granted explicit **Editor** access.                             |
| **Member (Viewer)** | Project   | Read-only access to projects and live canvas rooms.                                                                                                   |

Every permission check runs on the server—both on Express REST endpoints and on Hocuspocus WebSocket room connections.

---

## Collaboration & Offline Drafts

- **Real-time rooms:** Every canvas maps to its own **Hocuspocus** Yjs room at `/api/collaboration` (served on the same port as the REST API). Better Auth sessions authenticate WebSocket upgrades, enforce read-only mode for viewers and archived projects, and re-verify access every 30 seconds.
- **Live presence:** Active participants appear in the canvas header, editors share color-coded CodeMirror cursors, and DBML editors broadcast live table drag previews.
- **Automatic draft persistence:** Hocuspocus debounces writes (`500 ms`, max `2 s`) to PostgreSQL, storing `yjs_state`, `draft`, and an optimistic `revision` counter together, and flushes pending edits on graceful shutdown.
- **Offline recovery:** Editor drafts are cached locally in **IndexedDB** per account and canvas ID. If the API drops or you close the tab, your edits survive locally, merge via Yjs on reconnect, or show a side-by-side conflict prompt (`Keep my draft` / `Use server draft`) if the server revision moved ahead.

---

## Run Locally

### Prerequisites

- **Node.js** `>= 22`
- **pnpm** `12.23.0` (`corepack enable`)
- **Docker** & **Docker Compose**

### 1. Clone and install

```bash
git clone https://github.com/4bhiy23/Trace.git
cd Trace
pnpm install
```

### 2. Start PostgreSQL

```bash
docker compose up -d
```

Starts `postgres:16-alpine` on **`localhost:55432`** (`db: trace`, `user: trace`, `password: trace`).

### 3. Set up environment variables

```bash
cp .env.example .env
cp apps/server/.env.example apps/server/.env
cp apps/web/.env.example apps/web/.env
```

Set a random 32+ character `BETTER_AUTH_SECRET` in `apps/server/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> [!NOTE]
> `RESEND_API_KEY` and `RESEND_FROM_EMAIL` in `apps/server/.env` are optional. Leave them unset locally unless you want to test sending workspace invitation emails.

<details>
<summary><strong>View all environment variables</strong></summary>

**`apps/server/.env`**

| Variable             | Required | Local Default                                  | Description                                |
| :------------------- | :------: | :--------------------------------------------- | :----------------------------------------- |
| `PORT`               |    No    | `4000`                                         | Express API & Hocuspocus WebSocket port    |
| `DATABASE_URL`       |   Yes    | `postgres://trace:trace@localhost:55432/trace` | PostgreSQL connection string               |
| `BETTER_AUTH_SECRET` |   Yes    | _(min 32 chars)_                               | Session signing secret for Better Auth     |
| `BETTER_AUTH_URL`    |   Yes    | `http://localhost:4000`                        | API / Better Auth base URL                 |
| `WEB_URL`            |   Yes    | `http://localhost:3000`                        | Allowed CORS & WebSocket origin            |
| `RESEND_API_KEY`     |    No    | —                                              | Resend API key for workspace invite emails |
| `RESEND_FROM_EMAIL`  |    No    | —                                              | Sender address for workspace invite emails |

**`apps/web/.env`**

| Variable                      | Required | Local Default           | Description                    |
| :---------------------------- | :------: | :---------------------- | :----------------------------- |
| `NEXT_PUBLIC_BETTER_AUTH_URL` |   Yes    | `http://localhost:4000` | Backend API & WebSocket origin |

</details>

### 4. Migrate the database

```bash
pnpm db:migrate
```

### 5. Start the apps

```bash
pnpm dev
```

| Service                                 | Local URL                              |
| :-------------------------------------- | :------------------------------------- |
| Web App (`@trace/web`)                  | http://localhost:3000                  |
| REST API & WebSockets (`@trace/server`) | http://localhost:4000                  |
| Swagger UI (non-production)             | http://localhost:4000/api/docs         |
| OpenAPI JSON                            | http://localhost:4000/api/openapi.json |
| Health Check                            | http://localhost:4000/health           |

---

## Repository

```text
apps/
├── web/        Next.js 16 (App Router), React 19, Tailwind v4, CodeMirror 6, Mermaid, Visimer, React Flow
└── server/     Express 5, Hocuspocus (Yjs WS), Better Auth, Drizzle ORM, PostgreSQL 16, Swagger UI
packages/
└── shared/     @trace/shared — Zod contracts, RBAC helpers, apiPaths, apiRoutes
docs/           Product notes (docs/trace.md) & database notes (docs/database.md)
compose.yaml    Local PostgreSQL 16 service (port 55432)
```

<details>
<summary><strong>Scripts & verification commands</strong></summary>

```bash
pnpm dev                          # Start web (:3000) and server (:4000)
pnpm build                        # Build all packages via Turborepo
pnpm typecheck                    # Run TypeScript checks across the monorepo
pnpm lint                         # Run ESLint
pnpm format                       # Format with Prettier
pnpm format:check                 # Check Prettier formatting
pnpm db:generate                  # Generate Drizzle migrations
pnpm db:migrate                   # Apply Drizzle migrations
pnpm db:studio                    # Open Drizzle Studio
pnpm --filter @trace/server test  # Run server unit tests
```

</details>

For contribution guidelines, see [CONTRIBUTION.md](./CONTRIBUTION.md). For collaboration internals, see [apps/server/src/modules/canvases/README.md](./apps/server/src/modules/canvases/README.md).
