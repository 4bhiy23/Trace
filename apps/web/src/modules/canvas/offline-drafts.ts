import { openDB, type DBSchema } from "idb";
import type { CanvasDetail } from "@trace/shared";
import { mergeUpdates, snapshotContainsUpdate, type Snapshot } from "yjs";

export type OfflineCanvas = Pick<
  CanvasDetail,
  "id" | "projectId" | "workspaceId" | "name"
>;
export type OfflineSession = { id: string; userId: string; expiresAt: number };

export type TextCanvasType = "architecture" | "flow" | "uml";
export type TextSnapshot = { source: string; revision: number };
export type TextDraft = TextSnapshot & { id: string };
export type OfflineTextDraft = {
  server: TextSnapshot;
  pending: TextDraft[];
};
export type OfflineArchitecture = OfflineTextDraft;

export function textSnapshot(canvas: CanvasDetail): TextSnapshot {
  const source = canvas.draft.source ?? "";
  return {
    source:
      canvas.type === "flow" || canvas.type === "uml"
        ? source.replace(/\r\n?/g, "\n")
        : source,
    revision: canvas.revision,
  };
}

export type OfflineDraft = {
  canvas: OfflineCanvas & Partial<Pick<CanvasDetail, "type" | "subtype">>;
  state?: Uint8Array;
  architecture?: OfflineArchitecture;
  flow?: OfflineTextDraft;
  uml?: OfflineTextDraft;
  pending?: boolean;
};

interface DraftDatabase extends DBSchema {
  sessions: {
    key: string;
    value: OfflineSession;
    indexes: { account: string };
  };
  drafts: { key: [string, string]; value: OfflineDraft };
}

function openOfflineDatabase() {
  return openDB<DraftDatabase>("trace-offline-drafts", 1, {
    upgrade(database) {
      database.createObjectStore("sessions").createIndex("account", "userId");
      database.createObjectStore("drafts");
    },
  });
}

async function withDatabase<T>(
  operation: (
    db: Awaited<ReturnType<typeof openOfflineDatabase>>,
  ) => Promise<T>,
) {
  const database = await openOfflineDatabase();
  try {
    return await operation(database);
  } finally {
    database.close();
  }
}

export function getOfflineSession(key: string) {
  return withDatabase(async (db) => {
    const session = await db.get("sessions", key);
    return session && session.expiresAt > Date.now() ? session : undefined;
  });
}

export function readOfflineDraft(
  key: string,
  accountId: string,
  canvasId: string,
) {
  return withDatabase(async (db) => {
    const tx = db.transaction(["sessions", "drafts"], "readonly");
    const session = await tx.objectStore("sessions").get(key);
    if (session?.userId !== accountId || session.expiresAt <= Date.now())
      return;
    return tx.objectStore("drafts").get([accountId, canvasId]);
  });
}

export function rememberOfflineDraft(
  key: string,
  session: OfflineSession,
  canvas: CanvasDetail,
) {
  const { id, name, projectId, workspaceId, type, subtype, revision } = canvas;
  return withDatabase(async (db) => {
    const tx = db.transaction(["sessions", "drafts"], "readwrite");
    const drafts = tx.objectStore("drafts");
    const draftKey: [string, string] = [session.userId, id];
    const previous = await drafts.get(draftKey);
    const draft: OfflineDraft = {
      ...previous,
      canvas: { id, name, projectId, workspaceId, type, subtype },
    };
    if (type === "architecture" || (type === "uml" && subtype === "class")) {
      const stored = draft[type];
      if (!stored || stored.server.revision <= revision) {
        draft[type] = {
          server: textSnapshot(canvas),
          pending: stored?.pending ?? [],
        };
      }
    }
    if (type === "flow" && !draft.flow?.pending.length) delete draft.flow;
    await Promise.all([
      tx.objectStore("sessions").put(session, key),
      drafts.put(draft, draftKey),
      tx.done,
    ]);
    return draft;
  });
}

