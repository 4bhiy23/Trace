import type { RequestListener } from "node:http";
import { Server, type Document, type Hocuspocus } from "@hocuspocus/server";
import {
  apiPaths,
  canEditProject,
  canvasCollaboration,
  canvasDragSchema,
  DEFAULT_MARKDOWN_TAB_ID,
  DEFAULT_MARKDOWN_TAB_TITLE,
  getFirstRootTabId,
  markdownTabIdSchema,
  readCanvasLayout,
  resolveMarkdownTabs,
  sanitizeTabIcon,
  sanitizeTabTitle,
  umlSubtypeSchema,
  type CanvasDraft,
  type CanvasParticipant,
  type CanvasType,
  type MarkdownTab,
  type UmlSubtype,
} from "@trace/shared";
import { and, eq, isNull, sql } from "drizzle-orm";
import * as Y from "yjs";
import { z } from "zod";
import { env } from "../../config/env";
import { db } from "../../db/client";
import { canvas } from "../../db/schema";
import { findProjectMembership } from "../../shared/auth/require-workspace-access";
import { HttpError } from "../../shared/http/errors";
import { logger } from "../../shared/logger";
import { getSessionFromHeaders } from "../auth/session";

type Session = {
  userId: string;
  name: string;
  projectId: string;
  readOnly: boolean;
};

export type CanvasRooms = Hocuspocus<Session>;

const collaborativeTypes = [
  "markdown",
  "dbml",
  "architecture",
  "flow",
  "uml",
] as const;
type CollaborativeType = (typeof collaborativeTypes)[number];

export function usesCanvasRoom(
  type: CanvasType,
  subtype?: UmlSubtype | null,
): type is CollaborativeType {
  return type === "uml"
    ? umlSubtypeSchema.safeParse(subtype).success
    : collaborativeTypes.some((candidate) => candidate === type);
}

type SavedDraft = {
  type: CollaborativeType;
  revision: number;
  source: string;
  snapshot: Y.Snapshot;
};

const savedDrafts = new WeakMap<Document, SavedDraft>();
const uuid = z.string().uuid();
const unauthorized = { code: 4403, reason: canvasCollaboration.accessDenied };

export function disconnectCanvasRoom(rooms: CanvasRooms, canvasId: string) {
  const document = rooms.documents.get(canvasId);
  for (const connection of document?.getConnections() ?? []) {
    connection.close(unauthorized);
  }
}

export function seedMarkdownTabsInDoc(
  document: Y.Doc,
  draft: Pick<CanvasDraft, "source" | "tabs">,
): boolean {
  const tabsMap = document.getMap<Y.Map<unknown>>(canvasCollaboration.tabs);
  const contentsMap = document.getMap<Y.Text>(canvasCollaboration.tabContents);
  if (tabsMap.size > 0) return false;

  const legacyText = document.getText(canvasCollaboration.text).toString();
  const tabs =
    draft.tabs && draft.tabs.length > 0
      ? resolveMarkdownTabs(draft)
      : [
          {
            id: DEFAULT_MARKDOWN_TAB_ID,
            title: DEFAULT_MARKDOWN_TAB_TITLE,
            parentId: null,
            order: 0,
            source: legacyText || draft.source || "",
          },
        ];

  document.transact(() => {
    for (const tab of tabs) {
      const meta = new Y.Map<unknown>();
      meta.set("title", sanitizeTabTitle(tab.title));
      meta.set("parentId", tab.parentId);
      meta.set("order", tab.order);
      const icon = sanitizeTabIcon(tab.icon);
      if (icon) meta.set("icon", icon);
      tabsMap.set(tab.id, meta);

      const text = new Y.Text();
      if (tab.source) text.insert(0, tab.source);
      contentsMap.set(tab.id, text);
    }
  });
  return true;
}

