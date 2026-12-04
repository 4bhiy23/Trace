import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@/lib/api-client";
import { canvasApi } from "../canvas-api";
import {
  readOfflineDraft,
  updateOfflineArchitecture,
  type ArchitectureDraft,
  type ArchitectureSnapshot,
  type OfflineArchitecture,
} from "../offline-drafts";

const sameDraft = (a: ArchitectureDraft, b: ArchitectureDraft) =>
  a.id === b.id && a.source === b.source && a.revision === b.revision;

type Status =
  | "Read only"
  | "Synced"
  | "Saving on device"
  | "Saved on device"
  | "Could not save on device"
  | "Draft changed in another tab"
  | "Sync paused"
  | "Access changed"
  | "Conflict";

export function useArchitectureDraft({
  id,
  projectId,
  accountId,
  cacheKey,
  initial,
  readOnly,
  enabled,
}: {
  id: string;
  projectId: string;
  accountId: string;
  cacheKey?: string;
  initial: OfflineArchitecture;
  readOnly: boolean;
  enabled: boolean;
}) {
  const queryClient = useQueryClient();
  const [source, setSource] = useState(
    () => initial.pending.at(-1)?.source ?? initial.server.source,
  );
  const [pending, setPending] = useState(initial.pending);
  const [selected, setSelected] = useState(
    () => initial.pending.at(-1)?.id ?? "",
  );
  const [conflict, setConflict] = useState<ArchitectureSnapshot>();
  const [status, setStatus] = useState<Status>(
    readOnly
      ? "Read only"
      : initial.pending.length
        ? "Saved on device"
        : "Synced",
  );
  const [syncing, setSyncing] = useState(false);
  const unprotected = useRef(false);
  const actions = useRef<{
    edit: (source: string) => void;
    select: (id: string) => void;
    resolve: (keepLocal: boolean) => void;
    retry: () => void;
  }>(null);

  useEffect(() => {
    if (readOnly || !enabled) return;
    const ownId = crypto.randomUUID();
    let data = initial;
    let active = data.pending.at(-1);
    let revision = active?.revision ?? data.server.revision;
    let queue = Promise.resolve();
    let timer: ReturnType<typeof setTimeout>;
    let sending = false;
    let blocked = false;
    let stale: ArchitectureSnapshot | undefined;
    let localFailure: (() => void) | undefined;
    let disposed = false;
    let writeVersion = 0;

    function schedule(delay = 450) {
      if (disposed) return;
      clearTimeout(timer);
      if (
        active &&
        !blocked &&
        !stale &&
        !unprotected.current &&
        navigator.onLine
      )
        timer = setTimeout(() => void flush(), delay);
    }

    function persist(
      update: (draft: OfflineArchitecture) => OfflineArchitecture,
      done: () => void,
    ) {
      const version = ++writeVersion;
      const write = () => {
        queue = queue.then(async () => {
          try {
            if (!cacheKey) throw new Error("Offline storage is unavailable.");
            data = await updateOfflineArchitecture(
              cacheKey,
              accountId,
              id,
              update,
            );
            if (!disposed) setPending(data.pending);
            done();
          } catch {
            if (disposed || version !== writeVersion) return;
            localFailure = write;
            setStatus("Could not save on device");
          }
        });
      };
      localFailure = undefined;
      write();
    }

    function commit(source: string, nextRevision: number) {
      const replaced = active;
      const draft = { id: ownId, source, revision: nextRevision };
      revision = nextRevision;
      active = draft;
      unprotected.current = true;
      setSelected(draft.id);
      setSource(source);
      setStatus("Saving on device");
      persist(
        (stored) => ({
          ...stored,
          pending: [
            ...stored.pending.filter(
              (entry) =>
                entry.id !== ownId &&
                (!replaced || !sameDraft(entry, replaced)),
            ),
            draft,
          ],
        }),
        () => {
          if (disposed || active !== draft) return;
          unprotected.current = false;
          localFailure = undefined;
          setStatus(
            stale ? "Conflict" : blocked ? "Access changed" : "Saved on device",
          );
          schedule();
        },
      );
    }

    function acknowledge(
      sent: ArchitectureDraft,
      server: ArchitectureSnapshot,
    ) {
      const latest = active;
      const next =
        latest && latest.source !== server.source
          ? { ...latest, revision: server.revision }
          : undefined;
      active = next;
      revision = server.revision;
      persist(
        (stored) => ({
          server:
            stored.server.revision > server.revision ? stored.server : server,
          pending: [
            ...stored.pending.filter(
              (entry) =>
                !sameDraft(entry, sent) &&
                (!latest || !sameDraft(entry, latest)),
            ),
            ...(next ? [next] : []),
          ],
        }),
        () => {
          if (disposed || active !== next) return;
          unprotected.current = false;
          localFailure = undefined;
          setSelected(next?.id ?? "");
          setStatus(next ? "Saved on device" : "Synced");
          schedule();
        },
      );
    }

    function showConflict(server: ArchitectureSnapshot) {
      stale = server;
      setConflict(server);
      setStatus("Conflict");
      persist(
        (stored) => ({
          ...stored,
          server:
            stored.server.revision > server.revision ? stored.server : server,
        }),
        () => {},
      );
    }

    async function flush() {
      const draft = active;
      if (
        disposed ||
        !draft ||
        sending ||
        blocked ||
        stale ||
        unprotected.current ||
        !navigator.onLine
      )
        return;
      sending = true;
      setSyncing(true);
      try {
        const stored = cacheKey
          ? (await readOfflineDraft(cacheKey, accountId, id))?.architecture
          : undefined;
        if (disposed || active !== draft || !navigator.onLine) {
          schedule();
          return;
        }
        if (!stored) {
          blocked = true;
          setStatus("Access changed");
          return;
        }
        data = stored;
        setPending(stored.pending);
        if (!stored.pending.some((entry) => sameDraft(entry, draft))) {
          active = undefined;
          setSelected("");
          if (draft.source === stored.server.source) {
            revision = stored.server.revision;
            setStatus("Synced");
          } else {
            setStatus("Draft changed in another tab");
          }
          return;
        }
        if (draft.source === stored.server.source) {
          acknowledge(draft, stored.server);
          return;
        }
        if (draft.revision < stored.server.revision) {
          showConflict(stored.server);
          return;
        }
        const saved = await canvasApi.updateDraft(
          id,
          { revision: draft.revision, source: draft.source },
          AbortSignal.timeout(8_000),
        );
        acknowledge(draft, {
          source: saved.draft.source ?? "",
          revision: saved.revision,
        });
        void queryClient.invalidateQueries({
          queryKey: ["canvases", projectId],
        });
      } catch (error) {
        if (disposed) return;
        if (error instanceof ApiClientError && error.status === 409) {
          try {
            const latest = await canvasApi.read(id, AbortSignal.timeout(5_000));
            if (disposed) return;
            const server = {
              source: latest.draft.source ?? "",
              revision: latest.revision,
            };
            if (latest.access === "editor") {
              if (server.source === draft.source) acknowledge(draft, server);
              else if (server.revision === draft.revision) schedule(2_000);
              else showConflict(server);
              return;
            }
            blocked = true;
          } catch (error) {
            blocked =
              error instanceof ApiClientError &&
              [401, 403, 404].includes(error.status);
          }
        } else if (error instanceof ApiClientError && error.status < 500) {
          blocked = [401, 403, 404].includes(error.status);
          if (!blocked) {
            if (!unprotected.current) setStatus("Sync paused");
            return;
          }
        }
        if (!unprotected.current)
          setStatus(blocked ? "Access changed" : "Saved on device");
        schedule(5_000);
      } finally {
        sending = false;
        if (!disposed) setSyncing(false);
      }
    }

    actions.current = {
      edit: (source) => commit(source, revision),
      select: (id) => {
        if (sending || unprotected.current) return;
        const draft = data.pending.find((entry) => entry.id === id);
        if (!draft) return;
        active = draft;
        revision = draft.revision;
        stale = undefined;
        setConflict(undefined);
        setSource(draft.source);
        setSelected(id);
        setStatus(blocked ? "Access changed" : "Saved on device");
        schedule(0);
      },
      resolve: (keepLocal) => {
        const server = stale;
        const draft = active;
        if (!server || !draft || unprotected.current) return;
        stale = undefined;
        setConflict(undefined);
        if (keepLocal) {
          commit(draft.source, server.revision);
        } else {
          active = undefined;
          revision = server.revision;
          setSource(server.source);
          setSelected("");
          setStatus("Saving on device");
          persist(
            (stored) => ({
              ...stored,
              pending: stored.pending.filter(
                (entry) => !sameDraft(entry, draft),
              ),
            }),
            () => {
              if (!disposed && !active) setStatus("Synced");
            },
          );
        }
      },
      retry: () => {
        if (localFailure) localFailure();
        else schedule(0);
      },
    };

    const online = () => schedule(0);
    const unload = (event: BeforeUnloadEvent) => {
      if (unprotected.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("online", online);
    window.addEventListener("beforeunload", unload);
    schedule();
    return () => {
      disposed = true;
      actions.current = null;
      clearTimeout(timer);
      window.removeEventListener("online", online);
      window.removeEventListener("beforeunload", unload);
    };
  }, [
    accountId,
    cacheKey,
    enabled,
    id,
    initial,
    projectId,
    queryClient,
    readOnly,
  ]);

  return {
    source,
    pending,
    selected,
    conflict,
    status,
    syncing,
    actions,
    unprotected,
  };
}
