"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { ApiClientError } from "@/lib/api-client";
import { useAuth } from "@/modules/auth/AuthGuard";
import { canvasApi } from "./canvas-api";
import {
  forgetOfflineDraft,
  readOfflineDraft,
  rememberOfflineDraft,
  textSnapshot,
  type OfflineCanvas,
} from "./offline-drafts";
import styles from "./CanvasView.module.css";

const DbmlCanvas = dynamic(
  () => import("./dbml/DbmlCanvas").then((module) => module.DbmlCanvas),
  {
    ssr: false,
    loading: () => (
      <p role="status" className={styles.notice}>
        Opening DBML editor…
      </p>
    ),
  },
);

const ArchitectureCanvas = dynamic(
  () =>
    import("./architecture/ArchitectureCanvas").then(
      (module) => module.ArchitectureCanvas,
    ),
  {
    ssr: false,
    loading: () => (
      <p role="status" className={styles.notice}>
        Opening Architecture editor…
      </p>
    ),
  },
);

const MarkdownCanvas = dynamic(
  () =>
    import("./markdown/MarkdownCanvas").then((module) => module.MarkdownCanvas),
  {
    ssr: false,
    loading: () => (
      <p role="status" className={styles.notice}>
        Opening Markdown editor…
      </p>
    ),
  },
);

const FlowCanvas = dynamic(
  () => import("./flow/FlowCanvas").then((module) => module.FlowCanvas),
  {
    ssr: false,
    loading: () => (
      <p role="status" className={styles.notice}>
        Opening Flow Canvas…
      </p>
    ),
  },
);

const UmlCanvas = dynamic(
  () => import("./uml/UmlCanvas").then((module) => module.UmlCanvas),
  {
    ssr: false,
    loading: () => (
      <p role="status" className={styles.notice}>
        Opening UML editor…
      </p>
    ),
  },
);

export function CanvasView({ canvasId }: { canvasId: string }) {
  const { user, session, offlineSessionKey } = useAuth();
  const accountId = user?.id ?? "";
  const sessionId = session?.id ?? "";
  const expiresAt = session?.expiresAt
    ? new Date(session.expiresAt).getTime()
    : 0;
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["canvas", accountId, sessionId, canvasId],
    queryFn: async ({ signal }) => {
      const key = offlineSessionKey;
      try {
        if (!navigator.onLine) throw new Error("The browser is offline.");
        const canvas = await canvasApi.read(
          canvasId,
          AbortSignal.any([signal, AbortSignal.timeout(3_500)]),
        );
        const textDraft = { server: textSnapshot(canvas), pending: [] };
        const architecture =
          canvas.type === "architecture" ? textDraft : undefined;
        const flow = canvas.type === "flow" ? textDraft : undefined;
        const uml =
          canvas.type === "uml" && canvas.subtype === "class"
            ? textDraft
            : undefined;
        if (
          (canvas.type !== "markdown" &&
            canvas.type !== "dbml" &&
            !architecture &&
            !flow &&
            !uml) ||
          canvas.access !== "editor"
        ) {
          await forgetOfflineDraft(accountId, canvasId).catch(() => {});
          return { canvas, architecture, flow, uml };
        }

        const local =
          key && expiresAt > Date.now()
            ? await rememberOfflineDraft(
                key,
                { id: sessionId, userId: accountId, expiresAt },
                canvas,
              ).catch(() => undefined)
            : undefined;
        return {
          canvas,
          local,
          architecture: local?.architecture ?? architecture,
          flow: flow && { ...flow, pending: local?.flow?.pending ?? [] },
          uml: local?.uml ?? uml,
        };
      } catch (error) {
        if (signal.aborted) throw error;
        if (error instanceof ApiClientError && error.status < 500) {
          if ([401, 403, 404].includes(error.status)) {
            await forgetOfflineDraft(accountId, canvasId).catch(() => {});
          }
          throw error;
        }
        const local = key
          ? await readOfflineDraft(key, accountId, canvasId).catch(
              () => undefined,
            )
          : undefined;
        if (
          !local?.state &&
          !local?.architecture &&
          !local?.flow &&
          !local?.uml
        )
          throw error;
        return {
          canvas: {
            ...local.canvas,
            type: local.canvas.type ?? "markdown",
            access: "editor" as const,
          },
          local,
          architecture: local.architecture,
          uml: local.uml,
          flow:
            local.flow ??
            (local.canvas.type === "flow" && local.state
              ? { server: { source: "", revision: 0 }, pending: [] }
              : undefined),
        };
      }
    },
    networkMode: "always",
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
    retry: false,
  });

  return (
    <main className={`grid-paper ${styles.canvas}`}>
      {isPending ? (
        <p role="status" className={styles.notice}>
          Opening canvas…
        </p>
      ) : isError ? (
        <p role="alert" className={styles.notice}>
          Could not open this canvas.{" "}
          <button type="button" onClick={() => void refetch()}>
            Retry
          </button>
          {" · "}
          <Link href="/workspace">Workspaces</Link>
        </p>
      ) : data.canvas.type === "dbml" ? (
        <DbmlCanvas
          key={`${accountId}/${sessionId}/${data.canvas.id}`}
          canvas={data.canvas}
          local={data.local}
        />
      ) : data.canvas.type === "architecture" && data.architecture ? (
        <ArchitectureCanvas
          key={`${accountId}/${sessionId}/${data.canvas.id}`}
          canvas={data.canvas}
          initial={data.architecture}
          local={data.local}
          accountId={accountId}
          cacheKey={data.local ? offlineSessionKey : undefined}
        />
      ) : data.canvas.type === "flow" && data.flow ? (
        <FlowCanvas
          key={`${accountId}/${sessionId}/${data.canvas.id}`}
          canvas={data.canvas}
          backHref={projectHref(data.canvas)}
          initial={data.flow}
          local={data.local}
          accountId={accountId}
          cacheKey={data.local ? offlineSessionKey : undefined}
        />
      ) : data.canvas.type === "uml" &&
        data.canvas.subtype === "class" &&
        data.uml ? (
        <UmlCanvas
          key={`${accountId}/${sessionId}/${data.canvas.id}`}
          canvas={data.canvas}
          backHref={projectHref(data.canvas)}
          initial={data.uml}
          local={data.local}
          accountId={accountId}
          cacheKey={data.local ? offlineSessionKey : undefined}
        />
      ) : data.canvas.type !== "markdown" ? (
        <p className={styles.notice}>
          This canvas format does not have an editor yet.{" "}
          <Link href={projectHref(data.canvas)}>Back to project</Link>
        </p>
      ) : (
        <MarkdownCanvas
          key={`${accountId}/${sessionId}/${data.canvas.id}`}
          canvas={data.canvas}
          local={data.local}
          backHref={projectHref(data.canvas)}
        />
      )}
    </main>
  );
}

const projectHref = ({ workspaceId, projectId }: OfflineCanvas) =>
  `/workspace/${workspaceId}/project/${projectId}`;
