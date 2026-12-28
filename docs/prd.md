# Trace — Product Requirements Document (PRD)

| Field          | Value                                                                                                                                              |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Product**    | Trace                                                                                                                                              |
| **Version**    | v1.0 (Notebook Edition)                                                                                                                            |
| **Repository** | `4bhiy23/Trace` (pnpm + Turborepo monorepo)                                                                                                        |
| **Related**    | [features.md](./features.md), [trace.md](./trace.md), [database.md](./database.md), [deployment.md](./deployment.md), [../design.md](../design.md) |

---

## 1. Document Overview & Product Vision

### Purpose

This PRD defines the product scope, user roles, functional and non-functional requirements, system architecture, and release status for **Trace** — a collaborative workspace that unites technical documentation and software engineering diagrams in a single tool.

### Problem Statement

Engineering teams normally split system design artifacts across disconnected tools:

- Technical specs and RFCs live in Markdown wikis or docs apps.
- UML, sequence, architecture, and flow diagrams live in separate diagramming tools or ad-hoc Mermaid playgrounds.
- Database schemas (ERDs) live in dedicated schema viewers or stale screenshots.

This fragmentation slows design reviews, causes diagrams to drift out of sync with prose, and forces teams to manage duplicate access controls.

### Product Vision & Core Value Proposition

Trace puts **engineering docs and diagrams-as-code under one roof** with:

- **Independent, split-pane canvases** powered by **CodeMirror 6** and live interactive diagram renderers (**Mermaid**, **Visimer**, **React Flow**).
- **Real-time multiplayer collaboration** over **Yjs + Hocuspocus** with live presence, cursors, and drag previews.
- **Offline-first draft durability** via per-account **IndexedDB** caching and automatic reconnect merging.
- **Strict server-enforced RBAC** across workspaces, projects, and canvases.
- A distinctive **Torn-Edge Ruled Notebook** design system inspired by physical engineering notebooks.

---

## 2. Target Users & Primary Use Cases

| Persona                     | Primary Goals                                                                     | Key Trace Workflows                                                                                                        |
| :-------------------------- | :-------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| **Software Engineer**       | Draft RFCs, design notes, flowcharts, and schemas without context switching.      | Create canvases in a project, write Markdown/DSL with live preview, collaborate live with teammates, keep working offline. |
| **Tech Lead / Architect**   | Model system architecture, service boundaries, sequence flows, and database ERDs. | Organize designs by workspace/project, review diagrams in full-screen/locked mode, manage project editor permissions.      |
| **Workspace Owner / Admin** | Control team membership, project lifecycle, and access boundaries.                | Invite collaborators via email, promote/remove members, archive completed projects, audit workspace changes.               |
| **Reviewer / Viewer**       | Read specs and follow live walkthroughs without risking accidental edits.         | View all workspace projects, follow real-time Yjs updates in read-only mode, inspect diagrams in full screen.              |

---

## 3. Product Architecture & Domain Hierarchy

Trace organizes all artifacts in a strict three-level hierarchy:

```text
Workspace  ──▶  Project  ──▶  Canvas
```

- **Workspace**: Top-level ownership and permission boundary.
  - Every new user automatically receives one **personal default workspace** (`<Name>'s Workspace`, marked `PRIVATE`). Each owner may have at most one default workspace (enforced by a partial unique database index). It cannot be renamed, transferred, or deleted.
  - Users may create or join additional **shared workspaces** for teams.
- **Project**: Container for related specs and diagrams inside a workspace. Every workspace member can view all projects in that workspace; owners and admins can edit every project, while ordinary members require an explicit `project_editor` grant to edit.
- **Canvas**: An independent document or diagram with its own `type`, optional `subtype` (`class` or `sequence` for `uml`), CodeMirror 6 editor, visual renderer, Hocuspocus Yjs room, and IndexedDB draft cache.

### Supported Canvas Types

Defined in `@trace/shared` (`canvasTypeSchema` and `umlSubtypeSchema`):

| `type`         | `subtype`  | Format                                            | Renderer                                                            |
| :------------- | :--------- | :------------------------------------------------ | :------------------------------------------------------------------ |
| `markdown`     | `null`     | GitHub Flavored Markdown (GFM) + fenced `mermaid` | Inline CodeMirror 6 preview + inline Mermaid SVGs                   |
| `uml`          | `class`    | Mermaid `classDiagram`                            | Split-pane Mermaid + Visimer interactive canvas                     |
| `uml`          | `sequence` | Mermaid `sequenceDiagram`                         | Split-pane Mermaid + Visimer interactive canvas                     |
| `flow`         | `null`     | Mermaid `flowchart`                               | Split-pane Mermaid + Visimer interactive canvas                     |
| `architecture` | `null`     | Mermaid `architecture-beta`                       | Split-pane Mermaid + React Flow interactive overlay                 |
| `dbml`         | `null`     | DBML (`@dbml/core` in Web Worker)                 | Split-pane React Flow interactive ERD with persisted `draft.layout` |