export function readMarkdownTabsFromDoc(document: Y.Doc): {
  tabs: MarkdownTab[];
  primarySource: string;
} {
  const tabsMap = document.getMap<Y.Map<unknown>>(canvasCollaboration.tabs);
  const contentsMap = document.getMap<Y.Text>(canvasCollaboration.tabContents);

  if (tabsMap.size === 0) {
    const source = document.getText(canvasCollaboration.text).toString();
    return {
      tabs: [
        {
          id: DEFAULT_MARKDOWN_TAB_ID,
          title: DEFAULT_MARKDOWN_TAB_TITLE,
          parentId: null,
          order: 0,
          source,
        },
      ],
      primarySource: source,
    };
  }

  const tabs: MarkdownTab[] = [];
  for (const [id, meta] of tabsMap.entries()) {
    if (!(meta instanceof Y.Map)) continue;
    const rawTitle = meta.get("title");
    const rawParentId = meta.get("parentId");
    const rawOrder = meta.get("order");
    const icon = sanitizeTabIcon(meta.get("icon"));
    const text = contentsMap.get(id);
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
      source: text instanceof Y.Text ? text.toString() : "",
    });
  }

  const firstRootId = getFirstRootTabId(tabs);
  const primarySource =
    tabs.find((tab) => tab.id === firstRootId)?.source ?? tabs[0]?.source ?? "";
  return { tabs, primarySource };
}

/**
 * Reads the freshest canvas draft, preferring the active in-memory Yjs room when loaded
 * so public refreshes reflect edits even before the debounced Postgres flush completes.
 */
export function readLiveCanvasDraft(
  rooms: CanvasRooms,
  canvasId: string,
  storedDraft: CanvasDraft,
  type: CanvasType,
): CanvasDraft {
  const document = rooms.documents.get(canvasId);
  if (!document || !savedDrafts.has(document)) return storedDraft;
  if (type === "markdown") {
    const { tabs, primarySource } = readMarkdownTabsFromDoc(document);
    return { ...storedDraft, source: primarySource, tabs };
  }
  const source = document.getText(canvasCollaboration.text).toString();
  const layout =
    type === "dbml"
      ? readCanvasLayout(document.getMap(canvasCollaboration.layout))
      : storedDraft.layout;
  return { ...storedDraft, source, layout };
}

const cursorPalette = [
  "#3e51bd",
  "#a22458",
  "#216c4e",
  "#884611",
  "#6535a2",
  "#166881",
  "#a32e20",
  "#556715",
  "#8c396c",
  "#395981",
];
const roomColors = new WeakMap<
  Document,
  Map<string, Pick<CanvasParticipant, "color" | "colorLight">>
>();

function getParticipant(
  document: Document,
  context: Session,
): CanvasParticipant {
  let colors = roomColors.get(document);
  if (!colors) {
    colors = new Map();
    roomColors.set(document, colors);
  }
  let swatch = colors.get(context.userId);
  if (!swatch) {
    const color = cursorPalette[colors.size];
    const hue = Math.round(colors.size * 137.508) % 360;
    swatch = color
      ? { color, colorLight: color + "33" }
      : {
          color: `hsl(${hue} 64% 35%)`,
          colorLight: `hsl(${hue} 64% 35% / 20%)`,
        };
    colors.set(context.userId, swatch);
  }
  return {
    id: context.userId,
    name: context.name || "Collaborator",
    access: context.readOnly ? "viewer" : "editor",
    ...swatch,
  };
}

async function getRoomAccess(headers: Headers, projectId: string) {
  const session = await getSessionFromHeaders(headers);
  if (!session) return;
  const project = await findProjectMembership(session.user.id, projectId);
  if (!project) return;
  return {
    userId: session.user.id,
    name: session.user.name,
    projectId,
    readOnly:
      Boolean(project.archivedAt) ||
      !canEditProject(project.role, project.editorId !== null),
  };
}

async function hasUnchangedAccess(headers: Headers, context: Session) {
  const access = await getRoomAccess(headers, context.projectId);
  return (
    access?.userId === context.userId && access.readOnly === context.readOnly
  );
}

function getSavedDraft(document: Document) {
  const saved = savedDrafts.get(document);
  if (!saved) throw new Error("Canvas draft is not loaded");
  return saved;
}

const savedMessage = (snapshot: Y.Snapshot) =>
  canvasCollaboration.saved +
  Buffer.from(Y.encodeSnapshot(snapshot)).toString("base64");

