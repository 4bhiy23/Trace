import { z } from "zod";

export const MAX_MARKDOWN_TAB_DEPTH = 2;
export const DEFAULT_MARKDOWN_TAB_ID = "main";
export const DEFAULT_MARKDOWN_TAB_TITLE = "Tab 1";
export const UNTITLED_MARKDOWN_TAB_TITLE = "Untitled tab";
export const MARKDOWN_TAB_ORDER_STEP = 1000;
const MIN_ORDER_GAP = 1e-4;

export const markdownTabIdSchema = z.string().trim().min(1).max(128);

export const markdownTabTitleSchema = z.string().trim().min(1).max(120);

export const markdownTabIconSchema = z.string().trim().min(1).max(32);

export const markdownTabMetaSchema = z.object({
  id: markdownTabIdSchema,
  title: markdownTabTitleSchema,
  parentId: markdownTabIdSchema.nullable(),
  order: z.number().finite(),
  icon: markdownTabIconSchema.nullable().optional(),
});
export type MarkdownTabMeta = z.infer<typeof markdownTabMetaSchema>;

export const markdownTabSchema = markdownTabMetaSchema.extend({
  source: z.string(),
});
export type MarkdownTab = z.infer<typeof markdownTabSchema>;

export type MarkdownTabNode = MarkdownTabMeta & {
  depth: number;
  children: MarkdownTabNode[];
};

export type TabDropPosition = "before" | "inside" | "after";

export function sanitizeTabTitle(
  value: string,
  fallback = UNTITLED_MARKDOWN_TAB_TITLE,
): string {
  const trimmed = value.trim().slice(0, 120);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function sanitizeTabIcon(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 32) return null;
  return trimmed;
}

export function resolveMarkdownTabs(draft: {
  source?: string;
  tabs?: readonly MarkdownTab[];
}): MarkdownTab[] {
  if (draft.tabs && draft.tabs.length > 0) {
    return draft.tabs.map((tab) => {
      const icon = sanitizeTabIcon(tab.icon);
      return {
        ...tab,
        title: sanitizeTabTitle(tab.title),
        ...(icon ? { icon } : {}),
      };
    });
  }
  return [
    {
      id: DEFAULT_MARKDOWN_TAB_ID,
      title: DEFAULT_MARKDOWN_TAB_TITLE,
      parentId: null,
      order: 0,
      source: draft.source ?? "",
    },
  ];
}

function compareTabs(a: MarkdownTabMeta, b: MarkdownTabMeta): number {
  if (a.order !== b.order) return a.order - b.order;
  return a.id.localeCompare(b.id);
}

/**
 * Resolves effective parent IDs, promoting orphans and cycle members to root
 * so concurrent CRDT reparenting can never hide a tab.
 */
function resolveSafeParents(
  tabs: readonly MarkdownTabMeta[],
): Map<string, string | null> {
  const byId = new Map(tabs.map((tab) => [tab.id, tab]));
  const safeParent = new Map<string, string | null>();

  for (const tab of tabs) {
    if (!tab.parentId || !byId.has(tab.parentId) || tab.parentId === tab.id) {
      safeParent.set(tab.id, null);
      continue;
    }

    // Walk upward to detect cycles.
    const visited = new Set<string>([tab.id]);
    let cursor: string | null = tab.parentId;
    let cyclic = false;
    while (cursor) {
      if (visited.has(cursor)) {
        cyclic = true;
        break;
      }
      visited.add(cursor);
      const parent = byId.get(cursor);
      cursor = parent?.parentId ?? null;
    }
    safeParent.set(tab.id, cyclic ? null : tab.parentId);
  }

  return safeParent;
}

export function buildMarkdownTabTree(
  tabs: readonly MarkdownTabMeta[],
): MarkdownTabNode[] {
  if (tabs.length === 0) return [];
  const safeParent = resolveSafeParents(tabs);
  const childrenByParent = new Map<string | null, MarkdownTabMeta[]>();

  for (const tab of tabs) {
    const parentId = safeParent.get(tab.id) ?? null;
    const list = childrenByParent.get(parentId) ?? [];
    list.push({ ...tab, parentId });
    childrenByParent.set(parentId, list);
  }

  for (const list of childrenByParent.values()) {
    list.sort(compareTabs);
  }

  const build = (parentId: string | null, depth: number): MarkdownTabNode[] => {
    const list = childrenByParent.get(parentId) ?? [];
    const clampedDepth = Math.min(depth, MAX_MARKDOWN_TAB_DEPTH);
    return list.map((tab) => ({
      ...tab,
      depth: clampedDepth,
      children: build(tab.id, depth + 1),
    }));
  };

  return build(null, 0);
}

export function flattenMarkdownTabTree(
  nodes: readonly MarkdownTabNode[],
): MarkdownTabNode[] {
  const result: MarkdownTabNode[] = [];
  const walk = (list: readonly MarkdownTabNode[]) => {
    for (const node of list) {
      result.push(node);
      walk(node.children);
    }
  };
  walk(nodes);
  return result;
}

export function getFirstRootTabId(
  tabs: readonly MarkdownTabMeta[],
): string | null {
  const tree = buildMarkdownTabTree(tabs);
  return tree[0]?.id ?? null;
}

export function getTabAncestors(
  tabs: readonly MarkdownTabMeta[],
  tabId: string,
): string[] {
  const safeParent = resolveSafeParents(tabs);
  const ancestors: string[] = [];
  let cursor = safeParent.get(tabId) ?? null;
  while (cursor) {
    ancestors.push(cursor);
    cursor = safeParent.get(cursor) ?? null;
  }
  return ancestors;
}

