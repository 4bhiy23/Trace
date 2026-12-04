"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { defaultKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { GFM } from "@lezer/markdown";
import { canvasCollaboration } from "@trace/shared";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import * as Y from "yjs";
import { RoughBox } from "@/modules/workspace/RoughBox";
import { markdownPreview } from "./markdown-preview";
import type { OfflineCanvas, OfflineDraft } from "../offline-drafts";
import { CanvasParticipants } from "../CanvasParticipants";
import { useCanvasRoom } from "../use-canvas-room";
import canvasStyles from "../CanvasView.module.css";
import styles from "./MarkdownCanvas.module.css";

const editAccess = (readOnly: boolean) => [
  EditorState.readOnly.of(readOnly),
  EditorView.editable.of(!readOnly),
  EditorView.contentAttributes.of(readOnly ? { tabindex: "0" } : {}),
  keymap.of(readOnly ? [] : yUndoManagerKeymap),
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
  const { room, status, people, selfId, unprotected } = useCanvasRoom(
    canvas,
    local,
    {
      recoverReadOnly: true,
    },
  );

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
          markdown({ base: markdownLanguage, extensions: [GFM] }),
          keymap.of(defaultKeymap),
          EditorView.lineWrapping,
          editAccess(room.readOnly),
          EditorView.contentAttributes.of({
            "aria-label": "Markdown document",
            "aria-multiline": "true",
          }),
          markdownPreview,
          yCollab(text, room.provider.awareness, { undoManager }),
        ],
      }),
    });
    if (!room.readOnly) view.focus();

    return () => {
      view.destroy();
      undoManager.destroy();
    };
  }, [room]);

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
      <header className={canvasStyles.toolbar}>
        <button
          type="button"
          className={canvasStyles.back}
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
          Back to project
        </button>
        <h1 className={canvasStyles.title}>
          <FileText size={17} aria-hidden="true" />
          <span>{canvas.name}</span>
        </h1>
        <div className={canvasStyles.activity}>
          {people.length > 0 && (
            <CanvasParticipants people={people} selfId={selfId} />
          )}
          <span className={canvasStyles.status} role="status">
            {label}
          </span>
        </div>
      </header>
      <div className={styles.desk}>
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
        <RoughBox
          className={styles.notebook}
          fill="var(--canvas-paper)"
          step={20}
        >
          <div
            className={`${styles.sheet} ${canvasStyles.remoteCursors}`}
            ref={mount}
          />
        </RoughBox>
      </div>
    </>
  );
}
