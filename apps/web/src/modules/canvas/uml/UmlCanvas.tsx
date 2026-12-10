"use client";

import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { MermaidWysiwygEditor } from "@visimer/core";
import { MermaidCanvasView } from "@visimer/dom";
import { ArrowLeft, Boxes } from "lucide-react";
import mermaid from "mermaid";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { CanvasDetail } from "@trace/shared";
import { cacheCanvasPage } from "../cache-canvas-page";
import { canvasHref } from "../canvas-api";
import type { OfflineCanvas, OfflineTextDraft } from "../offline-drafts";
import { useOfflineTextDraft } from "../use-offline-text-draft";
import canvasStyles from "../CanvasView.module.css";
import styles from "../flow/FlowCanvas.module.css";

export function UmlCanvas({
  canvas,
  backHref,
  initial,
  accountId,
  cacheKey,
}: {
  canvas: OfflineCanvas & Pick<CanvasDetail, "access">;
  backHref: string;
  initial: OfflineTextDraft;
  accountId: string;
  cacheKey?: string;
}) {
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
    enabled: true,
  });
  const readOnly = canvas.access === "viewer" || status === "Access changed";
  const saving = syncing || status === "Saving on device";
  const editorMount = useRef<HTMLDivElement>(null);
  const diagramMount = useRef<HTMLDivElement>(null);
  const activeEngine = useRef<MermaidWysiwygEditor>(null);
  const [preview, setPreview] = useState<"loading" | "ready" | "invalid">(
    "loading",
  );

  const mountEditor = useEffectEvent(
    (parent: HTMLElement, container: HTMLElement) => {
      const engine = new MermaidWysiwygEditor({ code: source });
      activeEngine.current = engine;
      const editor = new EditorView({
        parent,
        doc: source,
        extensions: [
          EditorState.lineSeparator.of("\n"),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({
            "aria-label": "Mermaid class source",
            tabindex: "0",
          }),
          lineNumbers(),
          keymap.of([
            ...(readOnly
              ? []
              : [
                  { key: "Mod-z", run: () => engine.undo() },
                  { key: "Mod-Shift-z", run: () => engine.redo() },
                  { key: "Mod-y", run: () => engine.redo() },
                  indentWithTab,
                ]),
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged)
              engine.setCode(update.state.doc.toString(), "code");
          }),
        ],
      });
      const offChange = engine.on("change", ({ code, origin, edits }) => {
        if (origin !== "code") {
          editor.dispatch({
            changes: edits.map(({ start, end, text }) => ({
              from: start,
              to: end,
              insert: text,
            })),
          });
        }
        if (!readOnly && origin !== "external") actions.current?.edit(code);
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
            if (code.trim() && engine.result.typeInfo?.id !== "class") {
              throw new Error("Start the Mermaid source with classDiagram.");
            }
            return mermaid.render(id, code.trim() ? code : "classDiagram");
          },
        },
        mermaidConfig: {
          securityLevel: "strict",
          htmlLabels: false,
          suppressErrorRendering: true,
        },
      });
      let diagramReadOnly = true;
      const offRender = diagram.on("render", ({ ok }) => {
        setPreview(ok ? "ready" : "invalid");
        const nextReadOnly = readOnly || !ok;
        if (diagramReadOnly !== nextReadOnly) {
          diagramReadOnly = nextReadOnly;
          diagram.setReadOnly(nextReadOnly);
        }
      });
      return () => {
        activeEngine.current = null;
        offRender();
        offChange();
        diagram.destroy();
        editor.destroy();
      };
    },
  );

  useEffect(() => {
    if (editorMount.current && diagramMount.current)
      return mountEditor(editorMount.current, diagramMount.current);
  }, [readOnly]);

  useEffect(() => {
    activeEngine.current?.setCode(source, "external");
  }, [source]);

  useEffect(() => {
    if (!cacheKey || preview === "loading" || readOnly) return;
    const cache = () =>
      void cacheCanvasPage(canvasHref(canvas.id)).catch(() => {});
    cache();
    window.addEventListener("online", cache);
    return () => window.removeEventListener("online", cache);
  }, [cacheKey, canvas.id, preview, readOnly]);

  function addClass() {
    const engine = activeEngine.current;
    if (!engine || readOnly || preview !== "ready") return;
    if (!engine.code.trim()) engine.setCode("classDiagram\n", "canvas");
    engine.dispatch({ type: "cl.addClass" });
  }

  return (
    <>
      <header className={canvasStyles.toolbar}>
        <Link
          href={backHref}
          className={canvasStyles.back}
          onNavigate={(event) => {
            if (
              unprotected.current &&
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
        <span className={canvasStyles.status} role="status">
          {syncing
            ? "Saving draft…"
            : status === "Synced"
              ? "Draft saved"
              : status}
        </span>
      </header>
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
      <div className={styles.panes}>
        <section className={styles.pane} aria-label="Source">
          <h2>Mermaid source</h2>
          <div ref={editorMount} className={styles.editor} />
        </section>
        <section className={styles.pane} aria-label="Class diagram">
          <h2 className="flex items-center justify-between gap-2">
            Class diagram
            {!readOnly && (
              <button
                type="button"
                className="rounded border border-current px-2 py-1 font-medium disabled:opacity-50"
                disabled={preview !== "ready"}
                onClick={addClass}
              >
                Add class
              </button>
            )}
          </h2>
          {preview === "invalid" && (
            <p className={styles.diagramError} role="status">
              Fix the Mermaid class source to resume visual editing.
            </p>
          )}
          <div ref={diagramMount} className={styles.diagram} />
        </section>
      </div>
    </>
  );
}