export function getTabDepth(
  tabs: readonly MarkdownTabMeta[],
  tabId: string,
): number {
  return getTabAncestors(tabs, tabId).length;
}

export function collectSubtreeIds(
  tabs: readonly MarkdownTabMeta[],
  tabId: string,
): string[] {
  const safeParent = resolveSafeParents(tabs);
  const byId = new Set(tabs.map((tab) => tab.id));
  if (!byId.has(tabId)) return [];

  const childrenByParent = new Map<string, string[]>();
  for (const [id, parentId] of safeParent) {
    if (parentId) {
      const list = childrenByParent.get(parentId) ?? [];
      list.push(id);
      childrenByParent.set(parentId, list);
    }
  }

  const ids: string[] = [];
  const stack = [tabId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    ids.push(current);
    for (const childId of childrenByParent.get(current) ?? []) {
      stack.push(childId);
    }
  }
  return ids;
}

export function getSubtreeHeight(
  tabs: readonly MarkdownTabMeta[],
  tabId: string,
): number {
  const safeParent = resolveSafeParents(tabs);
  const childrenByParent = new Map<string, string[]>();
  for (const [id, parentId] of safeParent) {
    if (parentId) {
      const list = childrenByParent.get(parentId) ?? [];
      list.push(id);
      childrenByParent.set(parentId, list);
    }
  }

  const height = (id: string): number => {
    const children = childrenByParent.get(id);
    if (!children || children.length === 0) return 0;
    let max = 0;
    for (const child of children) {
      max = Math.max(max, 1 + height(child));
    }
    return max;
  };
  return height(tabId);
}

export function canMoveTab(
  tabs: readonly MarkdownTabMeta[],
  draggedId: string,
  targetId: string,
  position: TabDropPosition,
): boolean {
  if (draggedId === targetId) return false;
  const byId = new Map(tabs.map((tab) => [tab.id, tab]));
  if (!byId.has(draggedId) || !byId.has(targetId)) return false;

  const subtree = new Set(collectSubtreeIds(tabs, draggedId));
  if (subtree.has(targetId)) return false;

  const safeParent = resolveSafeParents(tabs);
  const newParentId =
    position === "inside" ? targetId : (safeParent.get(targetId) ?? null);
  const newDepth = newParentId ? getTabDepth(tabs, newParentId) + 1 : 0;
  const draggedHeight = getSubtreeHeight(tabs, draggedId);
  return newDepth + draggedHeight <= MAX_MARKDOWN_TAB_DEPTH;
}

export function nextSiblingTabOrder(
  tabs: readonly MarkdownTabMeta[],
  parentId: string | null,
): number {
  const safeParent = resolveSafeParents(tabs);
  let maxOrder = -MARKDOWN_TAB_ORDER_STEP;
  let found = false;
  for (const tab of tabs) {
    if ((safeParent.get(tab.id) ?? null) === parentId) {
      if (!found || tab.order > maxOrder) maxOrder = tab.order;
      found = true;
    }
  }
  return found ? maxOrder + MARKDOWN_TAB_ORDER_STEP : 0;
}

export function computeTabMove(
  tabs: readonly MarkdownTabMeta[],
  draggedId: string,
  targetId: string,
  position: TabDropPosition,
): {
  parentId: string | null;
  updates: Array<{ id: string; order: number }>;
} | null {
  if (!canMoveTab(tabs, draggedId, targetId, position)) return null;

  const safeParent = resolveSafeParents(tabs);
  const newParentId =
    position === "inside" ? targetId : (safeParent.get(targetId) ?? null);

  const siblings = tabs
    .filter(
      (tab) =>
        tab.id !== draggedId &&
        (safeParent.get(tab.id) ?? null) === newParentId,
    )
    .sort(compareTabs);

  if (position === "inside") {
    const last = siblings.at(-1);
    const order = last ? last.order + MARKDOWN_TAB_ORDER_STEP : 0;
    return { parentId: newParentId, updates: [{ id: draggedId, order }] };
  }

  const targetIndex = siblings.findIndex((tab) => tab.id === targetId);
  if (targetIndex === -1) return null;

  const insertIndex = position === "before" ? targetIndex : targetIndex + 1;
  const prev = siblings[insertIndex - 1];
  const next = siblings[insertIndex];

  if (!prev && !next) {
    return { parentId: newParentId, updates: [{ id: draggedId, order: 0 }] };
  }
  if (!prev && next) {
    return {
      parentId: newParentId,
      updates: [{ id: draggedId, order: next.order - MARKDOWN_TAB_ORDER_STEP }],
    };
  }
  if (prev && !next) {
    return {
      parentId: newParentId,
      updates: [{ id: draggedId, order: prev.order + MARKDOWN_TAB_ORDER_STEP }],
    };
  }

  const gap = next!.order - prev!.order;
  if (gap > MIN_ORDER_GAP) {
    return {
      parentId: newParentId,
      updates: [{ id: draggedId, order: (prev!.order + next!.order) / 2 }],
    };
  }

  // Re-normalize sibling orders when midpoint precision is exhausted.
  const orderedIds = [
    ...siblings.slice(0, insertIndex).map((tab) => tab.id),
    draggedId,
    ...siblings.slice(insertIndex).map((tab) => tab.id),
  ];
  return {
    parentId: newParentId,
    updates: orderedIds.map((id, index) => ({
      id,
      order: index * MARKDOWN_TAB_ORDER_STEP,
    })),
  };
}
