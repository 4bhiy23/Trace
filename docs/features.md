# Trace — Features Guide

Trace is a collaborative workspace for engineering documentation and software diagrams. Write specs in Markdown and build UML, Flow, Architecture, and database schemas side by side — with real-time multiplayer sync, offline recovery, and notebook-inspired ergonomics.

For product requirements and architecture constraints, see [prd.md](./prd.md).

---

## 1. Six Interactive Canvas Formats

Every project contains any number of **independent canvases**. Each canvas runs its own **CodeMirror 6** editor, live visual renderer, real-time Yjs collaboration room, and local offline draft cache.

| Format                     | Language / Engine                           | Key Editing & Visual Features                                                                                                                                                                                                                                                                                                                               |
| :------------------------- | :------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Markdown**               | GitHub Flavored Markdown (GFM) + Mermaid    | Live inline preview inside CodeMirror 6 (headings, bold/italic, links, bullet lists, clickable task checkboxes as you move the cursor). Fenced ` ```mermaid ` blocks autocomplete and render inline as SVG diagrams.                                                                                                                                        |
| **UML Class**              | Mermaid `classDiagram` + Visimer            | Split-pane source editor synced with a pan/zoom diagram canvas. Add classes visually, double-click labels for inline editing, and see live box resizing.                                                                                                                                                                                                    |
| **UML Sequence**           | Mermaid `sequenceDiagram` + Visimer         | Split-pane editor paired with an interactive sequence canvas. Add participants visually, hover lifelines to insert messages, double-click labels to edit inline, and drag messages to reorder.                                                                                                                                                              |
| **Flow**                   | Mermaid `flowchart` + Visimer               | Custom CodeMirror 6 syntax highlighting, smart indentation, and autocompletion synced bidirectionally with a pan/zoom flowchart canvas.                                                                                                                                                                                                                     |
| **Architecture**           | Mermaid `architecture-beta` + React Flow    | Custom CodeMirror 6 tokenizer and autocomplete (`architecture-beta`, `service`, `group`, `junction`, `in`) paired with an interactive **React Flow** overlay to add services/groups, inspect nodes, and wire connections straight into Mermaid source.                                                                                                      |
| **Database Schema (DBML)** | DBML (`@dbml/core` Web Worker) + React Flow | Off-main-thread parsing with custom syntax highlighting, code folding, autocompletion, and live lint diagnostics paired with an interactive **React Flow** ERD. Add/rename tables and columns, double-click columns to edit inline, wire foreign keys visually, persist table coordinates in `draft.layout`, and see live drag previews from other editors. |

### Shared Diagram Controls

Available in the header of every diagram/preview canvas (`UmlCanvas`, `FlowCanvas`, `ArchitectureDiagram`, `DbmlCanvas`, `MarkdownCanvas`):

- **Lock / Locked**: Temporarily blocks local edits in both the CodeMirror editor (via `Compartment` reconfiguration) and the interactive diagram surface while preserving pan, zoom, and live incoming updates from collaborators.
- **Full screen / Exit full screen** (`Esc` to exit): Expands the diagram or preview pane to `100vw × 100dvh` without unmounting CodeMirror or disconnecting the Yjs collaboration session.

---

## 2. Real-Time Collaboration

- **Isolated room per canvas**: Every canvas connects over WebSocket to a dedicated **Hocuspocus** Yjs room at `/api/collaboration` (same host/port as the Express API).
- **Server-enforced room security**: WebSocket upgrades verify the origin, authenticate the Better Auth session, resolve project permissions, enforce read-only mode for viewers and archived projects, and re-verify access every 30 seconds.
- **Live presence & awareness**: Active editors and viewers appear in the canvas header, editors share color-coded CodeMirror cursors, and DBML editors broadcast live table drag previews (viewers cannot emit drag previews).
- **Debounced auto-save**: Changes flush to PostgreSQL after `500 ms` of inactivity (maximum `2 s` delay), atomically storing `yjs_state`, `draft.source`, `draft.layout` (DBML), and an optimistic `revision` counter.
- **Save feedback & resilience**: The editor displays **Saved** once PostgreSQL commits and sends the `draft:saved:` acknowledgement. If a write fails, the room retains the draft in memory and surfaces **Retry save**. Graceful server shutdown flushes pending writes before closing the database.

---

## 3. Offline-First Draft Recovery

- **Local IndexedDB cache**: Editor drafts are cached per account and canvas ID (including DBML table positions). **Saved on device** confirms edits survived locally across tab/browser closes.
- **Outage continuity**: If the canvas page can load while the API is unreachable under an unexpired browser session, users can keep editing from their cached local draft.
- **Reconnect merge & conflict resolution**:
  - When reconnecting to a matching server revision, Yjs merges local edits cleanly into the shared room.
  - When the server revision moved ahead while offline, Trace shows a comparison prompt with **Keep my draft** and **Use server draft** options.
- **Flow delta caching**: Flow canvases store unsynced Yjs changes locally only while offline and clear them once the server acknowledges the save.
- **Automatic cleanup**: Signing out wipes the account's local drafts; confirmed loss of canvas access wipes the affected canvas cache.

---

## 4. Workspaces, Projects & Permissions

Trace structures collaboration across three levels: **`Workspace → Project → Canvas`**.

### Workspaces

- **Personal Default Workspace**: Automatically provisioned on sign-up as `<Name>'s Workspace` (badged `PRIVATE`). Limited to one per account; cannot be renamed, transferred, or deleted.
- **Shared Team Workspaces**: Create dedicated workspaces for teams, rename non-default workspaces, leave non-default workspaces, transfer ownership, or permanently delete non-default workspaces.
- **Branded Email Invitations**: Owners and admins invite teammates by email via **Resend** using a Trace-branded HTML + plain-text notebook invitation email featuring the workspace name, inviter identity, `ADMIN` / `MEMBER` stamp with role summary, and a `/join/workspace?token=...` link. Raw tokens are never stored in the database (only SHA-256 hashes).
- **Email-Matched Acceptance**: Only an authenticated account matching the invited email can accept an invitation. If signed in under another account, `/join/workspace` offers a one-click sign-out and switch flow.
- **Collaborators Directory & Audit Log**: Manage members, pending invites, and roles in the ring-bound Collaborators directory. Workspace, membership, invitation, and project changes are recorded in `workspace_audit` (retained even after a workspace is deleted).

