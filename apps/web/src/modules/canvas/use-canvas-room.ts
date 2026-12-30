import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { HocuspocusProvider, WebSocketStatus } from "@hocuspocus/provider";
import {
  canvasCollaboration,
  canvasDragSchema,
  canvasParticipantSchema,
  markdownTabIdSchema,
  type CanvasDrag,
  type CanvasParticipant,
} from "@trace/shared";
import * as Y from "yjs";
import { useAuth } from "@/modules/auth/AuthGuard";
import { canvasPeople } from "./CanvasParticipants";
import { canvasSocketUrl } from "./canvas-api";
import {
  clearSavedRoomDraft,
  forgetOfflineDraft,
  writeOfflineDraft,
  type OfflineCanvas,
  type OfflineDraft,
} from "./offline-drafts";

type Room = {
  provider: HocuspocusProvider;
  document: Y.Doc;
  readOnly: boolean;
  retrySave: () => void;
  publishDrag: (drag?: CanvasDrag) => void;
  publishActiveTab: (tabId?: string) => void;
};

type RemoteDrag = CanvasDrag & { person: CanvasParticipant; clientId: number };
const dragInterval = 1000 / 15;

type Status =
  | "Connecting"
  | "Offline"
  | "Saved on device"
  | "Read only"
  | "Saving draft…"
  | "Draft saved"
  | "Draft unsaved"
  | "Access denied";

