"use client";

import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { MermaidWysiwygEditor } from "@visimer/core";
import { MermaidCanvasView } from "@visimer/dom";
import {
  ArrowLeft,
  Boxes,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
} from "lucide-react";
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
import { CanvasZoomControls, useVisimerZoom } from "../CanvasZoomControls";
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
import { useIsDarkTheme } from "@/lib/use-is-dark-theme";
import { useIsMobile } from "@/lib/use-is-mobile";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import {
  MobileSourceOverlay,
  MobileSourceToggleButton,
} from "../MobileSourceOverlay";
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
  const isMobile = useIsMobile();
  const isDark = useIsDarkTheme();
  const [showMobileSource, setShowMobileSource] = useState(false);
  const isClass = subtype === "class";
  const heading = isClass ? "Class diagram" : "Sequence diagram";
  const diagramHeader = isClass ? "classDiagram" : "sequenceDiagram";
  const [joining, setJoining] = useState(!initial.pending.length);
  const [joined, setJoined] = useState(false);
  const [locked, setLocked] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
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
  const accessReadOnly =
    denied ||
    canvas.access === "viewer" ||
    status === "Access changed" ||
    Boolean(room?.readOnly) ||
    Boolean(!room && local?.state && !pending.length);
  const readOnly = accessReadOnly || locked || isMobile;
  const saving = syncing || status === "Saving on device";
  const editorMount = useRef<HTMLDivElement>(null);
  const diagramMount = useRef<HTMLDivElement>(null);
  const zoom = useVisimerZoom(diagramMount);
  const activeEngine = useRef<MermaidWysiwygEditor>(null);
  const editorRef = useRef<EditorView | null>(null);
  const diagramRef = useRef<MermaidCanvasView | null>(null);
  const editCompartment = useRef(new Compartment());
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const previewOkRef = useRef(false);
  const [preview, setPreview] = useState<"loading" | "ready" | "invalid">(
    "loading",
  );

  const buildEditExtensions = useEffectEvent(
    (isReadOnly: boolean, engine: MermaidWysiwygEditor) => [
      EditorState.readOnly.of(isReadOnly),
      EditorView.editable.of(!isReadOnly),
      keymap.of(
        isReadOnly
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
            ],
      ),
    ],
  );

  const mountEditor = useEffectEvent(
    (parent: HTMLElement, container: HTMLElement) => {
      const text = room?.document.getText(canvasCollaboration.text);
      const undo = text && !accessReadOnly ? new UndoManager(text) : undefined;
      const code = text?.toString() ?? source;
      const engine = new MermaidWysiwygEditor({ code });
      activeEngine.current = engine;
      const editor = new EditorView({
        parent,
        doc: code,
        extensions: [
          EditorState.lineSeparator.of("\n"),
          editCompartment.current.of(
            buildEditExtensions(readOnlyRef.current, engine),
          ),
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
          keymap.of(defaultKeymap),
          EditorView.updateListener.of((update) => {
            if (update.docChanged)
              engine.setCode(
                update.state.doc.toString(),
                room ? "external" : "code",
              );
          }),
        ],
      });
      editorRef.current = editor;
      const offChange = engine.on("change", ({ code, origin, edits }) => {
        if (room && (origin === "external" || readOnlyRef.current)) return;
        if (!room && readOnlyRef.current && origin !== "external") return;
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
        if (!room && !readOnlyRef.current && origin !== "external")
          actions.current?.edit(code);
      });
      const diagram = new MermaidCanvasView({
        editor: engine,
        container,
        readOnly: true,
        panZoom: true,
        accentColor: "#506522",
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
          theme: isDark ? "dark" : "default",
          securityLevel: "strict",
          htmlLabels: false,
          suppressErrorRendering: true,
        },
      });
      diagramRef.current = diagram;
      let diagramReadOnly = true;
      const offRender = diagram.on("render", ({ ok }) => {
        previewOkRef.current = ok;
        setPreview(ok ? "ready" : "invalid");
        const nextReadOnly = readOnlyRef.current || !ok;
        if (diagramReadOnly !== nextReadOnly) {
          diagramReadOnly = nextReadOnly;
          diagram.setReadOnly(nextReadOnly);
        }
      });
      const diagramHistory = (event: KeyboardEvent) => {
        if (readOnlyRef.current) return;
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
        editorRef.current = null;
        diagramRef.current = null;
        offRender();
        offChange();
        diagram.destroy();
        editor.destroy();
        undo?.destroy();
      };
    },
  );

  useEffect(() => {
    if (!denied && editorMount.current && diagramMount.current)
      return mountEditor(editorMount.current, diagramMount.current);
  }, [denied, accessReadOnly, room, subtype]);

  // Dynamically reconfigure lock/readOnly without resetting zoom/pan or editor state
  useEffect(() => {
    const editor = editorRef.current;
    const engine = activeEngine.current;
    if (editor && engine) {
      editor.dispatch({
        effects: editCompartment.current.reconfigure(
          buildEditExtensions(readOnly, engine),
        ),
      });
    }
    diagramRef.current?.setReadOnly(readOnly || !previewOkRef.current);
  }, [readOnly]);

  useEffect(() => {
    if (denied || readOnly || !diagramMount.current) return;
    return previewUmlBoxResizing(diagramMount.current, subtype);
  }, [denied, isDark, readOnly, subtype]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
    });
    return () => cancelAnimationFrame(id);
  }, [fullscreen]);

  useEffect(() => {
    if (!room) activeEngine.current?.setCode(source, "external");
  }, [room, source]);

  useEffect(() => {
    if (!cacheKey || preview === "loading" || accessReadOnly) return;
    const cache = () =>
      void cacheCanvasPage(canvasHref(canvas.id)).catch(() => {});
    cache();
    window.addEventListener("online", cache);
    return () => window.removeEventListener("online", cache);
  }, [cacheKey, canvas.id, preview, accessReadOnly]);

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
          aria-label="Back to project"
          className={`${canvasStyles.back} paper-btn paper-btn--white paper-btn--shadow`}
          onNavigate={(event) => {
            if (
              (unprotected.current || collaboration.unprotected.current) &&
              !window.confirm("Leave with unsaved draft changes?")
            )
              event.preventDefault();
          }}
        >
          <ArrowLeft size={16} aria-hidden />
          <span className="hidden sm:inline">Project</span>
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
          {!isMobile && (
            <span className={canvasStyles.status} role="status">
              {denied || room || (joining && ready)
                ? collaboration.status
                : syncing
                  ? "Saving draft…"
                  : status === "Synced"
                    ? "Draft saved"
                    : status}
            </span>
          )}
          <ThemeToggle
            aria-label="Toggle color theme"
            className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 shrink-0 items-center justify-center p-0 sm:h-8 sm:w-8"
          />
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
        <div className={styles.panes} data-fullscreen={fullscreen}>
          <section
            className={`${styles.pane} ${fullscreen ? "" : "canvas-pane"}`}
            hidden={fullscreen || isMobile}
            aria-label="Source"
          >
            <h2>Mermaid source</h2>
            <div
              ref={editorMount}
              className={`${styles.editor} ${canvasStyles.remoteCursors}`}
            />
          </section>
          <section
            className={`${styles.pane} ${fullscreen ? "" : "canvas-pane"}`}
            aria-label={heading}
          >
            <div className={styles.paneHeader}>
              <div className={styles.paneTitleGroup}>
                <h2>{heading}</h2>
                {(isMobile || locked) && (
                  <span className="paper-box paper-box--sm paper-box--tan px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                    {isMobile ? "View only" : "Locked"}
                  </span>
                )}
              </div>

              {isMobile ? (
                <div className={styles.paneActions}>
                  <MobileSourceToggleButton
                    open={showMobileSource}
                    onToggle={() => setShowMobileSource((prev) => !prev)}
                  />
                </div>
              ) : (
                <div className={styles.paneActions}>
                  {!readOnly && (
                    <button
                      type="button"
                      className="paper-btn paper-btn--white h-7.5 px-2.5 text-xs"
                      disabled={preview !== "ready"}
                      onClick={addElement}
                    >
                      {isClass ? "Add class" : "Add participant"}
                    </button>
                  )}

                  {!accessReadOnly && (
                    <button
                      type="button"
                      aria-pressed={locked}
                      aria-label={
                        locked ? "Unlock canvas editing" : "Lock canvas editing"
                      }
                      title={
                        locked
                          ? "Unlock editing"
                          : "Lock editing in editor and diagram"
                      }
                      onClick={() => setLocked((prev) => !prev)}
                      className={`paper-btn h-7.5 px-2.5 text-xs ${
                        locked ? "paper-btn--lime" : "paper-btn--white"
                      }`}
                    >
                      {locked ? (
                        <Lock size={13} aria-hidden="true" />
                      ) : (
                        <LockOpen size={13} aria-hidden="true" />
                      )}
                      <span>{locked ? "Locked" : "Lock"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    aria-pressed={fullscreen}
                    aria-label={
                      fullscreen
                        ? "Exit diagram full screen"
                        : "Enter diagram full screen"
                    }
                    title={
                      fullscreen
                        ? "Exit full screen (Esc)"
                        : "Full screen diagram analysis"
                    }
                    onClick={() => setFullscreen((prev) => !prev)}
                    className={`paper-btn h-7.5 px-2.5 text-xs ${
                      fullscreen ? "paper-btn--lime" : "paper-btn--white"
                    }`}
                  >
                    {fullscreen ? (
                      <Minimize2 size={13} aria-hidden="true" />
                    ) : (
                      <Maximize2 size={13} aria-hidden="true" />
                    )}
                    <span>
                      {fullscreen ? "Exit full screen" : "Full screen"}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {preview === "invalid" && !showMobileSource && (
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
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div
                ref={diagramMount}
                aria-hidden={(isMobile && showMobileSource) || undefined}
                className={`${styles.diagram} ${umlStyles.diagram} ${isMobile && showMobileSource ? "invisible" : ""}`}
              />
              {!(isMobile && showMobileSource) && (
                <CanvasZoomControls
                  zoom={zoom}
                  minZoom={0.1}
                  maxZoom={4}
                  onZoomOut={() => diagramRef.current?.zoomBy(1 / 1.25)}
                  onZoomIn={() => diagramRef.current?.zoomBy(1.25)}
                  onFit={() => diagramRef.current?.fitView()}
                />
              )}
              <MobileSourceOverlay
                open={isMobile && showMobileSource}
                label="Mermaid Source"
                source={
                  room
                    ? room.document.getText(canvasCollaboration.text).toString()
                    : source
                }
              />
            </div>
          </section>
        </div>
      )}
    </>
  );
}