### Projects

- Visible to every member of the workspace.
- Owners and admins can **create**, **rename**, **archive** (locking all canvases inside to read-only), **unarchive**, and **permanently delete archived projects**.
- Explicit **Editor** grants can be added or removed per project via the Project Permissions modal.

### Role Breakdown

| Role                | Scope     | Permissions                                                                                                                                                  |
| :------------------ | :-------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Owner**           | Workspace | Full control: rename/transfer/delete non-default workspaces, manage admins & members, invite/revoke any role, manage projects & canvases, edit all canvases. |
| **Admin**           | Workspace | Rename non-default workspaces, invite/remove ordinary members, manage projects & editor grants, rename/delete canvases, edit all canvases.                   |
| **Member (Editor)** | Project   | View all workspace projects; create, edit, and collaborate on canvases in projects with an explicit **Editor** grant.                                        |
| **Member (Viewer)** | Project   | Read-only access to all workspace projects and live canvas rooms.                                                                                            |

All permissions are enforced on the server for both REST endpoints and WebSocket rooms.

---

## 5. Workspace Interface & Keyboard Navigation

### Torn-Edge Ruled Notebook Design System

- Hand-inked vector paper edges (`<RoughBox />` and `<PaperBorderEngine />`), subtle horizontal ruled lines, red-sepia binder margins, spiral-bound notepad modals (`<SpiralBinding />`), and folded dog-ear CTA buttons.
- Full **Light** and **Dark** mode support.
- Responsive 3-column **studio sketch card grids** for both projects and canvases, each with schematic format previews and a dashed skeleton **New project** / **New canvas** creation card in the first slot when permitted.
- **Organization controls**: Quick search, filter tabs (`All`, `Recents`, `Created by Me`), and inline sorting (`Edited`, `Created`, `Name`, `Type`).

### Keyboard Shortcuts

Mac-friendly and designed to avoid interfering with reserved browser shortcuts (available in-app via `/` or `?`):

| Shortcut              | Action                                                                                       |
| :-------------------- | :------------------------------------------------------------------------------------------- |
| `W`                   | Toggle workspaces switcher menu                                                              |
| `D` / `P` / `C` / `A` | Jump to **Dashboard**, **Projects**, **Collaborators**, or **Archived**                      |
| `1` / `2` / `3`       | Switch filter tabs (**All**, **Recents**, **Created by Me**)                                 |
| `↑` `↓` `←` `→`       | Navigate cards spatially (`⌘↑` / `⌘↓` jumps to first / last card)                            |
| `N` / `⌥N`            | New project (Dashboard) or new canvas (in project); keeps `⌘N` free for a new browser window |
| `⇧P` / `⇧N`           | Create a new project                                                                         |
| `⇧+`                  | Invite collaborators (on Collaborators screen)                                               |
| `⌘K`                  | Focus quick search (`↓` jumps to matching cards)                                             |
| `⌥`                   | Open focused project or canvas actions menu (`↑`/`↓` to select, `Enter` to run)              |
| `R`                   | Rename the focused project or canvas card                                                    |
| `⌘⌫`                  | Delete the focused canvas card                                                               |
| `[` / `Esc`           | Return from project view or close active dialogs                                             |
| `/` / `?`             | Toggle keyboard shortcuts reference modal                                                    |

---

## 6. Authentication, API & Developer Experience

- **Authentication**: Email/password sign-up and sign-in via **Better Auth**, automatic `?callbackUrl` preservation, and cross-origin cookie support (`COOKIE_DOMAIN` or `SameSite=None; Secure`).
- **Shared Contracts**: `@trace/shared` is the single source of truth for Zod validation schemas, TypeScript domain types, RBAC helpers (`canWorkspace`, `canEditProject`, `getProjectAccess`), `apiPaths`, and `apiRoutes`.
- **API Documentation**: Interactive **Swagger UI** at `/api/docs` and OpenAPI JSON spec at `/api/openapi.json` (enabled in non-production environments).
- **Health Checks**: `/health` and `/api/health` endpoints for local verification and hosting health probes.
- **Landing & Auth Studio**: Asymmetric drafting-desk landing page featuring an interactive 5-format split-pane workbench, plus a split DBML studio view for `/login` and `/signup`.

---

## 7. Planned Features

- **Immutable Version History** _(contracts defined in `@trace/shared` and [trace.md](./trace.md))_:
  - Normal draft edits and collaboration updates will never create history versions.
  - Clicking **Save** (or using the save shortcut) will record an immutable, numbered snapshot with author, timestamp, and optional save message.
  - Owners, admins, and editors will be able to save and read history; viewers will have read-only history access.
  - **Only owners and admins** will be able to restore an older version, applying the snapshot through Yjs and appending a new auditable version linked to the restored one.