async function loadDraft(document: Document) {
  const [item] = await db
    .select({
      draft: canvas.draft,
      type: canvas.type,
      subtype: canvas.subtype,
      yjsState: canvas.yjsState,
      revision: canvas.revision,
    })
    .from(canvas)
    .where(eq(canvas.id, document.name));
  if (!item || !usesCanvasRoom(item.type, item.subtype))
    throw new Error("Collaborative canvas not found");

  const storedSource = item.draft.source ?? "";
  const source =
    item.type === "dbml" || item.type === "flow" || item.type === "uml"
      ? storedSource.replace(/\r\n?/g, "\n")
      : storedSource;
  if (item.yjsState) {
    Y.applyUpdate(document, item.yjsState);
    if (
      item.type === "markdown" &&
      seedMarkdownTabsInDoc(document, item.draft)
    ) {
      const { tabs, primarySource } = readMarkdownTabsFromDoc(document);
      const nextDraft = sql`jsonb_set(jsonb_set(${canvas.draft}, '{source}', to_jsonb(${primarySource}::text)), '{tabs}', ${JSON.stringify(tabs)}::jsonb)`;
      const [migrated] = await db
        .update(canvas)
        .set({
          yjsState: Buffer.from(Y.encodeStateAsUpdate(document)),
          draft: nextDraft,
          updatedAt: canvas.updatedAt,
        })
        .where(
          and(eq(canvas.id, document.name), eq(canvas.revision, item.revision)),
        )
        .returning({ id: canvas.id });
      if (!migrated) throw new Error("Canvas draft changed while opening");
    }
  } else {
    if (item.type === "markdown") {
      seedMarkdownTabsInDoc(document, item.draft);
    } else if (source) {
      document.getText(canvasCollaboration.text).insert(0, source);
    }
    if (item.type === "dbml") {
      const layout = document.getMap(canvasCollaboration.layout);
      for (const [id, position] of Object.entries(item.draft.layout ?? {}))
        layout.set(id, position);
    }
    // Persist the original Yjs IDs before any client can sync this draft.
    const [seed] = await db
      .update(canvas)
      .set({
        yjsState: Buffer.from(Y.encodeStateAsUpdate(document)),
        updatedAt: canvas.updatedAt,
      })
      .where(
        and(
          eq(canvas.id, document.name),
          eq(canvas.revision, item.revision),
          isNull(canvas.yjsState),
        ),
      )
      .returning({ id: canvas.id });
    if (!seed) throw new Error("Canvas draft changed while opening");
  }
  const initialSource =
    item.type === "markdown"
      ? readMarkdownTabsFromDoc(document).primarySource
      : source;
  savedDrafts.set(document, {
    type: item.type,
    revision: item.revision,
    source: initialSource,
    snapshot: Y.snapshot(document),
  });
}

// Called with Hocuspocus's document save mutex held.
async function storeDraft(document: Document) {
  const saved = getSavedDraft(document);
  const snapshot = Y.snapshot(document);
  if (Y.equalSnapshots(saved.snapshot, snapshot)) return;

  const markdownState =
    saved.type === "markdown" ? readMarkdownTabsFromDoc(document) : undefined;
  const source = markdownState
    ? markdownState.primarySource
    : document.getText(canvasCollaboration.text).toString();
  try {
    const baseDraft = sql`jsonb_set(${canvas.draft}, '{source}', to_jsonb(${source}::text))`;
    const layout =
      saved.type === "dbml"
        ? readCanvasLayout(document.getMap(canvasCollaboration.layout))
        : undefined;
    const draft = markdownState
      ? sql`jsonb_set(${baseDraft}, '{tabs}', ${JSON.stringify(markdownState.tabs)}::jsonb)`
      : layout
        ? sql`jsonb_set(${baseDraft}, '{layout}', ${JSON.stringify(layout)}::jsonb)`
        : baseDraft;
    const [updated] = await db
      .update(canvas)
      .set({
        yjsState: Buffer.from(Y.encodeStateAsUpdate(document)),
        draft,
        revision: sql`${canvas.revision} + 1`,
      })
      .where(
        and(eq(canvas.id, document.name), eq(canvas.revision, saved.revision)),
      )
      .returning({ revision: canvas.revision });
    if (!updated) {
      const [existing] = await db
        .select({ id: canvas.id })
        .from(canvas)
        .where(eq(canvas.id, document.name));
      if (!existing) return;
      throw new Error("Canvas draft changed outside this room");
    }
    savedDrafts.set(document, {
      ...saved,
      revision: updated.revision,
      source,
      snapshot,
    });
    document.broadcastStateless(savedMessage(snapshot));
  } catch {
    document.broadcastStateless(canvasCollaboration.saveFailed);
    // Database errors can contain query parameters, including private draft text.
    logger.error(
      { canvasId: document.name },
      "Canvas draft could not be stored",
    );
    throw new Error("Canvas draft could not be stored");
  }
}

