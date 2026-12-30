"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
} from "lucide-react";
import {
  acceptCompletion,
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  type CompletionContext,
} from "@codemirror/autocomplete";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import {
  bracketMatching,
  defaultHighlightStyle,
  indentUnit,
  syntaxHighlighting,
  syntaxTree,
} from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { GFM } from "@lezer/markdown";
import { canvasCollaboration } from "@trace/shared";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import * as Y from "yjs";
import { markdownPreview } from "./markdown-preview";
import { useIsMobile } from "@/lib/use-is-mobile";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { OfflineCanvas, OfflineDraft } from "../offline-drafts";
import { CanvasParticipants } from "../CanvasParticipants";
import { useCanvasRoom } from "../use-canvas-room";
import canvasStyles from "../CanvasView.module.css";
import styles from "./MarkdownCanvas.module.css";

function markdownFenceCompletion(context: CompletionContext) {
  const line = context.state.doc.lineAt(context.pos);
  const node = syntaxTree(context.state).resolveInner(context.pos, -1);
  const block = node.name === "FencedCode" ? node : node.parent;
  const opening = block?.name === "FencedCode" && block.getChild("CodeMark");
  if (!opening || opening.from < line.from || opening.to > context.pos)
    return null;
  const info = /^[ \t]*(\w*)$/.exec(
    context.state.sliceDoc(opening.to, context.pos),
  );
  if (!info) return null;
  return {
    from: context.pos - info[1].length,
    options: [
      { label: "mermaid", type: "keyword", detail: "render a diagram" },
    ],
    validFor: /^\w*$/,
  };
}

const editAccess = (readOnly: boolean) => [
  EditorState.readOnly.of(readOnly),
  EditorView.editable.of(!readOnly),
  EditorView.contentAttributes.of(readOnly ? { tabindex: "0" } : {}),
  ...(readOnly
    ? []
    : [
        closeBrackets(),
        autocompletion({ override: [markdownFenceCompletion] }),
        keymap.of([
          { key: "Tab", run: acceptCompletion },
          indentWithTab,
          ...closeBracketsKeymap,
          ...yUndoManagerKeymap,
        ]),
      ]),
  placeholder(
    readOnly ? "This canvas is empty." : "Start writing in Markdown…",
  ),
];

export function MarkdownCanvas({
  canvas,
  local,
  backHref,
}: {
  canvas: OfflineCanvas;
  local?: OfflineDraft;
  backHref: string;
}) {
  const router = useRouter();
  const mount = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const editCompartment = useRef(new Compartment());
  const isMobile = useIsMobile();
  const [locked, setLocked] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const { room, status, people, selfId, unprotected } = useCanvasRoom(
    canvas,
    local,
    {
      recoverReadOnly: true,
    },
  );
  const accessReadOnly = room?.readOnly ?? true;
  const readOnly = accessReadOnly || locked || isMobile;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  useEffect(() => {
    if (!room || !mount.current) return;

    const text = room.document.getText(canvasCollaboration.text);
    const undoManager = new Y.UndoManager(text);
    const view = new EditorView({
      parent: mount.current,
      state: EditorState.create({
        doc: text.toString(),
        extensions: [
          EditorState.lineSeparator.of("\n"),
          markdown({
            base: markdownLanguage,
            extensions: [GFM],
            completeHTMLTags: false,
          }),
          syntaxHighlighting(defaultHighlightStyle),
          bracketMatching(),
          highlightSelectionMatches(),
          indentUnit.of("  "),
          keymap.of([...searchKeymap, ...defaultKeymap]),
          EditorView.lineWrapping,
          editCompartment.current.of(editAccess(readOnlyRef.current)),
          EditorView.contentAttributes.of({
            "aria-label": "Markdown document",
            "aria-multiline": "true",
          }),
          markdownPreview,
          yCollab(text, room.provider.awareness, { undoManager }),
        ],
      }),
    });
    viewRef.current = view;
    if (!readOnlyRef.current) view.focus();

    return () => {
      viewRef.current = null;
      view.destroy();
      undoManager.destroy();
    };
  }, [room]);

  // Dynamically toggle read-only preview mode (hides raw Markdown source & locks edits)
  const effectivePreviewOnly = readOnly || fullscreen;
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (effectivePreviewOnly) view.contentDOM.blur();
    view.dispatch({
      effects: editCompartment.current.reconfigure(
        editAccess(effectivePreviewOnly),
      ),
    });
  }, [effectivePreviewOnly]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen]);

  const label =
    status === "Draft saved"
      ? "Saved"
      : status === "Draft unsaved"
        ? "Save failed"
        : status === "Saving draft…"
          ? "Saving"
          : status;

  return (
    <>
      <header className={canvasStyles.toolbar} hidden={fullscreen}>
        <button
          type="button"
          aria-label="Back to project"
          className={`${canvasStyles.back} paper-btn paper-btn--white paper-btn--shadow`}
          onClick={() => {
            if (
              !unprotected.current ||
              window.confirm("This canvas has unsaved edits. Leave anyway?")
            ) {
              router.push(backHref);
            }
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Back to project</span>
        </button>
        <h1 className={canvasStyles.title}>
          <FileText size={17} aria-hidden="true" />
          <span>{canvas.name}</span>
        </h1>
        <div className={canvasStyles.activity}>
          {people.length > 0 && (
            <CanvasParticipants people={people} selfId={selfId} />
          )}
          {!isMobile && (
            <span className={canvasStyles.status} role="status">
              {label}
            </span>
          )}
          <ThemeToggle
            aria-label="Toggle color theme"
            className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 shrink-0 items-center justify-center p-0 sm:h-8 sm:w-8"
          />
        </div>
      </header>
      <div
        className={`${styles.desk}${fullscreen ? " grid-paper" : ""}`}
        data-fullscreen={fullscreen}
      >
        {status === "Draft unsaved" && (
          <div className={canvasStyles.saveError} role="alert">
            Your edits are still in the editor.
            <button type="button" onClick={() => room?.retrySave()}>
              Retry save
            </button>
          </div>
        )}
        {status === "Access denied" && (
          <p className={canvasStyles.saveError} role="alert">
            You no longer have access to this collaboration session. Reload to
            check your permissions.
          </p>
        )}

        <div className={`${styles.notebook} canvas-pane`}>
          {!isMobile && (
            <div className={styles.sheetBar}>
              <div className={styles.sheetBarTitle}>
                <span>{fullscreen ? canvas.name : "Markdown"}</span>
                {(locked || fullscreen) && (
                  <span className="paper-box paper-box--sm paper-box--tan px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                    {locked ? "Locked" : "Preview"}
                  </span>
                )}
              </div>

              <div className={styles.sheetBarActions}>
                {!accessReadOnly && (
                  <button
                    type="button"
                    aria-pressed={locked}
                    aria-label={
                      locked ? "Unlock canvas editing" : "Lock canvas editing"
                    }
                    title={
                      locked ? "Unlock editing" : "Lock document & diagrams"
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
                      ? "Exit rendered full screen"
                      : "Enter rendered full screen"
                  }
                  title={
                    fullscreen
                      ? "Exit full screen (Esc)"
                      : "Full screen rendered view"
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
                  <span>{fullscreen ? "Exit full screen" : "Full screen"}</span>
                </button>
              </div>
            </div>
          )}
          <div
            className={`${styles.sheet} ${canvasStyles.remoteCursors}`}
            ref={mount}
          />
        </div>
      </div>
    </>
  );
}
