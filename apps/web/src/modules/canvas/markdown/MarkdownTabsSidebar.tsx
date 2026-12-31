"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bookmark,
  Boxes,
  Bug,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Database,
  FileCode,
  FileText,
  Flag,
  Flame,
  Folder,
  GitBranch,
  GitPullRequest,
  Globe,
  Heart,
  Image,
  Inbox,
  Info,
  KeyRound,
  Layers,
  LayoutGrid,
  Lightbulb,
  Link,
  Lock,
  Mail,
  Map as MapIcon,
  MessageSquare,
  MoreHorizontal,
  Network,
  Palette,
  Pencil,
  PieChart,
  Pin,
  Plus,
  Rocket,
  Search,
  Server,
  Settings,
  Shield,
  Sliders,
  Smile,
  Sparkles,
  Star,
  Tag,
  Terminal,
  Trash2,
  TrendingUp,
  User,
  Users,
  Video,
  Webhook,
  Workflow,
  Wrench,
  X,
  Zap,
  type LucideIcon,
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

type OpenMenuState = {
  tabId: string;
  top: number;
  left: number;
  mode: "actions" | "picker";
  pickerTab: "emoji" | "icon";
};

const TAB_EMOJIS = [
  "📄",
  "📝",
  "📘",
  "📗",
  "📙",
  "📕",
  "📚",
  "📓",
  "🗒️",
  "📋",
  "📌",
  "📍",
  "📎",
  "🔖",
  "🏷️",
  "🗂️",
  "📁",
  "📂",
  "🗄️",
  "📦",
  "🚀",
  "⚡",
  "🔥",
  "✨",
  "💡",
  "🧠",
  "🎯",
  "🏆",
  "🎉",
  "🧭",
  "🗺️",
  "🌐",
  "🔗",
  "🔒",
  "🔑",
  "🛡️",
  "🔧",
  "🛠️",
  "⚙️",
  "🔩",
  "🧩",
  "🧪",
  "🔬",
  "🧬",
  "💻",
  "🖥️",
  "⌨️",
  "📡",
  "☁️",
  "📊",
  "📈",
  "📉",
  "🔍",
  "🔎",
  "✅",
  "☑️",
  "⚠️",
  "🚨",
  "🐞",
  "❌",
  "❓",
  "❗",
  "💬",
  "💭",
  "📣",
  "📧",
  "📅",
  "⏱️",
  "🎨",
  "🎬",
  "⭐",
  "❤️",
] as const;