---

## 4. Functional Requirements

### FR-1: Authentication & Session Management

- **FR-1.1** Users shall sign up, sign in, retrieve sessions, and sign out using email and password powered by **Better Auth** (`/api/auth/sign-up/email`, `/api/auth/sign-in/email`, `/api/auth/get-session`, `/api/auth/sign-out`).
- **FR-1.2** Creating an account shall automatically provision the user's single default workspace via a Better Auth database hook.
- **FR-1.3** Protected frontend routes shall guard access via `AuthGuard`, redirecting unauthenticated users to `/login?callbackUrl=...` while preserving the destination URL (including invite links).
- **FR-1.4** In production cross-origin deployments, cookies shall support either first-party `COOKIE_DOMAIN` cross-subdomain cookies or `SameSite=None; Secure` fallback automatically.
- **FR-1.5** Signing out shall clear the user's local IndexedDB offline drafts via `signOutWithOfflineCleanup`.

### FR-2: Workspaces, Invitations & RBAC

- **FR-2.1** Users shall list, create, rename (non-default only), leave (non-default, non-owner), transfer ownership (non-default only), and permanently delete (non-default only) workspaces.
- **FR-2.2** Owners and admins shall invite collaborators by normalized email with role `admin` (owner only) or `member` via `POST /api/workspaces/:workspaceId/invites`.
- **FR-2.3** Raw invitation tokens (32 random bytes, `base64url`) shall be sent only via **Resend** email and **never** persisted; PostgreSQL shall store only their SHA-256 hash (`tokenHash`).
- **FR-2.4** Invitation emails shall be delivered as branded HTML + plain-text emails matching Trace's notebook design system, including workspace name, inviter identity, role badge/description, invited email, and acceptance URL (`/join/workspace?token=...`).
- **FR-2.5** Only an authenticated user whose email matches the invitation shall be able to accept it (`POST /api/workspace-invites/:token/accept`). Pending invitations can be revoked (owners only for admin invites).
- **FR-2.6** All workspace, membership, invitation, and project mutations shall write durable entries to `workspace_audit`. Its workspace reference becomes `null` on workspace deletion so deletion audit records survive.

#### Role Permission Matrix

Shared between server and client via `canWorkspace()` and `canEditProject()` in `@trace/shared`:

| Action                                                                   | Owner | Admin | Member (Editor) | Member (Viewer) |
| :----------------------------------------------------------------------- | :---: | :---: | :-------------: | :-------------: |
| View workspace & all projects                                            |  Yes  |  Yes  |       Yes       |       Yes       |
| Rename non-default workspace                                             |  Yes  |  Yes  |       No        |       No        |
| Transfer / delete non-default workspace                                  |  Yes  |  No   |       No        |       No        |
| Invite / revoke `member` invitations                                     |  Yes  |  Yes  |       No        |       No        |
| Invite / revoke `admin` invitations & manage admins                      |  Yes  |  No   |       No        |       No        |
| Remove ordinary members                                                  |  Yes  |  Yes  |       No        |       No        |
| Create, rename, archive, unarchive, permanently delete archived projects |  Yes  |  Yes  |       No        |       No        |
| Grant / revoke project `editor` access                                   |  Yes  |  Yes  |       No        |       No        |
| Create, edit, and collaborate on project canvases                        |  Yes  |  Yes  |       Yes       |       No        |
| Rename / delete canvases in active projects                              |  Yes  |  Yes  |       No        |       No        |
| Restore canvas version _(planned)_                                       |  Yes  |  Yes  |       No        |       No        |

### FR-3: Project Lifecycle & Archiving

- **FR-3.1** Owners and admins shall create, rename, archive, unarchive (`POST /api/projects/:projectId/unarchive`), and permanently delete archived projects (`DELETE /api/projects/:projectId/permanent`).
- **FR-3.2** Archiving a project shall lock all contained canvases to read-only across both REST APIs (`409 CONFLICT`) and Hocuspocus WebSocket connections.
- **FR-3.3** Owners and admins shall grant or revoke explicit `project_editor` access for workspace members (`GET`/`POST`/`DELETE` under `/api/projects/:projectId/editors`).

### FR-4: Independent Canvases & Split-Pane Editors

