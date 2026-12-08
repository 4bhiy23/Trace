import { useEffect, useEffectEvent, useRef, useState } from "react";
import Link from "next/link";
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
} from "@codemirror/autocomplete";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import {
  bracketMatching,
  defaultHighlightStyle,
  indentService,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { EditorState } from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import type { CanvasDetail } from "@trace/shared";
import { MermaidWysiwygEditor } from "@visimer/core";
import { MermaidCanvasView } from "@visimer/dom";
import { ArrowLeft, Workflow } from "lucide-react";
import mermaid from "mermaid";
import { cacheCanvasPage } from "../cache-canvas-page";
import { canvasHref } from "../canvas-api";
import canvasStyles from "../CanvasView.module.css";
import type { OfflineCanvas, OfflineTextDraft } from "../offline-drafts";
import { useOfflineTextDraft } from "../use-offline-text-draft";
import { flowCompletions, flowIndent, flowLanguage } from "./flow-editor";
import styles from "./FlowCanvas.module.css";

export function FlowCanvas({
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
  const draft = useOfflineTextDraft({
    type: "flow",
    id: canvas.id,
    projectId: canvas.projectId,
    readOnly: canvas.access === "viewer",
    enabled: true,
    accountId,
    cacheKey,
    initial,
  });
  const {
    actions,
    conflict,
    pending,
    selected,
    source,
    status,
    syncing,
    unprotected,
  } = draft;
  const readOnly = canvas.access === "viewer" || status === "Access changed";
  const [diagramError, setDiagramError] = useState(false);
  const [previewSettled, setPreviewSettled] = useState(false);
  const editorMount = useRef<HTMLDivElement>(null);
  const diagramMount = useRef<HTMLDivElement>(null);
  const activeEngine = useRef<MermaidWysiwygEditor>(null);
  const recovering = syncing || status === "Saving on device";

  const openEditor = useEffectEvent(
    (parent: HTMLElement, diagram: HTMLElement) => {
      const engine = new MermaidWysiwygEditor({ code: source });
      activeEngine.current = engine;
      const editor = new EditorView({
        parent,
        doc: source,
        extensions: [
          flowLanguage,
          syntaxHighlighting(defaultHighlightStyle),
          lineNumbers(),
          bracketMatching(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          highlightSelectionMatches(),
          indentUnit.of("    "),
          indentService.of(flowIndent),
          EditorState.readOnly.of(readOnly),
          EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({
            "aria-label": "Mermaid source",
            tabindex: "0",
          }),
          ...(readOnly
            ? []
            : [
                closeBrackets(),
                autocompletion({ override: [flowCompletions] }),
              ]),
          keymap.of([
            ...(readOnly
              ? []
              : [
                  { key: "Tab", run: acceptCompletion },
                  indentWithTab,
                  ...closeBracketsKeymap,
                  { key: "Mod-z", run: () => engine.undo() },
                  { key: "Mod-Shift-z", run: () => engine.redo() },
                  { key: "Mod-y", run: () => engine.redo() },
                ]),
            ...searchKeymap,
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) engine.setCode(update.state.doc.toString());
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
        if (origin !== "external") actions.current?.edit(code);
      });
      const view = new MermaidCanvasView({
        editor: engine,
        container: diagram,
        readOnly,
        panZoom: true,
        accentColor: "var(--coral)",
        mermaid: {
          initialize: mermaid.initialize,
          parse: mermaid.parse,
          async render(id, code) {
            if (code.trim() && engine.result.typeInfo?.id !== "flowchart") {
              throw new Error(
                "Start the Mermaid source with a flowchart header.",
              );
            }
            return mermaid.render(id, code.trim() ? code : "flowchart TD");
          },
        },
        mermaidConfig: {
          securityLevel: "strict",
          htmlLabels: false,
          suppressErrorRendering: true,
        },
      });
      let diagramReadOnly = readOnly;
      const offRender = view.on("render", ({ ok }) => {
        setDiagramError(!ok);
        setPreviewSettled(true);
        if (diagramReadOnly !== (readOnly || !ok)) {
          diagramReadOnly = readOnly || !ok;
          view.setReadOnly(diagramReadOnly);
        }
      });

      return () => {
        activeEngine.current = null;
        offRender();
        offChange();
        view.destroy();
        editor.destroy();
      };
    },
  );

  useEffect(() => {
    if (editorMount.current && diagramMount.current) {
      return openEditor(editorMount.current, diagramMount.current);
    }
  }, [readOnly]);

  useEffect(() => {
    activeEngine.current?.setCode(source, "external");
  }, [source]);

  useEffect(() => {
    if (!cacheKey || !previewSettled || readOnly) return;
    const cache = () =>
      void cacheCanvasPage(canvasHref(canvas.id)).catch(() => {});
    cache();
    window.addEventListener("online", cache);
    return () => window.removeEventListener("online", cache);
  }, [cacheKey, canvas.id, previewSettled, readOnly]);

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
            ) {
              event.preventDefault();
            }
          }}
        >
          <ArrowLeft size={16} aria-hidden /> Project
        </Link>
        <h1 className={canvasStyles.title}>
          <Workflow size={18} aria-hidden /> <span>{canvas.name}</span>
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
            disabled={recovering || unprotected.current || readOnly}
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
            disabled={recovering || readOnly}
            onClick={() => actions.current?.resolve(true)}
          >
            Keep my draft
          </button>
          <button
            type="button"
            disabled={recovering || readOnly}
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
        <section className={styles.pane} aria-label="Flowchart">
          <h2>Flowchart</h2>
          {diagramError && (
            <p className={styles.diagramError} role="status">
              Fix the Mermaid source to resume visual editing.
            </p>
          )}
          <div ref={diagramMount} className={styles.diagram} />
        </section>
      </div>
    </>
  );
}