export function useCanvasRoom(
  { id, projectId }: OfflineCanvas,
  local?: OfflineDraft,
  {
    enabled = true,
    trackDrag = false,
    trackActiveTab = false,
    recoverReadOnly = false,
    offlineCacheOnly = false,
  }: {
    enabled?: boolean;
    trackDrag?: boolean;
    trackActiveTab?: boolean;
    recoverReadOnly?: boolean;
    offlineCacheOnly?: boolean;
  } = {},
) {
  const { user, offlineSessionKey } = useAuth();
  const accountId = user?.id ?? "";
  const [discardCachedState, setDiscardCachedState] = useState(false);
  const cached = discardCachedState ? undefined : local;
  const cacheKey = cached ? offlineSessionKey : undefined;
  const cachedState = cached?.state;
  const cachedPending = cached?.pending;
  const queryClient = useQueryClient();
  const [room, setRoom] = useState<Room | null>(null);
  const [status, setStatus] = useState<Status>("Connecting");
  const [people, setPeople] = useState<CanvasParticipant[]>([]);
  const [drags, setDrags] = useState<Map<string, RemoteDrag>>(() => new Map());
  const [peersByTab, setPeersByTab] = useState<
    Map<string, CanvasParticipant[]>
  >(() => new Map());
  const [selfId, setSelfId] = useState<string>();
  const unprotected = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const document = new Y.Doc();
    if (cachedState) Y.applyUpdate(document, cachedState);
    let pending = Boolean(cachedState && cachedPending);
    let savedOnDevice = Boolean(cachedState);
    let writeNumber = 0;
    let hasDeviceState = Boolean(cachedState);
    let deviceWrites = Promise.resolve();
    let saved: Y.Snapshot | undefined;
    let connected = false;
    let synced = false;
    let opened = false;
    let readOnly = !cachedState;
    let denied = false;
    let saveFailed = false;
    let disposed = false;
    let dragTimer: ReturnType<typeof setTimeout> | undefined;
    let nextDrag: CanvasDrag | undefined;
    let lastDragAt = -Infinity;
    let publishedDrag = false;
    let desiredActiveTab: string | undefined;

    function publishActiveTab(tabId?: string) {
      if (!trackActiveTab) return;
      desiredActiveTab = tabId;
      if (connected && !denied && !disposed) {
        provider.setAwarenessField(
          canvasCollaboration.activeTab,
          tabId ?? null,
        );
      }
    }

    function sendDrag() {
      dragTimer = undefined;
      if (!nextDrag || !synced || denied || disposed) return;
      lastDragAt = performance.now();
      publishedDrag = true;
      provider.setAwarenessField(canvasCollaboration.drag, nextDrag);
    }

    function publishDrag(drag?: CanvasDrag) {
      if (!trackDrag) return;
      if (!drag) {
        clearTimeout(dragTimer);
        dragTimer = nextDrag = undefined;
        lastDragAt = -Infinity;
        if (publishedDrag) {
          publishedDrag = false;
          provider.setAwarenessField(canvasCollaboration.drag, null);
        }
      } else if (synced && !readOnly) {
        nextDrag = drag;
        if (dragTimer !== undefined) return;
        const delay = dragInterval - (performance.now() - lastDragAt);
        if (delay <= 0) sendDrag();
        else dragTimer = setTimeout(sendDrag, delay);
      }
    }

    function clearPresence() {
      setPeople([]);
      setDrags((previous) => (previous.size ? new Map() : previous));
      setPeersByTab((previous) => (previous.size ? new Map() : previous));
      publishDrag();
    }

    function refreshStatus() {
      if (disposed || denied) return;
      const persisted = saved && Y.equalSnapshots(saved, Y.snapshot(document));
      if (persisted && pending) {
        pending = false;
        void queryClient.invalidateQueries({
          queryKey: ["canvases", projectId],
        });
      }
      unprotected.current = pending && !savedOnDevice;
      setStatus(
        !synced && opened
          ? pending && savedOnDevice
            ? "Saved on device"
            : "Offline"
          : !opened
            ? "Connecting"
            : readOnly
              ? "Read only"
              : persisted
                ? "Draft saved"
                : saveFailed
                  ? "Draft unsaved"
                  : "Saving draft…",
      );
    }

    function cacheDraft() {
      if (!cacheKey || denied || readOnly) return;
      if (offlineCacheOnly && (!pending || (synced && navigator.onLine)))
        return;
      const write = ++writeNumber;
      savedOnDevice = false;
      const state = Y.encodeStateAsUpdate(document);
      const store = (dirty: boolean) =>
        writeOfflineDraft(cacheKey, accountId, id, state, dirty).catch(
          () => false,
        );
      const onStored = (stored: boolean) => {
        if (disposed || denied || write !== writeNumber) return;
        savedOnDevice = stored;
        refreshStatus();
      };
      if (offlineCacheOnly) {
        hasDeviceState = true;
        deviceWrites = deviceWrites.then(() => store(true)).then(onStored);
      } else {
        void store(pending).then(onStored);
      }
    }

    function clearSavedDeviceState(snapshot: Y.Snapshot) {
      if (!offlineCacheOnly || !cacheKey || !hasDeviceState) return;
      const write = writeNumber;
      deviceWrites = deviceWrites.then(async () => {
        if (denied || !hasDeviceState) return;
        const cleared = await clearSavedRoomDraft(
          cacheKey,
          accountId,
          id,
          snapshot,
        ).catch(() => false);
        if (cleared && write === writeNumber) hasDeviceState = false;
      });
    }

    function openEditor() {
      if (opened) return;
      opened = true;
      setRoom({
        document,
        provider,
        readOnly,
        publishDrag,
        publishActiveTab,
        retrySave,
      });
    }

    function retrySave() {
      saveFailed = false;
      provider.sendStateless(canvasCollaboration.retrySave);
      refreshStatus();
    }

    function denyAccess() {
      denied = true;
      unprotected.current = false;
      void forgetOfflineDraft(accountId, id).catch(() => {});
      clearPresence();
      setRoom(null);
      setStatus("Access denied");
      provider.disconnect();
    }

    const provider = new HocuspocusProvider({
      url: canvasSocketUrl(),
      name: id,
      document,
      onStatus({ status }) {
        if (disposed || denied) return;
        connected = status === "connected";
        if (!connected) {
          synced = false;
          clearPresence();
          if (offlineCacheOnly) cacheDraft();
        }
        refreshStatus();
      },
      onAuthenticated({ scope }) {
        if (disposed || denied) return;
        const nextReadOnly = scope !== "read-write";
        if (opened && nextReadOnly !== readOnly) {
          denyAccess();
          if (nextReadOnly && recoverReadOnly && !discardCachedState)
            setDiscardCachedState(true);
          return;
        }
        readOnly = nextReadOnly;
      },
      onAuthenticationFailed({ reason }) {
        if (disposed || denied) return;
        if (reason === canvasCollaboration.accessDenied) denyAccess();
        else {
          connected = synced = false;
          clearPresence();
          refreshStatus();
        }
      },
      onClose({ event }) {
        if (disposed || denied) return;
        if (event.reason === canvasCollaboration.accessDenied) denyAccess();
        else {
          connected = synced = false;
          clearPresence();
          if (
            navigator.onLine &&
            provider.configuration.websocketProvider.status ===
              WebSocketStatus.Connected
          ) {
            resetSocket();
            void provider.connect();
          }
          refreshStatus();
        }
      },
      onSynced({ state }) {
        if (denied || disposed) return;
        synced = state;
        if (synced) {
          openEditor();
          cacheDraft();
          if (trackActiveTab && desiredActiveTab) {
            provider.setAwarenessField(
              canvasCollaboration.activeTab,
              desiredActiveTab,
            );
          }
        }
        refreshStatus();
      },
      onAwarenessChange({ states }) {
        if (!connected || denied || disposed) return;
        setPeople((previous) => canvasPeople(states, previous));
        if (trackActiveTab) {
          const nextByTab = new Map<string, Map<string, CanvasParticipant>>();
          for (const state of states) {
            const tabParsed = markdownTabIdSchema.safeParse(
              state[canvasCollaboration.activeTab],
            );
            if (!tabParsed.success) continue;
            const person = canvasParticipantSchema.safeParse(state.user);
            if (!person.success) continue;
            const bucket = nextByTab.get(tabParsed.data) ?? new Map();
            bucket.set(person.data.id, person.data);
            nextByTab.set(tabParsed.data, bucket);
          }
          const flat = new Map<string, CanvasParticipant[]>();
          for (const [tabId, bucket] of nextByTab) {
            flat.set(tabId, [...bucket.values()]);
          }
          setPeersByTab((previous) =>
            previous.size || flat.size ? flat : previous,
          );
        }
        if (!trackDrag) return;
        const next = new Map<string, RemoteDrag>();
        for (const state of states) {
          if (state.clientId === document.clientID) continue;
          const position = canvasDragSchema.safeParse(
            state[canvasCollaboration.drag],
          );
          if (!position.success) continue;
          const person = canvasParticipantSchema.safeParse(state.user);
          if (!person.success || person.data.access !== "editor") continue;
          const { id } = position.data;
          const current = next.get(id);
          if (!current || state.clientId < current.clientId) {
            next.set(id, {
              ...position.data,
              person: person.data,
              clientId: state.clientId,
            });
          }
        }
        setDrags((previous) => (previous.size || next.size ? next : previous));
      },
      onStateless({ payload }) {
        if (disposed || denied) return;
        if (payload.startsWith(canvasCollaboration.participant)) {
          const participant = canvasParticipantSchema.parse(
            JSON.parse(payload.slice(canvasCollaboration.participant.length)),
          );
          setSelfId(participant.id);
          provider.setAwarenessField("user", participant);
          return;
        }
        if (payload.startsWith(canvasCollaboration.saved)) {
          saved = Y.decodeSnapshot(
            Uint8Array.from(
              atob(payload.slice(canvasCollaboration.saved.length)),
              (character) => character.charCodeAt(0),
            ),
          );
          saveFailed = false;
          clearSavedDeviceState(saved);
          if (pending && Y.equalSnapshots(saved, Y.snapshot(document))) {
            refreshStatus();
            cacheDraft();
          }
        } else if (payload === canvasCollaboration.saveFailed) {
          saveFailed = true;
        }
        refreshStatus();
      },
    });

    document.on("update", (_update: Uint8Array, origin: unknown) => {
      if (offlineCacheOnly) savedOnDevice = false;
      if (opened && !readOnly && origin !== provider) pending = true;
      cacheDraft();
      refreshStatus();
    });
    if (cachedState) openEditor();
    refreshStatus();

    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (unprotected.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    function resetSocket() {
      const socket = provider.configuration.websocketProvider;
      socket.clearReconnectTimeout();
      socket.cleanupWebSocket();
      socket.status = WebSocketStatus.Disconnected;
      provider.onClose();
    }

    const offline = () => {
      synced = connected = false;
      clearPresence();
      provider.disconnect();
      resetSocket();
      cacheDraft();
      refreshStatus();
    };
    const online = () => {
      if (denied) return;
      resetSocket();
      void provider.connect();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    if (!navigator.onLine) offline();
    const cancelPreview = () => publishDrag();
    if (trackDrag) window.addEventListener("blur", cancelPreview);
    return () => {
      disposed = true;
      clearTimeout(dragTimer);
      unprotected.current = false;
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      window.removeEventListener("blur", cancelPreview);
      provider.destroy();
      document.destroy();
    };
  }, [
    accountId,
    cacheKey,
    cachedPending,
    cachedState,
    discardCachedState,
    enabled,
    id,
    offlineCacheOnly,
    projectId,
    queryClient,
    recoverReadOnly,
    trackActiveTab,
    trackDrag,
  ]);

  return { room, status, people, selfId, drags, peersByTab, unprotected };
}