- **FR-4.1** Authorized editors shall create independent canvases of any supported type/subtype with appropriate starter source templates (`POST /api/projects/:projectId/canvases`).
- **FR-4.2** Owners and admins shall rename canvases (`PATCH /api/canvases/:canvasId/name`) without disrupting draft state or active collaboration rooms, and delete canvases (`DELETE /api/canvases/:canvasId`), which disconnects and closes their active room.
- **FR-4.3** All six canvas formats shall use **CodeMirror 6** paired with live inline preview or interactive visual diagramming, supporting bidirectional edits between visual controls and textual source.
- **FR-4.4** DBML parsing and validation shall run off the main thread in a Web Worker using `@dbml/core`, surfacing live lint diagnostics and persisting table coordinates in `draft.layout`.
- **FR-4.5** Every diagram/preview header shall expose **Lock** (blocks local source & diagram edits while keeping pan/zoom and incoming collaborator updates live) and **Full screen** (expands diagram to `100vw × 100dvh` with `Esc` exit without unmounting CodeMirror or dropping the Yjs room).

### FR-5: Real-Time Collaboration & Persistence

- **FR-5.1** Each canvas shall map to an isolated **Hocuspocus** Yjs room at `/api/collaboration`, served on the same HTTP/WS port as the Express API.
- **FR-5.2** WebSocket upgrades shall verify origin, authenticate the Better Auth session, resolve project access, enforce read-only mode for viewers and archived projects, and re-verify permissions every 30 seconds.
- **FR-5.3** Rooms shall broadcast participant names, colors, and CodeMirror editor cursors via Yjs awareness; DBML editors shall additionally broadcast live table drag previews (excluded for viewers).
- **FR-5.4** `onStoreDocument` shall debounce PostgreSQL persistence (`500 ms`, max `2 s`), storing `yjs_state`, `draft.source`, `draft.layout` (DBML), and an optimistic `revision` counter together in one revision-checked write.
- **FR-5.5** After PostgreSQL commits, the server shall emit a `draft:saved:` acknowledgement so editors display **Saved** (or **Retry save** if a write fails while retaining the draft in memory).
- **FR-5.6** REST draft replacements (`PATCH /api/canvases/:canvasId`) shall route through the active collaboration room and reject stale revisions or pending collaborative edits with `409 CONFLICT`.
- **FR-5.7** Draft updates shall **not** create immutable history versions.

### FR-6: Offline Draft Caching & Conflict Resolution

- **FR-6.1** Browser editors shall persist drafts in **IndexedDB** keyed by account ID and canvas ID, showing **Saved on device** once committed locally.
- **FR-6.2** During API outages where the canvas page loads under an unexpired browser session, users shall continue editing their locally cached draft.
- **FR-6.3** On reconnect, matching drafts shall merge through Yjs automatically; stale local drafts whose server `revision` moved ahead shall trigger a conflict resolution prompt (**Keep my draft** / **Use server draft**).
- **FR-6.4** Flow canvases shall cache unsynced Yjs updates only while offline and clear them upon server save acknowledgement.
- **FR-6.5** Confirmed access loss shall clear cached local data for the affected canvas; sign-out shall clear all local drafts for the account.

### FR-7: Workspace UX, Design System & Keyboard Navigation

- **FR-7.1** The UI shall follow Trace's **Torn-Edge Ruled Notebook** design system (`design.md`), supporting light and dark themes with shared vector rough-border primitives (`<RoughBox />`, `<PaperBorderEngine />`, `<SpiralBinding />`).
- **FR-7.2** Workspaces shall expose sidebar views (`Dashboard`, `Projects`, `Collaborators`, `Archived`), quick search, filter tabs (`All`, `Recents`, `Created by Me`), inline sorting (`Edited`, `Created`, `Name`, `Type`), and 3-column card grids with dashed skeleton quick-create cards.
- **FR-7.3** Workspace navigation shall provide Mac-friendly, browser-safe keyboard shortcuts (including spatial 2D arrow-key card navigation, `⌘K` search, `/` or `?` shortcut list, `W` workspace switcher, `D`/`P`/`C`/`A` views, `N`/`⌥N` new project (Dashboard) or new canvas (in project), `⇧P`/`⇧N` new project, `⇧+` invite collaborators (Collaborators screen), `1`/`2`/`3` filters, `⌥` card actions menu (`↑`/`↓` + `Enter`), `R` rename, `⌘⌫` delete, `[`/`Esc` back/close) without interfering with reserved browser shortcuts.

### FR-8: Version History & Restore _(Planned / Contracted)_

> **Implementation status:** Shared TypeScript types and API paths (`canvasVersion`, `apiPaths.versions`, `apiPaths.restore`, `"version:restore"`) are defined in `@trace/shared` and product rules are specified in [trace.md](./trace.md). Database tables, server endpoints, and UI controls are **not yet implemented**.

- **FR-8.1** An immutable version snapshot shall be created **only** on explicit **Save** (or keyboard shortcut), recording snapshot, author, timestamp, sequential `versionNumber`, and optional `message`.
- **FR-8.2** Owners, admins, and editors shall be able to read version history and save versions; viewers shall have read-only history access.
- **FR-8.3** **Only owners and admins** shall be permitted to restore an older version. Restore must be authorized server-side, apply the snapshot as current state through Yjs, preserve the prior version unchanged, and append a new auditable version linked to the restored version.

