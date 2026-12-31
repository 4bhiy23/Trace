"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  FileText,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  PanelLeft,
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
import {
  canvasCollaboration,
  collectSubtreeIds,
  computeTabMove,
  DEFAULT_MARKDOWN_TAB_ID,
  DEFAULT_MARKDOWN_TAB_TITLE,
  getFirstRootTabId,
  nextSiblingTabOrder,
  sanitizeTabIcon,
  sanitizeTabTitle,
  UNTITLED_MARKDOWN_TAB_TITLE,
  type MarkdownTabMeta,
  type TabDropPosition,
} from "@trace/shared";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import * as Y from "yjs";
import { markdownPreview } from "./markdown-preview";
import { readTabUrlParam, writeTabUrlParam } from "./markdown-tab-url";
import { MarkdownTabsSidebar } from "./MarkdownTabsSidebar";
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
  placeholder(readOnly ? "This tab is empty." : "Start writing in Markdown…"),
];

function readTabsMetaFromDoc(document: Y.Doc): {
  tabs: MarkdownTabMeta[];
  usesLegacyText: boolean;
} {
  const tabsMap = document.getMap<Y.Map<unknown>>(canvasCollaboration.tabs);
  if (tabsMap.size === 0) {
    return {
      tabs: [
        {
          id: DEFAULT_MARKDOWN_TAB_ID,
          title: DEFAULT_MARKDOWN_TAB_TITLE,
          parentId: null,
          order: 0,
        },
      ],
      usesLegacyText: true,
    };
  }
  const tabs: MarkdownTabMeta[] = [];
  for (const [id, meta] of tabsMap.entries()) {
    if (!(meta instanceof Y.Map)) continue;
    const rawTitle = meta.get("title");
    const rawParentId = meta.get("parentId");
    const rawOrder = meta.get("order");
    const icon = sanitizeTabIcon(meta.get("icon"));
    tabs.push({
      id,
      title: sanitizeTabTitle(typeof rawTitle === "string" ? rawTitle : ""),
      parentId:
        typeof rawParentId === "string" && rawParentId.length > 0
          ? rawParentId
          : null,
      order:
        typeof rawOrder === "number" && Number.isFinite(rawOrder)
          ? rawOrder
          : 0,
      ...(icon ? { icon } : {}),
    });
  }
  return { tabs, usesLegacyText: false };
}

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
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 896 : true,
  );
  const [tabsState, setTabsState] = useState<{
    tabs: MarkdownTabMeta[];
    usesLegacyText: boolean;
  }>(() => ({
    tabs: [
      {
        id: DEFAULT_MARKDOWN_TAB_ID,
        title: DEFAULT_MARKDOWN_TAB_TITLE,
        parentId: null,
        order: 0,
      },
    ],
    usesLegacyText: true,
  }));
  const [activeTabId, setActiveTabId] = useState<string>(
    () => readTabUrlParam() ?? DEFAULT_MARKDOWN_TAB_ID,
  );
  const previousParentRef = useRef<string | null>(null);

  const { room, status, people, selfId, peersByTab, unprotected } =
    useCanvasRoom(canvas, local, {
      recoverReadOnly: true,
      trackActiveTab: true,
    });
  const accessReadOnly = room?.readOnly ?? true;
  const readOnly = accessReadOnly || locked || isMobile;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;

  // Observe Yjs tab metadata map.
  useEffect(() => {
    if (!room) return;
    const tabsMap = room.document.getMap<Y.Map<unknown>>(
      canvasCollaboration.tabs,
    );
    const syncTabs = () => {
      setTabsState(readTabsMetaFromDoc(room.document));
    };
    syncTabs();
    tabsMap.observeDeep(syncTabs);
    return () => {
      tabsMap.unobserveDeep(syncTabs);
    };
  }, [room]);

  // Keep activeTabId valid when tabs load or another user deletes the active tab.
  useEffect(() => {
    const { tabs } = tabsState;
    if (tabs.length === 0) return;
    const current = tabs.find((tab) => tab.id === activeTabId);
    if (current) {
      previousParentRef.current = current.parentId;
      return;
    }
    const parentFallback = previousParentRef.current
      ? tabs.find((tab) => tab.id === previousParentRef.current)?.id
      : null;
    const fallback =
      parentFallback ?? getFirstRootTabId(tabs) ?? tabs[0]?.id ?? "";
    if (fallback && fallback !== activeTabId) {
      setActiveTabId(fallback);
    }
  }, [tabsState, activeTabId]);

  // Sync URL query param (?tab=<id>) and collaborator awareness.
  useEffect(() => {
    if (!activeTabId) return;
    if (!tabsState.tabs.some((tab) => tab.id === activeTabId)) return;
    writeTabUrlParam(activeTabId);
    room?.publishActiveTab(activeTabId);
  }, [activeTabId, room, tabsState.tabs]);

  const effectiveTabExists = tabsState.tabs.some(
    (tab) => tab.id === activeTabId,
  );
  const boundTabId = effectiveTabExists
    ? activeTabId
    : (getFirstRootTabId(tabsState.tabs) ?? DEFAULT_MARKDOWN_TAB_ID);

  // Bind CodeMirror + yCollab to the active tab's Y.Text.
  useEffect(() => {
    if (!room || !mount.current) return;

    let text: Y.Text;
    if (tabsState.usesLegacyText) {
      text = room.document.getText(canvasCollaboration.text);
    } else {
      const contentsMap = room.document.getMap<Y.Text>(
        canvasCollaboration.tabContents,
      );
      const existing = contentsMap.get(boundTabId);
      if (existing instanceof Y.Text) {
        text = existing;
      } else {
        // Defensive fallback if metadata synced slightly ahead of tabContents.
        text = new Y.Text();
        if (!room.readOnly) {
          room.document.transact(() => {
            if (!contentsMap.has(boundTabId)) contentsMap.set(boundTabId, text);
          });
          text = contentsMap.get(boundTabId) ?? text;
        }
      }
    }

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
  }, [room, boundTabId, tabsState.usesLegacyText]);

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

  const ensureMaterializedTabs = useCallback(() => {
    if (!room || room.readOnly) return;
    const tabsMap = room.document.getMap<Y.Map<unknown>>(
      canvasCollaboration.tabs,
    );
    if (tabsMap.size > 0) return;
    const contentsMap = room.document.getMap<Y.Text>(
      canvasCollaboration.tabContents,
    );
    const legacy = room.document.getText(canvasCollaboration.text).toString();
    room.document.transact(() => {
      const meta = new Y.Map<unknown>();
      meta.set("title", DEFAULT_MARKDOWN_TAB_TITLE);
      meta.set("parentId", null);
      meta.set("order", 0);
      tabsMap.set(DEFAULT_MARKDOWN_TAB_ID, meta);
      const text = new Y.Text();
      if (legacy) text.insert(0, legacy);
      contentsMap.set(DEFAULT_MARKDOWN_TAB_ID, text);
    });
  }, [room]);

  const handleCreateTab = useCallback(
    (parentId: string | null) => {
      if (!room || readOnly) return;
      ensureMaterializedTabs();
      const currentTabs = readTabsMetaFromDoc(room.document).tabs;
      const newId = crypto.randomUUID();
      const order = nextSiblingTabOrder(currentTabs, parentId);
      const tabsMap = room.document.getMap<Y.Map<unknown>>(
        canvasCollaboration.tabs,
      );
      const contentsMap = room.document.getMap<Y.Text>(
        canvasCollaboration.tabContents,
      );
      room.document.transact(() => {
        const meta = new Y.Map<unknown>();
        meta.set("title", UNTITLED_MARKDOWN_TAB_TITLE);
        meta.set("parentId", parentId);
        meta.set("order", order);
        tabsMap.set(newId, meta);
        contentsMap.set(newId, new Y.Text());
      });
      setActiveTabId(newId);
      return newId;
    },
    [ensureMaterializedTabs, readOnly, room],
  );

  const handleRenameTab = useCallback(
    (tabId: string, title: string) => {
      if (!room || readOnly) return;
      ensureMaterializedTabs();
      const tabsMap = room.document.getMap<Y.Map<unknown>>(
        canvasCollaboration.tabs,
      );
      const meta = tabsMap.get(tabId);
      if (!(meta instanceof Y.Map)) return;
      const next = sanitizeTabTitle(title);
      if (meta.get("title") === next) return;
      room.document.transact(() => {
        meta.set("title", next);
      });
    },
    [ensureMaterializedTabs, readOnly, room],
  );

  const handleSetTabIcon = useCallback(
    (tabId: string, icon: string | null) => {
      if (!room || readOnly) return;
      ensureMaterializedTabs();
      const tabsMap = room.document.getMap<Y.Map<unknown>>(
        canvasCollaboration.tabs,
      );
      const meta = tabsMap.get(tabId);
      if (!(meta instanceof Y.Map)) return;
      const next = sanitizeTabIcon(icon);
      if ((meta.get("icon") ?? null) === next) return;
      room.document.transact(() => {
        if (next) meta.set("icon", next);
        else meta.delete("icon");
      });
    },
    [ensureMaterializedTabs, readOnly, room],
  );

  const handleDeleteTab = useCallback(
    (tabId: string) => {
      if (!room || readOnly) return;
      const { tabs } = readTabsMetaFromDoc(room.document);
      if (tabs.length <= 1) return;
      const subtreeIds = collectSubtreeIds(tabs, tabId);
      if (subtreeIds.length >= tabs.length) return;

      const contentsMap = room.document.getMap<Y.Text>(
        canvasCollaboration.tabContents,
      );
      const hasSubtabs = subtreeIds.length > 1;
      const hasContent = subtreeIds.some(
        (id) => (contentsMap.get(id)?.toString().trim().length ?? 0) > 0,
      );
      if (hasSubtabs || hasContent) {
        const targetTitle =
          tabs.find((tab) => tab.id === tabId)?.title ?? "this tab";
        const message = hasSubtabs
          ? `Delete "${targetTitle}" and its ${subtreeIds.length - 1} sub-tab(s)?`
          : `Delete "${targetTitle}" and its content?`;
        if (!window.confirm(message)) return;
      }

      const tabsMap = room.document.getMap<Y.Map<unknown>>(
        canvasCollaboration.tabs,
      );
      room.document.transact(() => {
        for (const id of subtreeIds) {
          tabsMap.delete(id);
          contentsMap.delete(id);
        }
      });
    },
    [readOnly, room],
  );

  const handleMoveTab = useCallback(
    (draggedId: string, targetId: string, position: TabDropPosition) => {
      if (!room || readOnly) return;
      ensureMaterializedTabs();
      const { tabs } = readTabsMetaFromDoc(room.document);
      const move = computeTabMove(tabs, draggedId, targetId, position);
      if (!move) return;

      const tabsMap = room.document.getMap<Y.Map<unknown>>(
        canvasCollaboration.tabs,
      );
      room.document.transact(() => {
        const draggedMeta = tabsMap.get(draggedId);
        if (draggedMeta instanceof Y.Map) {
          draggedMeta.set("parentId", move.parentId);
        }
        for (const update of move.updates) {
          const meta = tabsMap.get(update.id);
          if (meta instanceof Y.Map) {
            meta.set("order", update.order);
          }
        }
      });
    },
    [ensureMaterializedTabs, readOnly, room],
  );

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
          <div className={styles.sheetBar}>
            <div className={styles.sheetBarTitle}>
              <button
                type="button"
                aria-pressed={sidebarOpen}
                aria-label={
                  sidebarOpen ? "Hide document tabs" : "Show document tabs"
                }
                title={
                  sidebarOpen ? "Hide document tabs" : "Show document tabs"
                }
                onClick={() => setSidebarOpen((prev) => !prev)}
                className={styles.tabsToggle}
              >
                <PanelLeft size={17} aria-hidden="true" />
              </button>
              {!isMobile && (
                <span>{fullscreen ? canvas.name : "Markdown"}</span>
              )}
              {(locked || fullscreen) && (
                <span className="paper-box paper-box--sm paper-box--tan px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                  {locked ? "Locked" : "Preview"}
                </span>
              )}
            </div>

            {!isMobile && (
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
            )}
          </div>
          <div className={styles.sheetStage}>
            <MarkdownTabsSidebar
              tabs={tabsState.tabs}
              activeTabId={boundTabId}
              open={sidebarOpen}
              fullscreen={fullscreen}
              readOnly={readOnly}
              peersByTab={peersByTab}
              selfId={selfId}
              onClose={() => setSidebarOpen(false)}
              onSelectTab={setActiveTabId}
              onCreateTab={handleCreateTab}
              onRenameTab={handleRenameTab}
              onSetTabIcon={handleSetTabIcon}
              onDeleteTab={handleDeleteTab}
              onMoveTab={handleMoveTab}
            />
            <div
              className={`${styles.sheet} ${canvasStyles.remoteCursors}`}
              ref={mount}
            />
          </div>
        </div>
      </div>
    </>
  );
}
