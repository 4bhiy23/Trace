"use client";

import { useQuery } from "@tanstack/react-query";
import { Folder, Lock } from "lucide-react";
import { ApiClientError } from "@/lib/api-client";
import { publicFileHref } from "@/modules/canvas/canvas-api";
import { FilesTable } from "@/modules/workspace/FilesTable";
import { RoughBox } from "@/modules/workspace/RoughBox";
import { publicApi } from "./public-api";
import { PublicHeader } from "./PublicHeader";

export function PublicProjectView({ projectId }: { projectId: string }) {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["public-project", projectId],
    queryFn: ({ signal }) => publicApi.getProject(projectId, signal),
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
          Loading public project…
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
          seed={17}
          fill="var(--paper-sheet)"
          rings="none"
          className="w-full max-w-md"
          bodyClassName="p-8 text-center"
        >
          <Lock className="mx-auto mb-3 h-7 w-7 stroke-[1.8] text-[var(--ink-mute)]" />
          <h1 className="font-notebook-title text-2xl font-bold text-[var(--ink)]">
            {isNotFound
              ? "This project isn't public"
              : "Could not load project"}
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

  return (
    <div className="grid-paper min-h-screen">
      <PublicHeader workspaceName={data.workspaceName} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <RoughBox
            seed={9}
            fill="var(--paper-sheet)"
            amp={1.45}
            rings="none"
            shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
            bodyClassName="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="paper-box paper-box--sm paper-box--lime flex h-10 w-10 shrink-0 items-center justify-center">
                <Folder className="h-5 w-5 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <h1 className="font-notebook-title truncate text-2xl font-bold text-[var(--ink)]">
                  {data.project.name}
                </h1>
                <p className="font-mono text-xs text-[var(--ink-mute)]">
                  {data.canvases.length}{" "}
                  {data.canvases.length === 1 ? "canvas" : "canvases"} · Read
                  only
                </p>
              </div>
            </div>
          </RoughBox>
        </div>

        <FilesTable
          files={data.canvases}
          readOnly
          getCanvasHref={publicFileHref}
        />
      </main>
    </div>
  );
}
