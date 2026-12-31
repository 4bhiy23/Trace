"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Layers } from "lucide-react";
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completeFromList,
  type CompletionContext,
} from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  StreamLanguage,
  bracketMatching,
  defaultHighlightStyle,
  indentService,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import {
  Compartment,
  EditorState,
  Transaction,
  type ChangeSpec,
} from "@codemirror/state";
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { canvasCollaboration, type CanvasDetail } from "@trace/shared";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import * as Y from "yjs";
import { canvasHref } from "../canvas-api";
import { cacheCanvasPage } from "../cache-canvas-page";
import { CanvasParticipants } from "../CanvasParticipants";
import type {
  OfflineArchitecture,
  OfflineCanvas,
  OfflineDraft,
} from "../offline-drafts";
import { renderMermaid } from "../render-mermaid";
import { useCanvasRoom } from "../use-canvas-room";
import { useOfflineTextDraft } from "../use-offline-text-draft";
import { ArchitectureDiagram } from "./ArchitectureDiagram";
import { useIsDarkTheme } from "@/lib/use-is-dark-theme";
import { useIsMobile } from "@/lib/use-is-mobile";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import canvas from "../CanvasView.module.css";
import styles from "./ArchitectureCanvas.module.css";

const architectureLanguage = StreamLanguage.define({
  languageData: {
    commentTokens: { line: "%%" },
    closeBrackets: { brackets: ["(", "[", "{"] },
  },
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match("%%")) {
      stream.skipToEnd();
      return "comment";
    }
    if (
      stream.match(/^(?:architecture-beta|service|group|junction|in|align)\b/)
    )
      return "keyword";
    if (stream.match(/^\[[^\]]*\]/)) return "string";
    if (stream.match(/^\([^)]*\)/)) return "atom";
    if (stream.match(/^(?:<?--|[<>:])/)) return "operator";
    stream.next();
    return null;
  },
});

const completeArchitectureStatement = completeFromList(
  ["architecture-beta", "service", "group", "junction"].map((label) => ({
    label,
    type: "keyword",
  })),
);
const completeParentKeyword = completeFromList([
  { label: "in", type: "keyword" },
]);

function architectureCompletions(context: CompletionContext) {
  const line = context.state.doc.lineAt(context.pos);
  const before = line.text.slice(0, context.pos - line.from);
  if (/^\s*[\w-]*$/.test(before)) return completeArchitectureStatement(context);
  if (
    /^\s*(?:service|group)\s+[\w-]+(?:\([^)]*\))?(?:\[[^\]]*\])?\s+(?:in?)?$/.test(
      before,
    )
  ) {
    return completeParentKeyword(context);
  }
  return null;
}

