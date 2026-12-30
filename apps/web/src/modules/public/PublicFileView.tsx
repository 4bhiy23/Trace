"use client";

import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { ApiClientError } from "@/lib/api-client";
import { publicProjectHref } from "@/modules/canvas/canvas-api";
import canvasStyles from "@/modules/canvas/CanvasView.module.css";
import { RoughBox } from "@/modules/workspace/RoughBox";
import { publicApi } from "./public-api";
import { PublicHeader } from "./PublicHeader";

const PublicCanvasRenderer = dynamic(
  () =>
    import("./PublicCanvasRenderer").then(
      (module) => module.PublicCanvasRenderer,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center p-6">
        <p
          role="status"
          className="paper-box paper-box--white px-5 py-3 font-mono text-xs font-bold text-[var(--ink)]"
        >
          Rendering file…
        </p>
      </div>
    ),
  },
);

export function PublicFileView({ canvasId }: { canvasId: string }) {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["public-canvas", canvasId],
    queryFn: ({ signal }) => publicApi.getCanvas(canvasId, signal),
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  if (isPending) {
    return (
      <main className="grid-paper flex min-h-screen items-center justify-center p-6">
        <p
          role="status"
          className="paper-box paper-box--white paper-box--shadow px-5 py-3 font-mono text-xs font-bold text-[var(--ink)]"
        >
          Loading public file…
        </p>
      </main>
    );
  }

  if (isError || !data) {
    const isNotFound =
      error instanceof ApiClientError &&
      (error.status === 404 || error.status === 400);
    return (
      <main className="grid-paper flex min-h-screen items-center justify-center p-6">
        <RoughBox
          seed={19}
          fill="var(--paper-sheet)"
          rings="none"
          className="w-full max-w-md"
          bodyClassName="p-8 text-center"
        >
          <Lock className="mx-auto mb-3 h-7 w-7 stroke-[1.8] text-[var(--ink-mute)]" />
          <h1 className="font-notebook-title text-2xl font-bold text-[var(--ink)]">
            {isNotFound ? "This file isn't public" : "Could not load file"}
          </h1>
          <p className="mt-2 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
            {isNotFound
              ? "The link may have been made private, archived, or removed."
              : "Please check your connection and try refreshing the page."}
          </p>
          {!isNotFound && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="paper-btn paper-btn--lime paper-btn--shadow mt-5 h-9 px-4 font-mono text-xs font-bold uppercase"
            >
              Retry
            </button>
          )}
        </RoughBox>
      </main>
    );
  }

  const badge =
    data.canvas.type === "uml" && data.canvas.subtype === "sequence"
      ? "SEQUENCE"
      : data.canvas.type.toUpperCase();

  return (
    <div className={`grid-paper ${canvasStyles.canvas}`}>
      <PublicHeader
        workspaceName={data.workspaceName}
        title={data.canvas.name}
        badge={badge}
        backHref={
          data.isProjectPublic
            ? publicProjectHref(data.canvas.projectId)
            : undefined
        }
        backLabel={data.projectName}
      />

      <main>
        <PublicCanvasRenderer canvas={data.canvas} />
      </main>
    </div>
  );
}