export function writeOfflineDraft(
  key: string,
  accountId: string,
  canvasId: string,
  state: Uint8Array,
  pending: boolean,
) {
  return withDatabase(async (db) => {
    const tx = db.transaction(["sessions", "drafts"], "readwrite");
    const drafts = tx.objectStore("drafts");
    const draftKey: [string, string] = [accountId, canvasId];
    const session = await tx.objectStore("sessions").get(key);
    const draft = await drafts.get(draftKey);
    // A closed or revoked tab may have queued a write before the record was cleared.
    if (
      session?.userId !== accountId ||
      session.expiresAt <= Date.now() ||
      !draft
    )
      return false;

    const merged = draft.state ? mergeUpdates([draft.state, state]) : state;
    // Preserve pending edits from another tab even when this tab is already synced.
    const hasOtherEdits =
      draft.pending &&
      (merged.length !== state.length ||
        merged.some((byte, index) => byte !== state[index]));
    await Promise.all([
      drafts.put(
        { ...draft, state: merged, pending: pending || hasOtherEdits },
        draftKey,
      ),
      tx.done,
    ]);
    return true;
  });
}

export function updateOfflineTextDraft(
  key: string,
  accountId: string,
  canvasId: string,
  type: TextCanvasType,
  update: (draft: OfflineTextDraft) => OfflineTextDraft,
  initial?: OfflineTextDraft,
) {
  return withDatabase(async (db) => {
    const tx = db.transaction(["sessions", "drafts"], "readwrite");
    const drafts = tx.objectStore("drafts");
    const draftKey: [string, string] = [accountId, canvasId];
    const session = await tx.objectStore("sessions").get(key);
    const draft = await drafts.get(draftKey);
    const current = draft?.[type] ?? initial;
    if (
      session?.userId !== accountId ||
      session.expiresAt <= Date.now() ||
      !draft ||
      (type === "flow" && draft.canvas.type !== type) ||
      (type === "uml" &&
        (draft.canvas.type !== "uml" || draft.canvas.subtype !== "class")) ||
      !current
    )
      throw new Error("Offline access expired. Reopen the canvas to continue.");
    const updated = update(current);
    if (type === "flow" && !updated.pending.length) delete draft.flow;
    else draft[type] = updated;
    await Promise.all([drafts.put(draft, draftKey), tx.done]);
    return updated;
  });
}

export function clearSavedRoomDraft(
  key: string,
  accountId: string,
  canvasId: string,
  saved: Snapshot,
) {
  return withDatabase(async (db) => {
    const tx = db.transaction(["sessions", "drafts"], "readwrite");
    const drafts = tx.objectStore("drafts");
    const draftKey: [string, string] = [accountId, canvasId];
    const session = await tx.objectStore("sessions").get(key);
    const draft = await drafts.get(draftKey);
    if (session?.userId !== accountId || session.expiresAt <= Date.now())
      return false;
    if (!draft?.state) return true;
    if (!snapshotContainsUpdate(saved, draft.state)) return false;

    delete draft.state;
    delete draft.pending;
    await Promise.all([drafts.put(draft, draftKey), tx.done]);
    return true;
  });
}

export function forgetOfflineDraft(accountId: string, canvasId: string) {
  return withDatabase((db) => db.delete("drafts", [accountId, canvasId]));
}

export function clearOfflineAccount(accountId: string) {
  return withDatabase(async (db) => {
    const tx = db.transaction(["sessions", "drafts"], "readwrite");
    const sessions = tx.objectStore("sessions");
    const drafts = tx.objectStore("drafts");
    const sessionKeys = await sessions.index("account").getAllKeys(accountId);
    const draftKeys = await drafts.getAllKeys(
      IDBKeyRange.bound([accountId, ""], [accountId, "\uffff"]),
    );
    await Promise.all([
      ...sessionKeys.map((key) => sessions.delete(key)),
      ...draftKeys.map((key) => drafts.delete(key)),
      tx.done,
    ]);
  });
}
