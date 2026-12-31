import assert from "node:assert/strict";
import test from "node:test";
import {
  buildMarkdownTabTree,
  canMoveTab,
  canvasCollaboration,
  collectSubtreeIds,
  computeTabMove,
  DEFAULT_MARKDOWN_TAB_ID,
  getTabAncestors,
  nextSiblingTabOrder,
  resolveMarkdownTabs,
  type MarkdownTabMeta,
} from "@trace/shared";
import * as Y from "yjs";
import {
  readMarkdownTabsFromDoc,
  seedMarkdownTabsInDoc,
} from "./canvas-collaboration";

test("resolveMarkdownTabs falls back to legacy source as default tab", () => {
  const tabs = resolveMarkdownTabs({ source: "# Hello" });
  assert.equal(tabs.length, 1);
  assert.equal(tabs[0]?.id, DEFAULT_MARKDOWN_TAB_ID);
  assert.equal(tabs[0]?.parentId, null);
  assert.equal(tabs[0]?.source, "# Hello");
});

test("buildMarkdownTabTree sorts siblings and promotes orphans and cycles to root", () => {
  const tabs: MarkdownTabMeta[] = [
    { id: "b", title: "B", parentId: null, order: 2000 },
    { id: "a", title: "A", parentId: null, order: 1000 },
    { id: "orphan", title: "Orphan", parentId: "missing", order: 3000 },
    { id: "c1", title: "Cycle 1", parentId: "c2", order: 4000 },
    { id: "c2", title: "Cycle 2", parentId: "c1", order: 5000 },
    { id: "child", title: "Child", parentId: "a", order: 0 },
  ];
  const tree = buildMarkdownTabTree(tabs);
  assert.deepEqual(
    tree.map((node) => node.id),
    ["a", "b", "orphan", "c1", "c2"],
  );
  assert.deepEqual(
    tree[0]?.children.map((node) => ({ id: node.id, depth: node.depth })),
    [{ id: "child", depth: 1 }],
  );
});

test("canMoveTab enforces max depth 3 and prevents moving into descendants", () => {
  const tabs: MarkdownTabMeta[] = [
    { id: "r1", title: "R1", parentId: null, order: 0 },
    { id: "c1", title: "C1", parentId: "r1", order: 0 },
    { id: "g1", title: "G1", parentId: "c1", order: 0 },
    { id: "r2", title: "R2", parentId: null, order: 1000 },
    { id: "c2", title: "C2", parentId: "r2", order: 0 },
  ];
  assert.equal(canMoveTab(tabs, "r1", "c1", "inside"), false);
  assert.equal(canMoveTab(tabs, "c2", "g1", "inside"), false);
  assert.equal(canMoveTab(tabs, "r2", "c1", "inside"), false);
  assert.equal(canMoveTab(tabs, "c2", "c1", "inside"), true);
  assert.equal(canMoveTab(tabs, "r2", "r1", "before"), true);
});

test("computeTabMove calculates midpoint and re-normalizes tight gaps", () => {
  const tabs: MarkdownTabMeta[] = [
    { id: "a", title: "A", parentId: null, order: 0 },
    { id: "b", title: "B", parentId: null, order: 1000 },
    { id: "c", title: "C", parentId: null, order: 2000 },
  ];
  assert.deepEqual(computeTabMove(tabs, "c", "b", "before"), {
    parentId: null,
    updates: [{ id: "c", order: 500 }],
  });

  const tight: MarkdownTabMeta[] = [
    { id: "a", title: "A", parentId: null, order: 1 },
    { id: "b", title: "B", parentId: null, order: 1.00001 },
    { id: "c", title: "C", parentId: null, order: 2 },
  ];
  assert.deepEqual(computeTabMove(tight, "c", "b", "before"), {
    parentId: null,
    updates: [
      { id: "a", order: 0 },
      { id: "c", order: 1000 },
      { id: "b", order: 2000 },
    ],
  });
});

test("collectSubtreeIds, getTabAncestors, and nextSiblingTabOrder", () => {
  const tabs: MarkdownTabMeta[] = [
    { id: "r1", title: "R1", parentId: null, order: 0 },
    { id: "c1", title: "C1", parentId: "r1", order: 1000 },
    { id: "g1", title: "G1", parentId: "c1", order: 0 },
  ];
  assert.deepEqual(
    new Set(collectSubtreeIds(tabs, "r1")),
    new Set(["r1", "c1", "g1"]),
  );
  assert.deepEqual(getTabAncestors(tabs, "g1"), ["c1", "r1"]);
  assert.equal(nextSiblingTabOrder(tabs, "r1"), 2000);
});

test("seedMarkdownTabsInDoc migrates legacy Y.Text and reads back primarySource", () => {
  const doc = new Y.Doc();
  doc.getText(canvasCollaboration.text).insert(0, "# Legacy Doc");

  const seeded = seedMarkdownTabsInDoc(doc, { source: "# Older DB" });
  assert.equal(seeded, true);
  assert.equal(seedMarkdownTabsInDoc(doc, { source: "# Ignored" }), false);

  const state = readMarkdownTabsFromDoc(doc);
  assert.equal(state.tabs.length, 1);
  assert.equal(state.tabs[0]?.id, DEFAULT_MARKDOWN_TAB_ID);
  assert.equal(state.tabs[0]?.source, "# Legacy Doc");
  assert.equal(state.primarySource, "# Legacy Doc");
});

test("seedMarkdownTabsInDoc preserves multi-tab hierarchy and mirrors first root tab", () => {
  const doc = new Y.Doc();
  seedMarkdownTabsInDoc(doc, {
    tabs: [
      {
        id: "second",
        title: "Second",
        parentId: null,
        order: 1000,
        source: "Body 2",
      },
      {
        id: "first",
        title: "First",
        parentId: null,
        order: 0,
        icon: "🚀",
        source: "Body 1",
      },
      {
        id: "child",
        title: "Child",
        parentId: "first",
        order: 0,
        icon: "icon:code",
        source: "Child body",
      },
    ],
  });

  const state = readMarkdownTabsFromDoc(doc);
  assert.equal(state.tabs.length, 3);
  assert.equal(state.primarySource, "Body 1");
  assert.equal(state.tabs.find((tab) => tab.id === "first")?.icon, "🚀");
  assert.equal(state.tabs.find((tab) => tab.id === "child")?.icon, "icon:code");
});
