"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  buildMarkdownTabTree,
  canMoveTab,
  collectSubtreeIds,
  getTabAncestors,
  MAX_MARKDOWN_TAB_DEPTH,
  type CanvasParticipant,
  type MarkdownTabMeta,
  type MarkdownTabNode,
  type TabDropPosition,
} from "@trace/shared";
import styles from "./MarkdownTabsSidebar.module.css";

type DropTarget = {
  tabId: string;
  position: TabDropPosition;
};

export function MarkdownTabsSidebar({
  tabs,
  activeTabId,
  open,
  readOnly,
  peersByTab,
  selfId,
  onClose,
  onSelectTab,
  onCreateTab,
  onRenameTab,
  onDeleteTab,
  onMoveTab,
}: {
  tabs: readonly MarkdownTabMeta[];
  activeTabId: string;
  open: boolean;
  readOnly: boolean;
  peersByTab?: ReadonlyMap<string, readonly CanvasParticipant[]>;
  selfId?: string;
  onClose?: () => void;
  onSelectTab: (tabId: string) => void;
  onCreateTab?: (parentId: string | null) => string | void;
  onRenameTab?: (tabId: string, title: string) => void;
  onDeleteTab?: (tabId: string) => void;
  onMoveTab?: (
    draggedId: string,
    targetId: string,
    position: TabDropPosition,
  ) => void;
}) {
  const tree = useMemo(() => buildMarkdownTabTree(tabs), [tabs]);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [menuTabId, setMenuTabId] = useState<string | null>(null);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Ensure ancestors of the active tab are expanded (e.g. URL deep link to nested tab).
  useEffect(() => {
    const ancestors = getTabAncestors(tabs, activeTabId);
    if (ancestors.length === 0) return;
    setCollapsed((previous) => {
      if (!ancestors.some((id) => previous.has(id))) return previous;
      const next = new Set(previous);
      for (const id of ancestors) next.delete(id);
      return next;
    });
  }, [activeTabId, tabs]);

  // Close action menu on outside click or Escape.
  useEffect(() => {
    if (!menuTabId) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setMenuTabId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuTabId(null);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuTabId]);

  if (!open) return null;

  function toggleCollapse(tabId: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(tabId)) next.delete(tabId);
      else next.add(tabId);
      return next;
    });
  }

  function startRename(tab: MarkdownTabMeta) {
    if (readOnly) return;
    setMenuTabId(null);
    setEditingTabId(tab.id);
    setEditingTitle(tab.title);
  }

  function commitRename(tabId: string) {
    const nextTitle = editingTitle.trim();
    setEditingTabId(null);
    if (nextTitle && onRenameTab) {
      onRenameTab(tabId, nextTitle);
    }
  }

  function handleCreate(parentId: string | null) {
    if (readOnly || !onCreateTab) return;
    setMenuTabId(null);
    if (parentId) {
      setCollapsed((previous) => {
        if (!previous.has(parentId)) return previous;
        const next = new Set(previous);
        next.delete(parentId);
        return next;
      });
    }
    const createdId = onCreateTab(parentId);
    if (createdId) {
      setEditingTabId(createdId);
      setEditingTitle("Untitled tab");
    }
  }

  function computeDropZone(
    event: React.DragEvent<HTMLDivElement>,
  ): TabDropPosition {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientY - rect.top) / Math.max(rect.height, 1);
    if (ratio < 0.25) return "before";
    if (ratio > 0.75) return "after";
    return "inside";
  }

  function renderNode(node: MarkdownTabNode) {
    const isActive = node.id === activeTabId;
    const isEditing = editingTabId === node.id;
    const isMenuOpen = menuTabId === node.id;
    const hasChildren = node.children.length > 0;
    const isExpanded = !collapsed.has(node.id);
    const drop = dropTarget?.tabId === node.id ? dropTarget.position : null;
    const remotePeers = (peersByTab?.get(node.id) ?? []).filter(
      (peer) => peer.id !== selfId,
    );

    return (
      <li key={node.id} className={styles.item}>
        <div
          className={styles.row}
          style={{ paddingLeft: `${0.35 + node.depth * 0.85}rem` }}
          data-active={isActive}
          data-dragging={draggedId === node.id}
          data-drop={drop ?? undefined}
          draggable={!readOnly && !isEditing}
          onDragStart={(event) => {
            if (readOnly || isEditing) return;
            setDraggedId(node.id);
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", node.id);
          }}
          onDragOver={(event) => {
            if (readOnly || !draggedId || draggedId === node.id) return;
            const zone = computeDropZone(event);
            if (!canMoveTab(tabs, draggedId, node.id, zone)) {
              setDropTarget((current) =>
                current?.tabId === node.id ? null : current,
              );
              return;
            }
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDropTarget((current) =>
              current?.tabId === node.id && current.position === zone
                ? current
                : { tabId: node.id, position: zone },
            );
          }}
          onDragLeave={(event) => {
            if (
              event.relatedTarget instanceof Node &&
              event.currentTarget.contains(event.relatedTarget)
            ) {
              return;
            }
            setDropTarget((current) =>
              current?.tabId === node.id ? null : current,
            );
          }}
          onDrop={(event) => {
            event.preventDefault();
            const sourceId =
              draggedId || event.dataTransfer.getData("text/plain");
            const zone = computeDropZone(event);
            setDraggedId(null);
            setDropTarget(null);
            if (
              readOnly ||
              !sourceId ||
              !onMoveTab ||
              !canMoveTab(tabs, sourceId, node.id, zone)
            ) {
              return;
            }
            if (zone === "inside") {
              setCollapsed((previous) => {
                if (!previous.has(node.id)) return previous;
                const next = new Set(previous);
                next.delete(node.id);
                return next;
              });
            }
            onMoveTab(sourceId, node.id, zone);
          }}
          onDragEnd={() => {
            setDraggedId(null);
            setDropTarget(null);
          }}
        >
          {hasChildren ? (
            <button
              type="button"
              className={styles.chevron}
              aria-label={
                isExpanded ? `Collapse ${node.title}` : `Expand ${node.title}`
              }
              aria-expanded={isExpanded}
              onClick={() => toggleCollapse(node.id)}
            >
              {isExpanded ? (
                <ChevronDown size={13} aria-hidden="true" />
              ) : (
                <ChevronRight size={13} aria-hidden="true" />
              )}
            </button>
          ) : (
            <span className={styles.chevronSpacer} aria-hidden="true" />
          )}

          {isEditing ? (
            <input
              type="text"
              className={styles.renameInput}
              value={editingTitle}
              maxLength={120}
              aria-label="Tab name"
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => setEditingTitle(event.target.value)}
              onBlur={() => commitRename(node.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitRename(node.id);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  setEditingTabId(null);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className={styles.tabButton}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectTab(node.id)}
              onDoubleClick={() => startRename(node)}
            >
              <FileText size={13} aria-hidden="true" />
              <span className={styles.tabTitle}>{node.title}</span>
            </button>
          )}

          {remotePeers.length > 0 && (
            <span
              className={styles.peers}
              aria-label="Collaborators on this tab"
            >
              {remotePeers.slice(0, 3).map((peer) => (
                <span
                  key={peer.id}
                  className={styles.peerDot}
                  style={{ backgroundColor: peer.color }}
                  title={peer.name}
                />
              ))}
            </span>
          )}

          {!readOnly && !isEditing && (
            <button
              type="button"
              className={styles.menuTrigger}
              aria-label={`Actions for ${node.title}`}
              aria-expanded={isMenuOpen}
              aria-haspopup="menu"
              onClick={(event) => {
                event.stopPropagation();
                setMenuTabId((current) =>
                  current === node.id ? null : node.id,
                );
              }}
            >
              <MoreHorizontal size={14} aria-hidden="true" />
            </button>
          )}

          {isMenuOpen && !readOnly && (
            <div ref={menuRef} className={styles.menu} role="menu">
              {node.depth < MAX_MARKDOWN_TAB_DEPTH && (
                <button
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  onClick={() => handleCreate(node.id)}
                >
                  <Plus size={13} aria-hidden="true" />
                  Add sub-tab
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => startRename(node)}
              >
                <Pencil size={13} aria-hidden="true" />
                Rename
              </button>
              <button
                type="button"
                role="menuitem"
                className={`${styles.menuItem} ${styles.menuDanger}`}
                disabled={
                  collectSubtreeIds(tabs, node.id).length >= tabs.length
                }
                onClick={() => {
                  setMenuTabId(null);
                  onDeleteTab?.(node.id);
                }}
              >
                <Trash2 size={13} aria-hidden="true" />
                Delete
              </button>
            </div>
          )}
        </div>

        {isExpanded && hasChildren && (
          <ul className={styles.subtree}>
            {node.children.map((child) => renderNode(child))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <>
      {onClose && (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Close document tabs"
          onClick={onClose}
        />
      )}
      <aside className={styles.sidebar} aria-label="Document tabs">
        <div className={styles.header}>
          <span className={styles.headerTitle}>Document tabs</span>
          <div className={styles.headerActions}>
            {!readOnly && (
              <button
                type="button"
                className={styles.iconBtn}
                aria-label="Add tab"
                title="Add tab"
                onClick={() => handleCreate(null)}
              >
                <Plus size={15} aria-hidden="true" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                className={`${styles.iconBtn} ${styles.mobileClose}`}
                aria-label="Close tabs sidebar"
                onClick={onClose}
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <ul className={styles.tree}>{tree.map((node) => renderNode(node))}</ul>
      </aside>
    </>
  );
}