export function ArchitectureCanvas({
  canvas: item,
  accountId,
  cacheKey,
  initial,
  local,
}: {
  canvas: OfflineCanvas & Pick<CanvasDetail, "access">;
  accountId: string;
  cacheKey?: string;
  initial: OfflineArchitecture;
  local?: OfflineDraft;
}) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const isDark = useIsDarkTheme();
  const [joining, setJoining] = useState(!initial.pending.length);
  const [joined, setJoined] = useState(false);
  const [locked, setLocked] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const draft = useOfflineTextDraft({
    type: "architecture",
    id: item.id,
    projectId: item.projectId,
    accountId,
    cacheKey,
    initial,
    readOnly: item.access === "viewer",
    enabled: !joined,
  });
  const { actions, pending, conflict, selected, syncing } = draft;
  const ready =
    !pending.length && (draft.status === "Synced" || item.access === "viewer");
  const collaboration = useCanvasRoom(item, local, { enabled: joining });
  // Finish the handoff before the next edit can reach the local-first editor.
  useLayoutEffect(() => {
    if (!ready || draft.unprotected.current) return;
    setJoining(true);
    if (collaboration.room) setJoined(true);
  }, [collaboration.room, draft.unprotected, ready]);
  const room = joined ? collaboration.room : null;
  const denied = collaboration.status === "Access denied";
  const status = denied || room ? collaboration.status : draft.status;
  const accessReadOnly = Boolean(
    denied ||
    room?.readOnly ||
    item.access === "viewer" ||
    status === "Access changed",
  );
  const readOnly = accessReadOnly || locked || isMobile;
  const [liveSource, setLiveSource] = useState<{
    document: Y.Doc;
    source: string;
  }>();
  const source = room
    ? liveSource?.document === room.document
      ? liveSource.source
      : room.document.getText(canvasCollaboration.text).toString()
    : draft.source;
  const mount = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const editCompartment = useRef(new Compartment());
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const [preview, setPreview] = useState<{ svg: string; source: string }>();
  const [error, setError] = useState<{ message: string; source: string }>();
  const hasPreview = Boolean(preview);

  const buildEditExtensions = useEffectEvent((isReadOnly: boolean) => [
    EditorState.readOnly.of(isReadOnly),
    EditorView.editable.of(!isReadOnly),
    ...(isReadOnly
      ? []
      : [
          closeBrackets(),
          autocompletion({ override: [architectureCompletions] }),
          keymap.of([
            { key: "Tab", run: acceptCompletion },
            indentWithTab,
            ...closeBracketsKeymap,
            ...(room ? yUndoManagerKeymap : historyKeymap),
          ]),
        ]),
  ]);

  const openEditor = useEffectEvent((parent: HTMLElement) => {
    const text = room?.document.getText(canvasCollaboration.text);
    const undo = text && new Y.UndoManager(text);
    const editor = new EditorView({
      parent,
      doc: text?.toString() ?? source,
      extensions: [
        EditorState.lineSeparator.of("\n"),
        editCompartment.current.of(buildEditExtensions(readOnlyRef.current)),
        EditorView.contentAttributes.of({
          "aria-label": "Mermaid source",
          "aria-multiline": "true",
          tabindex: "0",
        }),
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        highlightSelectionMatches(),
        indentUnit.of("    "),
        indentService.of((context, position) => {
          if (
            context.simulatedBreak === position &&
            /^\s*architecture-beta\s*$/.test(context.lineAt(position, -1).text)
          )
            return context.unit;
          return undefined;
        }),
        bracketMatching(),
        ...(room && text && undo
          ? [yCollab(text, room.provider.awareness, { undoManager: undo })]
          : [history()]),
        keymap.of([...searchKeymap, ...defaultKeymap]),
        architectureLanguage,
        syntaxHighlighting(defaultHighlightStyle),
        EditorView.updateListener.of((update) => {
          if (room && update.docChanged) {
            setLiveSource({
              document: room.document,
              source: update.state.doc.toString(),
            });
            return;
          }
          if (
            update.docChanged &&
            update.transactions.some(
              (tx) => tx.annotation(Transaction.addToHistory) !== false,
            )
          )
            actions.current?.edit(update.state.doc.toString());
        }),
      ],
    });
    view.current = editor;
    return () => {
      editor.destroy();
      undo?.destroy();
      view.current = null;
    };
  });
  useEffect(() => {
    if (mount.current && !denied) return openEditor(mount.current);
  }, [denied, accessReadOnly, room]);

  useEffect(() => {
    view.current?.dispatch({
      effects: editCompartment.current.reconfigure(
        buildEditExtensions(readOnly),
      ),
    });
  }, [readOnly]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
    });
    return () => cancelAnimationFrame(id);
  }, [fullscreen]);

  useEffect(() => {
    if (room) return;
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== source) {
      editor.dispatch({
        changes: {
          from: 0,
          to: editor.state.doc.length,
          insert: source,
        },
        annotations: Transaction.addToHistory.of(false),
      });
    }
  }, [room, source]);

  useEffect(() => {
    if (denied) return;
    let active = true;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          if (!source.trim())
            throw new Error("Start the diagram with architecture-beta.");
          const svg = await renderMermaid(source, "architecture");
          if (!active) return;
          setPreview({ svg, source: source });
          setError(undefined);
        } catch (cause) {
          if (!active) return;
          setError({
            source: source,
            message: cause instanceof Error ? cause.message : String(cause),
          });
        }
      })();
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [denied, isDark, source]);

  const previewSettled = hasPreview || Boolean(error);
  useEffect(() => {
    if (!cacheKey || !previewSettled) return;
    const cache = () =>
      void cacheCanvasPage(canvasHref(item.id)).catch(() => {});
    cache();
    window.addEventListener("online", cache);
    return () => window.removeEventListener("online", cache);
  }, [cacheKey, item.id, previewSettled]);

  const matchingPreview = preview?.source === source;
  const canEdit = !readOnly && matchingPreview && !error;

  function applyEdit(change: (text: string) => ChangeSpec) {
    const editor = view.current;
    if (!canEdit || !editor || editor.state.doc.toString() !== preview?.source)
      return false;
    editor.dispatch({
      changes: change(preview.source),
      userEvent: "input.visual",
    });
    return true;
  }

  return (
    <>
      <header className={canvas.toolbar}>
        <button
          type="button"
          aria-label="Back to project"
          className={`${canvas.back} paper-btn paper-btn--white paper-btn--shadow`}
          onClick={() => {
            if (
              !(
                draft.unprotected.current || collaboration.unprotected.current
              ) ||
              window.confirm(
                "This canvas has edits that are still saving. Leave anyway?",
              )
            )
              router.push(
                `/workspace/${item.workspaceId}/project/${item.projectId}`,
              );
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Back to project</span>
        </button>
        <h1 className={canvas.title}>
          <Layers size={17} aria-hidden="true" /> <span>{item.name}</span>
        </h1>
        <div className={canvas.activity}>
          {!denied && collaboration.people.length > 0 && (
            <CanvasParticipants
              people={collaboration.people}
              selfId={collaboration.selfId}
            />
          )}
          {!isMobile && (
            <span className={canvas.status} role="status">
              {status}
            </span>
          )}
          <ThemeToggle
            aria-label="Toggle color theme"
            className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 shrink-0 items-center justify-center p-0 sm:h-8 sm:w-8"
          />
        </div>
      </header>
      <div className={styles.desk}>
        {denied ? (
          <p className={canvas.saveError} role="alert">
            Trace could not confirm your canvas access. Reload to check your
            permissions.
          </p>
        ) : (
          <>
            {room && status === "Draft unsaved" && (
              <div className={canvas.saveError} role="alert">
                The room could not save this draft.
                <button type="button" onClick={room.retrySave}>
                  Retry save
                </button>
              </div>
            )}
            {(status === "Could not save on device" ||
              status === "Sync paused") && (
              <div className={canvas.saveError} role="alert">
                {status === "Sync paused"
                  ? "The server could not accept this draft. Check the source or retry."
                  : "Your latest edits are still open in the editor. Retry before closing it."}
                <button type="button" onClick={() => actions.current?.retry()}>
                  Retry
                </button>
              </div>
            )}
            {status === "Access changed" && (
              <p className={canvas.saveError} role="alert">
                Trace could not confirm edit access. Your local draft is
                available to copy.
              </p>
            )}
            {pending.some((entry) => entry.id !== selected) && (
              <label className={styles.recovery}>
                Draft on this device
                <select
                  aria-label="Draft on this device"
                  value={selected}
                  disabled={
                    syncing ||
                    status === "Saving on device" ||
                    draft.unprotected.current
                  }
                  onChange={(event) =>
                    actions.current?.select(event.target.value)
                  }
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
              <div className={canvas.saveError}>
                <p role="alert">
                  The server draft changed. Your draft is still saved on this
                  device.
                </p>
                <details>
                  <summary>
                    Compare with server revision {conflict.revision}
                  </summary>
                  <pre className={styles.comparison}>{conflict.source}</pre>
                </details>
                <button
                  type="button"
                  disabled={syncing || draft.unprotected.current}
                  onClick={() => actions.current?.resolve(true)}
                >
                  Keep my draft
                </button>
                <button
                  type="button"
                  disabled={syncing || draft.unprotected.current}
                  onClick={() => actions.current?.resolve(false)}
                >
                  Use server draft
                </button>
              </div>
            )}
            <div className={styles.panels} data-fullscreen={fullscreen}>
              <section
                className={`${styles.panel} ${fullscreen ? "" : "canvas-pane"}`}
                hidden={fullscreen || isMobile}
                aria-label="Source pane"
              >
                <h2>Mermaid source</h2>
                <div
                  className={`${styles.editor} ${canvas.remoteCursors}`}
                  ref={mount}
                />
              </section>
              <ArchitectureDiagram
                preview={preview}
                source={source}
                paused={!canEdit}
                invalid={error?.source === source}
                readOnly={readOnly}
                locked={locked}
                viewOnlyMobile={isMobile}
                canLock={!accessReadOnly && !isMobile}
                onToggleLock={() => setLocked((prev) => !prev)}
                fullscreen={fullscreen}
                onToggleFullscreen={
                  isMobile ? undefined : () => setFullscreen((prev) => !prev)
                }
                error={error?.source === source ? error.message : undefined}
                applyEdit={applyEdit}
              />
            </div>
          </>
        )}
      </div>
    </>
  );
}