const TAB_ICONS: ReadonlyArray<{
  key: string;
  label: string;
  Icon: LucideIcon;
}> = [
  { key: "icon:file", label: "Document", Icon: FileText },
  { key: "icon:file-code", label: "Code file", Icon: FileCode },
  { key: "icon:book", label: "Book", Icon: BookOpen },
  { key: "icon:bookmark", label: "Bookmark", Icon: Bookmark },
  { key: "icon:clipboard", label: "Checklist", Icon: ClipboardList },
  { key: "icon:folder", label: "Folder", Icon: Folder },
  { key: "icon:archive", label: "Archive", Icon: Archive },
  { key: "icon:inbox", label: "Inbox", Icon: Inbox },
  { key: "icon:code", label: "Code", Icon: Code2 },
  { key: "icon:terminal", label: "Terminal", Icon: Terminal },
  { key: "icon:database", label: "Database", Icon: Database },
  { key: "icon:server", label: "Server", Icon: Server },
  { key: "icon:cpu", label: "CPU", Icon: Cpu },
  { key: "icon:cloud", label: "Cloud", Icon: Cloud },
  { key: "icon:layers", label: "Layers", Icon: Layers },
  { key: "icon:grid", label: "Grid", Icon: LayoutGrid },
  { key: "icon:boxes", label: "Modules", Icon: Boxes },
  { key: "icon:git-branch", label: "Git branch", Icon: GitBranch },
  { key: "icon:git-pr", label: "Pull request", Icon: GitPullRequest },
  { key: "icon:workflow", label: "Workflow", Icon: Workflow },
  { key: "icon:network", label: "Network", Icon: Network },
  { key: "icon:webhook", label: "Webhook", Icon: Webhook },
  { key: "icon:globe", label: "Globe", Icon: Globe },
  { key: "icon:link", label: "Link", Icon: Link },
  { key: "icon:lock", label: "Lock", Icon: Lock },
  { key: "icon:key", label: "Key", Icon: KeyRound },
  { key: "icon:shield", label: "Shield", Icon: Shield },
  { key: "icon:bug", label: "Bug", Icon: Bug },
  { key: "icon:wrench", label: "Wrench", Icon: Wrench },
  { key: "icon:settings", label: "Settings", Icon: Settings },
  { key: "icon:sliders", label: "Controls", Icon: Sliders },
  { key: "icon:zap", label: "Lightning", Icon: Zap },
  { key: "icon:flame", label: "Flame", Icon: Flame },
  { key: "icon:rocket", label: "Rocket", Icon: Rocket },
  { key: "icon:sparkles", label: "Sparkles", Icon: Sparkles },
  { key: "icon:star", label: "Star", Icon: Star },
  { key: "icon:heart", label: "Heart", Icon: Heart },
  { key: "icon:flag", label: "Flag", Icon: Flag },
  { key: "icon:pin", label: "Pin", Icon: Pin },
  { key: "icon:tag", label: "Tag", Icon: Tag },
  { key: "icon:check", label: "Check", Icon: CheckCircle2 },
  { key: "icon:warning", label: "Warning", Icon: AlertTriangle },
  { key: "icon:info", label: "Info", Icon: Info },
  { key: "icon:lightbulb", label: "Idea", Icon: Lightbulb },
  { key: "icon:compass", label: "Compass", Icon: Compass },
  { key: "icon:map", label: "Map", Icon: MapIcon },
  { key: "icon:search", label: "Search", Icon: Search },
  { key: "icon:bar-chart", label: "Bar chart", Icon: BarChart3 },
  { key: "icon:pie-chart", label: "Pie chart", Icon: PieChart },
  { key: "icon:trending", label: "Metrics", Icon: TrendingUp },
  { key: "icon:users", label: "Team", Icon: Users },
  { key: "icon:user", label: "User", Icon: User },
  { key: "icon:chat", label: "Discussion", Icon: MessageSquare },
  { key: "icon:mail", label: "Mail", Icon: Mail },
  { key: "icon:calendar", label: "Calendar", Icon: Calendar },
  { key: "icon:clock", label: "Clock", Icon: Clock },
  { key: "icon:palette", label: "Design", Icon: Palette },
  { key: "icon:image", label: "Image", Icon: Image },
  { key: "icon:video", label: "Video", Icon: Video },
];

const TAB_ICON_MAP = new Map<string, LucideIcon>(
  TAB_ICONS.map(({ key, Icon }) => [key, Icon]),
);

export function TabGlyph({ icon }: { icon?: string | null }) {
  if (icon) {
    const Preset = TAB_ICON_MAP.get(icon);
    if (Preset) {
      return (
        <span className={styles.tabIcon} aria-hidden="true">
          <Preset size={13} />
        </span>
      );
    }
    return (
      <span
        className={`${styles.tabIcon} ${styles.emojiIcon}`}
        aria-hidden="true"
      >
        {icon}
      </span>
    );
  }
  return (
    <span className={styles.tabIcon} aria-hidden="true">
      <FileText size={13} />
    </span>
  );
}

