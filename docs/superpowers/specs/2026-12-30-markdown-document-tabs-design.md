# Markdown Document Tabs

## Goal

Add Google Docs–style multi-tab support to Markdown canvases in Trace. Each tab
and nested sub-tab is an independent Markdown page inside the same canvas file,
navigated through a collapsible left sidebar with drag-and-drop organization, a
live heading outline under the active tab, and URL deep-linking (`?tab=<id>`).

## Scope

- **Canvas types:** Markdown canvases only (`type === "markdown"`). DBML, UML,
  Architecture, and Flow canvases are unchanged.
- **Collaboration boundary:** Keep one Hocuspocus/Yjs room per canvas so tab
  switching is instant, offline drafts (`Y.Doc` binary snapshots) continue to
  work without extra sync plumbing, and canvas-level permissions, public
  sharing, and future explicit Save/Restore remain atomic.
- **Database schema:** No new tables or migrations. Tabs are persisted inside
  the existing `canvas.draft` JSONB column and `canvas.yjs_state` binary column.

## Data model and shared contracts

Extend `packages/shared/src/contracts.ts` (and export pure tab helpers from
`@trace/shared`):

- `markdownTabSchema`:
  - `id: string` (non-empty identifier; `"main"` for the legacy default tab,
    UUID/nanoid for newly created tabs)
  - `title: string` (trimmed, 1–120 chars; defaults to `"Tab 1"` on initial seed
    and `"Untitled tab"` on user creation)
  - `parentId: string | null` (`null` for root tabs)
  - `order: number` (finite numeric sort key among siblings)
  - `source: string` (the tab's Markdown content)
- `canvasDraftSchema`:
  - Add optional `tabs: z.array(markdownTabSchema).optional()`.
  - Keep `source: z.string().optional()` unchanged for non-Markdown canvases and
    backwards compatibility.
- `canvasCollaboration`:
  - Add `tabs: "tabs"`, `tabContents: "tabContents"`, and
    `activeTab: "activeTab"`.

### Pure tree helpers (`@trace/shared`)

- **Max nesting depth:** 3 levels (`depth` 0 = root, 1 = sub-tab, 2 =
  sub-sub-tab).
- **Tree construction (`buildMarkdownTabTree`):**
  - Sorts siblings by `(order asc, id asc)` for deterministic CRDT ordering.
  - Detects orphans (missing `parentId`) and cycles (from concurrent reparents)
    and promotes affected nodes to root so no tab is ever hidden or lost.
  - Enforces max depth when rendering/validating moves: if a concurrent edit
    creates depth > 2, clamping prevents infinite nesting.
- **Move validation (`canMoveTab`):**
  - Rejects moving a tab into itself or any of its descendants.
  - Rejects nesting when `targetDepth + 1 + draggedSubtreeHeight > 2`.
- **Order calculation (`computeTabOrder`):**
  - Uses midpoint between neighbors (`(prev + next) / 2`), `first - 1000` before
    the first sibling, or `last + 1000` after the last sibling. Re-normalizes
    sibling orders (`0, 1000, 2000, ...`) inside the same transaction if the gap
    drops below `1e-4`.
- **Subtree collection (`collectSubtreeIds`):**
  - Returns `[tabId, ...descendantIds]` for atomic deletion.
- **Legacy normalization (`resolveMarkdownTabs`):**
  - Given a `CanvasDraft`, returns `draft.tabs` when non-empty; otherwise
    returns a single synthetic root tab
    `[{ id: "main", title: "Tab 1", parentId: null, order: 0, source: draft.source ?? "" }]`.

## Yjs document structure and persistence

Inside a Markdown canvas `Y.Doc`:

- `doc.getMap("tabs")`: `Y.Map<Y.Map<unknown>>` mapping `tabId` to a `Y.Map`
  with keys `title` (`string`), `parentId` (`string | null`), and `order`
  (`number`).
- `doc.getMap("tabContents")`: `Y.Map<Y.Text>` mapping `tabId` to that tab's
  `Y.Text`.

### Seeding and backwards compatibility

- **On room load (`loadDraft` in `apps/server/src/modules/canvases/canvas-collaboration.ts`):**
  - If `item.yjsState` exists, apply it. For a Markdown canvas whose `yjsState`
    predates tabs (`doc.getMap("tabs").size === 0`), seed `"main"` in `tabs` and
    copy any existing `doc.getText("source")` text into `tabContents.get("main")`
    in a single transaction.
  - If `item.yjsState` is null, seed `tabs` and `tabContents` from
    `resolveMarkdownTabs(item.draft)`.
  - New Markdown canvases created via `POST /api/projects/:projectId/canvases`
    continue to initialize cleanly; `loadDraft` seeds the initial `"Tab 1"`
    entry on first open (or `canvas.routes.ts` can initialize `draft.tabs` with
    the default tab).
- **On persist (`storeDraft`):**
  - For Markdown canvases, serialize all tabs (metadata + `Y.Text.toString()`)
    into `draft.tabs` and mirror the first root tab's content into
    `draft.source` so legacy readers remain intact.
- **Live reads (`readLiveCanvasDraft`):**
  - For Markdown canvases with an active room, return live `tabs` and mirrored
    `source` from memory so public views reflect in-flight edits before the
    debounced Postgres flush.
- **Client defensive seeding:**
  - If an offline cached `Y.Doc` predates tabs (`tabs.size === 0`), the client
    synthesizes the same single `"main"` view from `doc.getText("source")`
    without mutating read-only sessions.

## Left sidebar, drag-and-drop, and heading outline

Build a reusable `MarkdownTabsSidebar` component under
`apps/web/src/modules/canvas/markdown/` used by both `MarkdownCanvas` (editable)
and `PublicCanvasRenderer` (read-only).

### Sidebar layout and actions

- Collapsible left sidebar (`~240px` wide on desktop; overlay drawer on narrow
  viewports `< 900px`), toggled via a sidebar button in `sheetBar`.
- Header displays **Document tabs** and (for editors only) a **`+`** button to
  create a new root tab, select it, and focus inline rename.
- Each tab row displays:
  - Expand/collapse chevron (when the tab has child tabs or is active with
    headings).
  - Tab title (double-click to inline-rename for editors; `Enter` or blur
    commits, `Escape` cancels; empty input reverts).
  - Compact collaborator presence dots for remote participants whose Yjs
    awareness `activeTab` matches that tab.
  - Hover/focus `⋯` action menu (editors only):
    - **Add sub-tab** (hidden or disabled at depth 2).
    - **Rename**.
    - **Delete** (disabled when only 1 tab remains in the document; shows a
      confirmation dialog when the tab has sub-tabs or non-empty content, then
      deletes the subtree atomically in one `doc.transact(...)`).

### Drag-and-drop reorder and reparent (editors only)

- Implemented with native HTML5 Drag and Drop (no extra library):
  - **Top 25% of target row:** insert _before_ target (same `parentId`).
  - **Middle 50% of target row:** nest _inside_ target as its last child (only
    if `canMoveTab` allows the resulting depth).
  - **Bottom 25% of target row:** insert _after_ target (same `parentId`).
- Visual drop cues: horizontal accent indicator line for before/after;
  highlighted outline/background on the row when nesting.
- On drop, updates `parentId` and `order` (and re-normalizes sibling orders if
  needed) inside a single `doc.transact(...)`.

### Heading outline (under the active tab)

- Extracted from the active CodeMirror `EditorView` using its existing Lezer
  Markdown syntax tree (`ATXHeading1`–`ATXHeading6`), updated on document
  changes without adding any extra Markdown parser.
- Rendered indented directly beneath the active tab in the sidebar, with visual
  indentation by heading level.
- Clicking a heading scrolls the editor cleanly to that heading
  (`EditorView.scrollIntoView(pos, { y: "start" })`) and places the cursor there
  when editable.

## Editor binding, presence, and URL deep-linking

- **Per-tab CodeMirror binding:**
  - Switching `activeTabId` re-mounts/re-binds CodeMirror `yCollab` to
    `tabContents.get(activeTabId)` with a dedicated `Y.UndoManager` per tab so
    Undo/Redo is isolated to the active tab.
  - If the active tab is deleted by another collaborator, selection falls back
    to its parent tab if present, otherwise the first root tab.
- **Presence awareness:**
  - Active editors/viewers publish `activeTab: activeTabId` in Yjs awareness so
    the sidebar shows which tab each peer is currently reading or editing.
- **URL deep-linking (`?tab=<tabId>`):**
  - On initial load (both authenticated canvas route and public file/project
    canvas view), read `?tab=<id>`. If found, activate it and auto-expand its
    ancestor tabs; otherwise fall back to the first root tab.
  - When the user selects a tab, update `?tab=<id>` via
    `window.history.replaceState` (preserving other query parameters and hash)
    so the browser URL is always shareable without polluting Back history.

## Public read-only view

Update `PublicMarkdownView` in
`apps/web/src/modules/public/PublicCanvasRenderer.tsx` to:

- Normalize tabs with `resolveMarkdownTabs(canvas.draft)`.
- Render the same `MarkdownTabsSidebar` in read-only mode (no add/rename/delete
  or drag-and-drop), complete with nested sub-tabs, active-tab heading outline,
  and `?tab=<id>` URL deep-linking.

## Verification

- **Unit tests (`packages/shared`):** tree construction, sibling ordering and
  re-normalization, max depth enforcement, cycle/orphan recovery, subtree
  deletion, and legacy `source` normalization.
- **Server tests (`apps/server`):** legacy Markdown `loadDraft` seeding,
  `storeDraft` persisting `draft.tabs` + mirrored `draft.source`, and
  `readLiveCanvasDraft` returning live tabs.
- **Repository checks:** `pnpm format:check`, `pnpm lint`, `pnpm typecheck`,
  and `pnpm build`.
- **Browser verification:** create root and nested sub-tabs (up to depth 3),
  rename, delete with confirmation, drag-and-drop reorder & reparent, jump via
  heading outline, reload with `?tab=<id>`, and verify the public read-only
  view.