export function createCollaborationServer(handleRequest: RequestListener) {
  let accessTimer: ReturnType<typeof setInterval> | undefined;
  let checkingAccess = false;
  const origins = new Set([
    new URL(env.WEB_URL).origin,
    new URL(env.API_URL).origin,
  ]);

  return new Server<Session>({
    address: "0.0.0.0",
    port: env.PORT,
    stopOnSignals: false,
    quiet: true,
    debounce: 500,
    maxDebounce: 2_000,
    websocketOptions: { maxPayload: 2 * 1024 * 1024 },
    async onRequest({ request, response }) {
      handleRequest(request, response);
      // A falsy rejection tells the built-in server that Express owns the response.
      return Promise.reject(null);
    },
    async onUpgrade({ request, socket }) {
      if (
        request.url?.split("?")[0] !== apiPaths.canvasCollaboration ||
        !origins.has(request.headers.origin ?? "")
      ) {
        socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
        return Promise.reject(null);
      }
    },
    async onAuthenticate({ documentName, requestHeaders, connectionConfig }) {
      if (!uuid.safeParse(documentName).success) throw unauthorized;
      const [item] = await db
        .select({
          projectId: canvas.projectId,
          type: canvas.type,
          subtype: canvas.subtype,
        })
        .from(canvas)
        .where(eq(canvas.id, documentName));
      const access =
        item &&
        usesCanvasRoom(item.type, item.subtype) &&
        (await getRoomAccess(requestHeaders, item.projectId));
      if (!access) throw unauthorized;
      connectionConfig.readOnly = access.readOnly;
      return access;
    },
    async beforeHandleMessage({ context, requestHeaders }) {
      if (!(await hasUnchangedAccess(requestHeaders, context)))
        throw unauthorized;
    },
    async onLoadDocument({ document }) {
      try {
        await loadDraft(document);
      } catch {
        logger.error(
          { canvasId: document.name },
          "Canvas draft could not be loaded",
        );
        throw new Error("Canvas draft could not be loaded");
      }
    },
    async connected({ connection, context }) {
      const [existing] = await db
        .select({ id: canvas.id })
        .from(canvas)
        .where(eq(canvas.id, connection.document.name));
      if (!existing) {
        connection.close(unauthorized);
        return;
      }
      connection.sendStateless(
        canvasCollaboration.participant +
          JSON.stringify(getParticipant(connection.document, context)),
      );
      connection.sendStateless(
        savedMessage(getSavedDraft(connection.document).snapshot),
      );
    },
    async beforeHandleAwareness({
      context,
      document,
      awareness,
      states,
      removedClients,
    }) {
      if (!context) return;
      const participant = getParticipant(document, context);
      const active = awareness.getStates();
      for (const [clientId, state] of states) {
        const existing = active.get(clientId)?.user;
        if (existing && existing.id !== participant.id) {
          states.delete(clientId);
          continue;
        }
        state.user = participant;
        if (context.readOnly) delete state.cursor;
        const drag = state[canvasCollaboration.drag];
        delete state[canvasCollaboration.drag];
        if (
          drag &&
          !context.readOnly &&
          getSavedDraft(document).type === "dbml"
        ) {
          const parsed = canvasDragSchema.safeParse(drag);
          if (parsed.success) state[canvasCollaboration.drag] = parsed.data;
        }
        const activeTab = state[canvasCollaboration.activeTab];
        delete state[canvasCollaboration.activeTab];
        if (
          activeTab !== undefined &&
          getSavedDraft(document).type === "markdown"
        ) {
          const parsed = markdownTabIdSchema.safeParse(activeTab);
          if (parsed.success)
            state[canvasCollaboration.activeTab] = parsed.data;
        }
      }
      for (const clientId of removedClients) {
        if (active.get(clientId)?.user?.id !== participant.id) {
          removedClients.delete(clientId);
        }
      }
    },
    async onStoreDocument({ document }) {
      await storeDraft(document);
    },
    async beforeUnloadDocument({ document }) {
      // A previous failed store must not discard the room when the last client leaves.
      await document.saveMutex.runExclusive(() => storeDraft(document));
    },
    async onStateless({ document, connection, payload }) {
      if (connection.readOnly || payload !== canvasCollaboration.retrySave)
        return;
      await document.saveMutex
        .runExclusive(() => storeDraft(document))
        .catch(() => {
          // The room notified the client and still has the unsaved draft.
        });
    },
    async onListen({ instance }) {
      // An idle reader may receive updates without sending a document message.
      accessTimer = setInterval(async () => {
        if (checkingAccess) return;
        checkingAccess = true;
        try {
          await Promise.allSettled(
            [...instance.documents.values()].flatMap((document) =>
              document.getConnectionsCount() === 0
                ? [instance.unloadDocument(document)]
                : document.getConnections().map(async (connection) => {
                    const allowed = await hasUnchangedAccess(
                      connection.request.headers,
                      connection.context,
                    ).catch(() => false);
                    if (!allowed) connection.close(unauthorized);
                  }),
            ),
          );
        } finally {
          checkingAccess = false;
        }
      }, 30_000);
      accessTimer.unref();
    },
    async onDestroy() {
      clearInterval(accessTimer);
    },
  });
}

