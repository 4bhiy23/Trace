# Canvas collaboration

## Architecture

```mermaid
flowchart LR
    Editor["CodeMirror + Y.Text('markdown')"] <-->|Yjs updates and awareness| Room["Hocuspocus room keyed by canvas UUID"]
    Room <-->|Load and save draft| DB[("PostgreSQL canvas row")]
```

The Markdown, DBML, Architecture, Flow, and UML Class editors wait for initial sync or recover a cached draft, then bind CodeMirror to the
room's Yjs text. DBML also uses a Yjs map for table positions, updated on drop.
The browser connects to `/api/collaboration` on the API server. In
[canvas-collaboration.ts](./canvas-collaboration.ts), Hocuspocus checks the
WebSocket origin, authenticates the Better Auth session, and resolves project
access. Editors can send document updates. Viewers receive them through
read-only connections. Yjs awareness carries participant names, colors, and
editor cursors in memory.

## Persistence and recovery

`onStoreDocument` debounces writes by 500 ms, with a two-second maximum debounce. Each save updates these fields together in a single revision-checked write to the [canvas row](../../db/schema/canvases.ts).

| Field          | Purpose                                                       |
| -------------- | ------------------------------------------------------------- |
| `yjs_state`    | Encoded Yjs document, including the IDs needed to merge edits |
| `draft.source` | Plain canvas source returned by the REST API                  |
| `draft.layout` | DBML table positions returned by the REST API                 |
| `revision`     | Counter used to reject stale draft replacements               |

After PostgreSQL commits, the server sends a `draft:saved:` acknowledgement with the saved Yjs snapshot. The editor shows **Saved** when that snapshot matches its local document. On a write failure, the room retains the draft in memory and the editor offers **Retry save**.

On graceful shutdown, [index.ts](../../index.ts) calls Hocuspocus `destroy()` to flush pending stores before closing PostgreSQL. On the next join, `onLoadDocument` restores `yjs_state`. For older rows without Yjs state, it seeds the room from `draft.source` and persists that initial state before sync. After an abrupt stop, the server recovers the last committed state and merges pending edits from browsers as they reconnect.

## Browser recovery

[IndexedDB](../../../../web/src/modules/canvas/offline-drafts.ts) stores
Markdown, DBML, Architecture, and UML Class editor drafts by account and canvas ID. The DBML draft
includes source and table positions. **Saved on device** means the browser
committed the edits locally, so they survive closing the tab or browser.
When the canvas page can load during an API outage, it can recover the cached
draft for the same unexpired browser session. Yjs merges the cached state into
the room on reconnect. Sign-out clears the account's local drafts, and
confirmed access loss clears the affected canvas.

Architecture, Flow, and UML Class editors recover pending local-first drafts before switching to Yjs.
The existing revision-checked replacement applies a matching draft through the
room. A stale draft stays on the device for comparison with the server draft
until the editor resolves it. After joining, source and diagram edits share one
Yjs text and each editor's undo history.

Flow only stores unsynced Yjs changes on the device when the room is offline.
It clears the cached changes when the server confirms it has saved them.

DBML editors send live table drag previews through awareness. The server uses
the authenticated participant's color and excludes drag previews from viewers.
Other clients display the preview while the drag is active. Only the final
position on drop goes into the shared draft and the browser cache.

## REST compatibility and deployment

[PATCH /api/canvases/:canvasId](./canvas.routes.ts) applies Markdown, DBML, Architecture, Flow, and UML Class
replacements through the same room. It returns `409` for stale revisions or
pending collaborative edits.

Apply the [Yjs state migration](../../../drizzle/0004_legal_umar.sql) before starting the upgraded API. Forward WebSocket upgrades to the API and run one collaboration server per database, since active rooms live in that process.