---

## 5. Non-Functional Requirements

| Category                         | Requirement                                                                                                                                                                                                                                                |
| :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Security & Authorization**     | Every REST route and WebSocket upgrade enforces server-side authentication and RBAC; the client is never a security boundary. Input payloads are validated with shared Zod schemas (`@trace/shared`).                                                      |
| **Secrets & Tokens**             | Invitation tokens are SHA-256 hashed at rest. Resend email rendering escapes all user/workspace HTML values and strips newlines from email headers. `.env` files, secrets, and DB dumps are never committed.                                               |
| **Reliability & Data Integrity** | Graceful shutdown calls Hocuspocus `destroy()` to flush pending Yjs writes before closing PostgreSQL. Optimistic `revision` checks prevent silent overwrites. Cascade deletes remove child records while retaining `workspace_audit` records.              |
| **Deployment Topology**          | **Single-instance backend constraint:** run exactly one collaboration server instance per database (`numInstances: 1` on Render) because live Yjs rooms reside in process memory. Reverse proxies must forward WebSocket upgrades on `/api/collaboration`. |
| **Performance**                  | DBML parsing/linting runs in a Web Worker. Debounced persistence (`500 ms` / `2 s` max) avoids write amplification. Canvas Lock/Full-screen toggles avoid unmounting CodeMirror or dropping WebSocket connections.                                         |
| **API & Developer Experience**   | Express 5 native async routing, shared `@trace/shared` contracts (`apiPaths` / `apiRoutes`), Swagger UI at `/api/docs` and OpenAPI JSON at `/api/openapi.json` (non-production), health endpoints at `/health` and `/api/health`.                          |
| **Quality Gates**                | Every commit passes `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, and `pnpm build` (enforced locally via Husky pre-commit hooks).                                                                                                                    |

---

## 6. Technical Stack & Deployment Summary

| Layer                         | Technology                                                                                  | Hosting                                                                                                 |
| :---------------------------- | :------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------ |
| **Frontend (`@trace/web`)**   | Next.js 16 (App Router), React 19, Tailwind v4, CodeMirror 6, Mermaid, Visimer, React Flow  | Vercel (`apps/web/vercel.json`, auto-deploy on push)                                                    |
| **Backend (`@trace/server`)** | Express 5, Hocuspocus (Yjs WebSocket), Better Auth, Drizzle ORM, Resend, Swagger UI         | Render Docker Web Service (`Dockerfile`, `render.yaml`, `numInstances: 1`, `autoDeployTrigger: commit`) |
| **Database**                  | PostgreSQL 16 (`apps/server/drizzle` SQL migrations run on boot when `RUN_MIGRATIONS=true`) | Render Managed PostgreSQL (`trace-db`) / Docker Compose locally (`localhost:55432`)                     |
| **Shared (`@trace/shared`)**  | TypeScript, Zod schemas, RBAC helpers, `apiPaths` / `apiRoutes`                             | Workspace package consumed by web & server                                                              |

---

## 7. Release Status & Roadmap

| Capability                                                                                  | Status           | Notes                                                                 |
| :------------------------------------------------------------------------------------------ | :--------------- | :-------------------------------------------------------------------- |
| Authentication & default workspace provisioning                                             | Shipped          | Better Auth email/password + hook                                     |
| Shared workspaces, RBAC & audit log                                                         | Shipped          | Owner / Admin / Member (Editor & Viewer)                              |
| Branded Resend invitation emails & join flow                                                | Shipped          | HTML + plain-text notebook template, SHA-256 token hash               |
| Project lifecycle & archiving                                                               | Shipped          | Create, rename, archive (read-only lock), unarchive, permanent delete |
| Six independent canvases (`markdown`, `uml` class/sequence, `flow`, `architecture`, `dbml`) | Shipped          | CodeMirror 6 + Mermaid/Visimer/React Flow + Web Worker DBML           |
| Real-time Yjs/Hocuspocus collaboration & presence                                           | Shipped          | `/api/collaboration`, cursors, DBML drag previews, 30s re-auth        |
| Offline IndexedDB draft recovery & conflict modal                                           | Shipped          | Per-account cache + reconnect merge                                   |
| Lock & Full-screen diagram controls                                                         | Shipped          | Non-destructive CodeMirror Compartment reconfiguration                |
| Notebook design system (light/dark) & keyboard navigation                                   | Shipped          | Spatial 2D card nav, Mac-friendly shortcuts                           |
| Explicit-Save immutable version history & append-only restore                               | Planned          | Contracts defined in `@trace/shared` & `docs/trace.md`                |
| Multi-instance horizontal scaling for Yjs rooms                                             | Planned / Future | Currently requires `numInstances: 1` per database                     |