export async function replaceCollaborativeDraft(
  rooms: CanvasRooms,
  canvasId: string,
  revision: number,
  source: string,
  layout?: CanvasDraft["layout"],
) {
  const connection = await rooms.openDirectConnection(canvasId);
  const document = connection.document;
  if (!document) throw new Error("Canvas draft could not be opened");

  try {
    await document.saveMutex.runExclusive(async () => {
      await connection.transact(() => {
        const saved = getSavedDraft(document);
        const text =
          saved.type === "markdown"
            ? (() => {
                const { tabs } = readMarkdownTabsFromDoc(document);
                const firstId =
                  getFirstRootTabId(tabs) ?? DEFAULT_MARKDOWN_TAB_ID;
                const contents = document.getMap<Y.Text>(
                  canvasCollaboration.tabContents,
                );
                let target = contents.get(firstId);
                if (!(target instanceof Y.Text)) {
                  target = new Y.Text();
                  contents.set(firstId, target);
                }
                return target;
              })()
            : document.getText(canvasCollaboration.text);
        const nextSource =
          saved.type === "dbml" || saved.type === "flow" || saved.type === "uml"
            ? source.replace(/\r\n?/g, "\n")
            : source;
        if (
          saved.revision !== revision ||
          text.toString() !== saved.source ||
          (saved.type === "dbml" &&
            !Y.equalSnapshots(saved.snapshot, Y.snapshot(document)))
        ) {
          throw new HttpError(
            409,
            "CONFLICT",
            "This draft changed in another session. Reopen the canvas before replacing the draft.",
          );
        }
        if (nextSource !== saved.source) {
          text.delete(0, text.length);
          text.insert(0, nextSource);
        }
        if (saved.type === "dbml" && layout) {
          const positions = document.getMap(canvasCollaboration.layout);
          for (const id of positions.keys()) {
            if (!Object.hasOwn(layout, id)) positions.delete(id);
          }
          for (const [id, position] of Object.entries(layout)) {
            const current = positions.get(id) as typeof position | undefined;
            if (current?.x !== position.x || current?.y !== position.y)
              positions.set(id, position);
          }
        }
      });
      await storeDraft(document);
    });
  } finally {
    await connection.disconnect({ unloadImmediately: false });
  }
}