export function MarkdownTabsSidebar({
  tabs,
  activeTabId,
  open,
  fullscreen = false,
  readOnly,
  peersByTab,
  selfId,
  onClose,
  onSelectTab,
  onCreateTab,
  onRenameTab,
  onSetTabIcon,
  onDeleteTab,
  onMoveTab,
}: {
  tabs: readonly MarkdownTabMeta[];
  activeTabId: string;
  open: boolean;
  fullscreen?: boolean;
  readOnly: boolean;
  peersByTab?: ReadonlyMap<string, readonly CanvasParticipant[]>;
  selfId?: string;
  onClose?: () => void;
  onSelectTab: (tabId: string) => void;
  onCreateTab?: (parentId: string | null) => string | void;
  onRenameTab?: (tabId: string, title: string) => void;
  onSetTabIcon?: (tabId: string, icon: string | null) => void;
  onDeleteTab?: (tabId: string) => void;
  onMoveTab?: (
    draggedId: string,
    targetId: string,
    position: TabDropPosition,
  ) => void;
}) {
  const tree = useMemo(() => buildMarkdownTabTree(tabs), [tabs]);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [openMenu, setOpenMenu] = useState<OpenMenuState | null>(null);
  const [customEmoji, setCustomEmoji] = useState("");
  const [iconFilter, setIconFilter] = useState("");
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

  // Close action menu on outside click, Escape, or viewport resize.
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    const onResize = () => setOpenMenu(null);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [openMenu]);

  // Close floating action menu when sidebar closes.
  useEffect(() => {
    if (!open) setOpenMenu(null);
  }, [open]);

  // Close mobile drawer on Escape when no action menu is open.
  useEffect(() => {
    if (!open || !onClose || openMenu) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && window.innerWidth <= 896) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, openMenu]);

  const activeMenuTab = openMenu
    ? tabs.find((tab) => tab.id === openMenu.tabId)
    : undefined;
  const activeMenuDepth = activeMenuTab
    ? getTabAncestors(tabs, activeMenuTab.id).length
    : 0;

  function toggleCollapse(tabId: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(tabId)) next.delete(tabId);
      else next.add(tabId);
      return next;
    });
  }

  function openMenuForTrigger(tabId: string, button: HTMLButtonElement) {
    setOpenMenu((current) => {
      if (current?.tabId === tabId) return null;
      const rect = button.getBoundingClientRect();
      const menuWidth = 236;
      const menuHeight = 250;
      const left = Math.max(
        8,
        Math.min(rect.left, window.innerWidth - menuWidth - 8),
      );
      const top =
        rect.bottom + 4 + menuHeight > window.innerHeight
          ? Math.max(8, rect.top - 150)
          : rect.bottom + 4;
      return { tabId, top, left, mode: "actions", pickerTab: "emoji" };
    });
    setCustomEmoji("");
    setIconFilter("");
  }

  function startRename(tab: MarkdownTabMeta) {
    if (readOnly) return;
    setOpenMenu(null);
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
    setOpenMenu(null);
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

  function applyIcon(tabId: string, icon: string | null) {
    onSetTabIcon?.(tabId, icon);
    setOpenMenu(null);
    setCustomEmoji("");
    setIconFilter("");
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
    const isMenuOpen = openMenu?.tabId === node.id;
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
              onClick={() => {
                onSelectTab(node.id);
                if (
                  onClose &&
                  typeof window !== "undefined" &&
                  window.innerWidth <= 896
                ) {
                  onClose();
                }
              }}
              onDoubleClick={() => startRename(node)}
            >
              <TabGlyph icon={node.icon} />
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
                openMenuForTrigger(node.id, event.currentTarget);
              }}
            >
              <MoreHorizontal size={14} aria-hidden="true" />
            </button>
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
          data-open={open}
          tabIndex={open ? 0 : -1}
          aria-hidden={!open}
          aria-label="Close document tabs"
          onClick={onClose}
        />
      )}
      <aside
        className={`${styles.sidebar} canvas-pane`}
        data-open={open}
        data-fullscreen={fullscreen}
        aria-hidden={!open}
        aria-label="Document tabs"
      >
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

      {openMenu && activeMenuTab && !readOnly && (
        <div
          ref={menuRef}
          className={`${styles.menu} canvas-pane ${openMenu.mode === "picker" ? styles.picker : ""}`}
          style={{ top: openMenu.top, left: openMenu.left }}
          role={openMenu.mode === "actions" ? "menu" : "dialog"}
          aria-label={
            openMenu.mode === "actions"
              ? `Actions for ${activeMenuTab.title}`
              : `Choose emoji or icon for ${activeMenuTab.title}`
          }
        >
          {openMenu.mode === "actions" ? (
            <>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() => startRename(activeMenuTab)}
              >
                <Pencil size={13} aria-hidden="true" />
                Rename
              </button>
              <button
                type="button"
                role="menuitem"
                className={styles.menuItem}
                onClick={() =>
                  setOpenMenu((current) =>
                    current ? { ...current, mode: "picker" } : null,
                  )
                }
              >
                <Smile size={13} aria-hidden="true" />
                Set emoji or icon
              </button>
              {activeMenuDepth < MAX_MARKDOWN_TAB_DEPTH && (
                <button
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  onClick={() => handleCreate(activeMenuTab.id)}
                >
                  <Plus size={13} aria-hidden="true" />
                  Add sub-tab
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className={`${styles.menuItem} ${styles.menuDanger}`}
                disabled={
                  collectSubtreeIds(tabs, activeMenuTab.id).length >=
                  tabs.length
                }
                onClick={() => {
                  setOpenMenu(null);
                  onDeleteTab?.(activeMenuTab.id);
                }}
              >
                <Trash2 size={13} aria-hidden="true" />
                Delete
              </button>
            </>
          ) : (
            <>
              <div className={styles.pickerHeader}>
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label="Back to actions"
                  onClick={() =>
                    setOpenMenu((current) =>
                      current ? { ...current, mode: "actions" } : null,
                    )
                  }
                >
                  <ArrowLeft size={13} aria-hidden="true" />
                </button>
                <div className={styles.pickerTabs}>
                  <button
                    type="button"
                    className={styles.pickerTab}
                    aria-pressed={openMenu.pickerTab === "emoji"}
                    onClick={() =>
                      setOpenMenu((current) =>
                        current ? { ...current, pickerTab: "emoji" } : null,
                      )
                    }
                  >
                    Emoji
                  </button>
                  <button
                    type="button"
                    className={styles.pickerTab}
                    aria-pressed={openMenu.pickerTab === "icon"}
                    onClick={() =>
                      setOpenMenu((current) =>
                        current ? { ...current, pickerTab: "icon" } : null,
                      )
                    }
                  >
                    Icon
                  </button>
                </div>
              </div>

              {openMenu.pickerTab === "emoji" ? (
                <>
                  <div className={styles.pickerGrid}>
                    {TAB_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className={styles.pickerCell}
                        data-selected={activeMenuTab.icon === emoji}
                        aria-label={`Set emoji ${emoji}`}
                        onClick={() => applyIcon(activeMenuTab.id, emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <form
                    className={styles.pickerCustom}
                    onSubmit={(event) => {
                      event.preventDefault();
                      const value = customEmoji.trim();
                      if (value) applyIcon(activeMenuTab.id, value);
                    }}
                  >
                    <input
                      type="text"
                      className={styles.pickerInput}
                      value={customEmoji}
                      maxLength={16}
                      placeholder="Any emoji…"
                      aria-label="Custom emoji"
                      onChange={(event) => setCustomEmoji(event.target.value)}
                    />
                    <button type="submit" className={styles.pickerApply}>
                      Set
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <input
                    type="text"
                    className={styles.pickerInput}
                    value={iconFilter}
                    placeholder="Filter icons…"
                    aria-label="Filter icons"
                    onChange={(event) => setIconFilter(event.target.value)}
                  />
                  <div className={styles.pickerGrid}>
                    {TAB_ICONS.filter(({ label, key }) => {
                      const q = iconFilter.trim().toLowerCase();
                      return (
                        !q ||
                        label.toLowerCase().includes(q) ||
                        key.toLowerCase().includes(q)
                      );
                    }).map(({ key, label, Icon }) => (
                      <button
                        key={key}
                        type="button"
                        className={styles.pickerCell}
                        data-selected={activeMenuTab.icon === key}
                        aria-label={`Set icon ${label}`}
                        title={label}
                        onClick={() => applyIcon(activeMenuTab.id, key)}
                      >
                        <Icon size={14} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activeMenuTab.icon && (
                <button
                  type="button"
                  className={styles.pickerReset}
                  onClick={() => applyIcon(activeMenuTab.id, null)}
                >
                  Reset to default icon
                </button>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
