"use client";

import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { MermaidWysiwygEditor } from "@visimer/core";
import { MermaidCanvasView } from "@visimer/dom";
import { ArrowLeft, Boxes } from "lucide-react";
import mermaid from "mermaid";
import Link from "next/link";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { UndoManager } from "yjs";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import {
  canvasCollaboration,
  type CanvasDetail,
  type UmlSubtype,
} from "@trace/shared";
import { CanvasParticipants } from "../CanvasParticipants";
import { cacheCanvasPage } from "../cache-canvas-page";
import { canvasHref } from "../canvas-api";
import type {
  OfflineCanvas,
  OfflineDraft,
  OfflineTextDraft,
} from "../offline-drafts";
import { useCanvasRoom } from "../use-canvas-room";
import { useOfflineTextDraft } from "../use-offline-text-draft";
import { previewUmlBoxResizing } from "./uml-box-preview";
import canvasStyles from "../CanvasView.module.css";
import styles from "../flow/FlowCanvas.module.css";
import umlStyles from "./UmlCanvas.module.css";

export function UmlCanvas({
  canvas,
  subtype,
  backHref,
  initial,
  local,
  accountId,
  cacheKey,
}: {
  canvas: OfflineCanvas & Pick<CanvasDetail, "access">;
  subtype: UmlSubtype;
  backHref: string;
  initial: OfflineTextDraft;
  local?: OfflineDraft;
  accountId: string;
  cacheKey?: string;
}) {
  const isClass = subtype === "class";
  const heading = isClass ? "Class diagram" : "Sequence diagram";
  const diagramHeader = isClass ? "classDiagram" : "sequenceDiagram";
  const [joining, setJoining] = useState(!initial.pending.length);
  const [joined, setJoined] = useState(false);
  const {
    actions,
    conflict,
    pending,
    selected,
    source,
    status,
    syncing,
    unprotected,
  } = useOfflineTextDraft({
    type: "uml",
    id: canvas.id,
    projectId: canvas.projectId,
    accountId,
    cacheKey,
    initial,
    readOnly: canvas.access === "viewer",
    enabled: !joined,
  });
  const collaboration = useCanvasRoom(canvas, local, { enabled: joining });
  const ready =
    !pending.length && (status === "Synced" || canvas.access === "viewer");
  // Upload any Phase 1 text draft before binding the editor to Yjs.
  useLayoutEffect(() => {
    if (!ready || unprotected.current || joined) return;
    setJoining(true);
    if (collaboration.room) setJoined(true);
  }, [collaboration.room, joined, ready, unprotected]);
  const room = joined ? collaboration.room : null;
  const denied = collaboration.status === "Access denied";
  const readOnly =
    denied ||
    canvas.access === "viewer" ||
    status === "Access changed" ||
    Boolean(room?.readOnly) ||
    Boolean(!room && local?.state && !pending.length);
  const saving = syncing || status === "Saving on device";
  const editorMount = useRef<HTMLDivElement>(null);
  const diagramMount = useRef<HTMLDivElement>(null);
  const activeEngine = useRef<MermaidWysiwygEditor>(null);
  const [preview, setPreview] = useState<"loading" | "ready" | "invalid">(
    "loading",
  );

  const mountEditor = useEffectEvent(
    (parent: HTMLElement, container: HTMLElement) => {
      const text = room?.document.getText(canvasCollaboration.text);
      const undo = text && !readOnly ? new UndoManager(text) : undefined;
      const code = text?.toString() ?? source;
      const engine = new MermaidWysiwygEditor({ code });
      activeEngine.current = engine;
      const editor = new EditorView({
        parent,
        doc: code,
        extensions: [
          EditorState.lineSeparator.of("\n"),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({
            "aria-label": `Mermaid ${subtype} source`,
            tabindex: "0",
          }),
          lineNumbers(),
          ...(room && text
            ? [
                yCollab(text, room.provider.awareness, {
                  undoManager: undo ?? false,
                }),
              ]
            : []),
          keymap.of([
            ...(readOnly
              ? []
              : [
                  indentWithTab,
                  ...(room
                    ? yUndoManagerKeymap
                    : [
                        { key: "Mod-z", run: () => engine.undo() },
                        { key: "Mod-Shift-z", run: () => engine.redo() },
                        { key: "Mod-y", run: () => engine.redo() },
                      ]),
                ]),
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged)
              engine.setCode(
                update.state.doc.toString(),
                room ? "external" : "code",
              );
          }),
        ],
      });
      const offChange = engine.on("change", ({ code, origin, edits }) => {
        if (room && (origin === "external" || readOnly)) return;
        if (origin !== "code") {
          undo?.stopCapturing();
          editor.dispatch({
            changes: edits.map(({ start, end, text }) => ({
              from: start,
              to: end,
              insert: text,
            })),
          });
          undo?.stopCapturing();
        }
        if (!room && !readOnly && origin !== "external")
          actions.current?.edit(code);
      });
      const diagram = new MermaidCanvasView({
        editor: engine,
        container,
        readOnly: true,
        panZoom: true,
        accentColor: "var(--coral)",
        mermaid: {
          initialize: mermaid.initialize,
          parse: mermaid.parse,
          async render(id, code) {
            if (code.trim() && engine.result.typeInfo?.id !== subtype) {
              throw new Error(
                `Start the Mermaid source with ${diagramHeader}.`,
              );
            }
            return mermaid.render(id, code.trim() ? code : diagramHeader);
          },
        },
        mermaidConfig: {
          securityLevel: "strict",
          htmlLabels: false,
          suppressErrorRendering: true,
        },
      });
      const stopPreview = readOnly
        ? undefined
        : previewUmlBoxResizing(container, subtype);
      let diagramReadOnly = true;
      const offRender = diagram.on("render", ({ ok }) => {
        setPreview(ok ? "ready" : "invalid");
        const nextReadOnly = readOnly || !ok;
        if (diagramReadOnly !== nextReadOnly) {
          diagramReadOnly = nextReadOnly;
          diagram.setReadOnly(nextReadOnly);
        }
      });
      const diagramHistory = (event: KeyboardEvent) => {
        const key = event.key.toLowerCase();
        if (
          !(event.metaKey || event.ctrlKey) ||
          event.altKey ||
          (key !== "z" && key !== "y")
        )
          return;
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          (target.isContentEditable || target.matches("input, textarea"))
        )
          return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.shiftKey || key === "y") undo?.redo();
        else undo?.undo();
      };
      if (undo) container.addEventListener("keydown", diagramHistory, true);
      return () => {
        container.removeEventListener("keydown", diagramHistory, true);
        activeEngine.current = null;
        offRender();
        offChange();
        stopPreview?.();
        diagram.destroy();
        editor.destroy();
        undo?.destroy();
      };
    },
  );

  useEffect(() => {
    if (!denied && editorMount.current && diagramMount.current)
      return mountEditor(editorMount.current, diagramMount.current);
  }, [denied, readOnly, room, subtype]);

  useEffect(() => {
    if (!room) activeEngine.current?.setCode(source, "external");
  }, [room, source]);

  useEffect(() => {
    if (!cacheKey || preview === "loading" || readOnly) return;
    const cache = () =>
      void cacheCanvasPage(canvasHref(canvas.id)).catch(() => {});
    cache();
    window.addEventListener("online", cache);
    return () => window.removeEventListener("online", cache);
  }, [cacheKey, canvas.id, preview, readOnly]);

  function addElement() {
    const engine = activeEngine.current;
    if (!engine || readOnly || preview !== "ready") return;
    if (!engine.code.trim()) engine.setCode(`${diagramHeader}\n`, "canvas");
    engine.dispatch(
      isClass ? { type: "cl.addClass" } : { type: "seq.addParticipant" },
    );
  }

  return (
    <>
      <header className={canvasStyles.toolbar}>
        <Link
          href={backHref}
          className={canvasStyles.back}
          onNavigate={(event) => {
            if (
              (unprotected.current || collaboration.unprotected.current) &&
              !window.confirm("Leave with unsaved draft changes?")
            )
              event.preventDefault();
          }}
        >
          <ArrowLeft size={16} aria-hidden /> Project
        </Link>
        <h1 className={canvasStyles.title}>
          <Boxes size={18} aria-hidden /> <span>{canvas.name}</span>
        </h1>
        <div className={canvasStyles.activity}>
          {room && collaboration.people.length > 0 && (
            <CanvasParticipants
              people={collaboration.people}
              selfId={collaboration.selfId}
            />
          )}
          <span className={canvasStyles.status} role="status">
            {denied || room || (joining && ready)
              ? collaboration.status
              : syncing
                ? "Saving draft…"
                : status === "Synced"
                  ? "Draft saved"
                  : status}
          </span>
        </div>
      </header>
      {denied && (
        <p className={canvasStyles.saveError} role="alert">
          Trace could not confirm your canvas access. Reload to check your
          permissions.
        </p>
      )}
      {room && collaboration.status === "Draft unsaved" && (
        <p className={canvasStyles.saveError} role="alert">
          The room could not save this draft.
          <button type="button" onClick={room.retrySave}>
            Retry saving
          </button>
        </p>
      )}
      {(status === "Could not save on device" || status === "Sync paused") && (
        <p className={canvasStyles.saveError} role="alert">
          {status === "Sync paused"
            ? "The server could not save this draft."
            : "Your latest edits are still open in the editor. Retry before closing it."}
          <button type="button" onClick={() => actions.current?.retry()}>
            Retry saving
          </button>
        </p>
      )}
      {status === "Access changed" && (
        <p className={canvasStyles.saveError} role="alert">
          Trace could not confirm edit access. You can still copy your draft.
        </p>
      )}
      {pending.some((entry) => entry.id !== selected) && (
        <label className={canvasStyles.saveError}>
          Draft on this device{" "}
          <select
            value={selected}
            disabled={saving || unprotected.current || readOnly}
            onChange={(event) => actions.current?.select(event.target.value)}
          >
            <option value="" disabled>
              Choose a draft
            </option>
            {pending.map((entry, index) => (
              <option key={entry.id} value={entry.id}>
                Draft {index + 1} · based on revision {entry.revision}
              </option>
            ))}
          </select>
        </label>
      )}
      {conflict && (
        <div className={canvasStyles.saveError}>
          <p role="alert">
            The server draft changed. Your edits are still in the editor.
          </p>
          <details>
            <summary>Compare with server revision {conflict.revision}</summary>
            <pre className={styles.comparison}>{conflict.source}</pre>
          </details>
          <button
            type="button"
            disabled={saving || readOnly}
            onClick={() => actions.current?.resolve(true)}
          >
            Keep my draft
          </button>
          <button
            type="button"
            disabled={saving || readOnly}
            onClick={() => actions.current?.resolve(false)}
          >
            Use server draft
          </button>
        </div>
      )}
      {!denied && (
        <div className={styles.panes}>
          <section className={styles.pane} aria-label="Source">
            <h2>Mermaid source</h2>
            <div
              ref={editorMount}
              className={`${styles.editor} ${canvasStyles.remoteCursors}`}
            />
          </section>
          <section className={styles.pane} aria-label={heading}>
            <h2 className="flex items-center justify-between gap-2">
              {heading}
              {!readOnly && (
                <button
                  type="button"
                  className="rounded border border-current px-2 py-1 font-medium disabled:opacity-50"
                  disabled={preview !== "ready"}
                  onClick={addElement}
                >
                  {isClass ? "Add class" : "Add participant"}
                </button>
              )}
            </h2>
            {preview === "invalid" && (
              <p className={styles.diagramError} role="status">
                Fix the Mermaid {subtype} source to resume visual editing.
              </p>
            )}
            {!isClass && !readOnly && preview === "ready" && (
              <p className="px-3 py-2 text-xs">
                Hover a lifeline to add a message. Double-click labels to edit.
                Drag messages to reorder them.
              </p>
            )}
            <div
              ref={diagramMount}
              className={`${styles.diagram} ${umlStyles.diagram}`}
            />
          </section>
        </div>
      )}
    </>
  );
}
