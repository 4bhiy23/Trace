"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Folder, Lock, Search, X } from "lucide-react";
import type { CanvasType } from "@trace/shared";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { publicFileHref } from "@/modules/canvas/canvas-api";
import { FilesTable } from "@/modules/workspace/FilesTable";
import { RoughBox } from "@/modules/workspace/RoughBox";
import type { SortDirection, SortField } from "@/modules/workspace/types";
import { publicApi } from "./public-api";
import { PublicHeader } from "./PublicHeader";

const TYPE_LABELS: Record<CanvasType, string> = {
  markdown: "Markdown",
  dbml: "DBML",
  architecture: "Architecture",
  flow: "Flow",
  uml: "UML",
};

export function PublicProjectView({ projectId }: { projectId: string }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<CanvasType | "all">("all");
  const [sortField, setSortField] = useState<SortField>("edited");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["public-project", projectId],
    queryFn: ({ signal }) => publicApi.getProject(projectId, signal),
    staleTime: 0,
    refetchOnMount: "always",
    retry: false,
  });

  const canvases = useMemo(() => data?.canvases ?? [], [data?.canvases]);

  const typeCounts = useMemo(() => {
    const counts = new Map<CanvasType, number>();
    for (const canvas of canvases) {
      counts.set(canvas.type, (counts.get(canvas.type) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [canvases]);

  const filteredCanvases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return canvases
      .filter((file) => {
        if (typeFilter !== "all" && file.type !== typeFilter) return false;
        if (!query) return true;
        return (
          file.name.toLowerCase().includes(query) ||
          file.type.toLowerCase().includes(query) ||
          (file.subtype?.toLowerCase().includes(query) ?? false)
        );
      })
      .sort((a, b) => {
        const diff = {
          name: () => a.name.localeCompare(b.name),
          type: () => a.type.localeCompare(b.type),
          created: () => Date.parse(a.createdAt) - Date.parse(b.createdAt),
          edited: () => Date.parse(a.updatedAt) - Date.parse(b.updatedAt),
        }[sortField]();
        return sortDirection === "asc" ? diff : -diff;
      });
  }, [canvases, searchQuery, typeFilter, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection(field === "name" || field === "type" ? "asc" : "desc");
    }
  };

  if (isPending) {
    return (
      <main className="grid-paper flex min-h-dvh items-center justify-center p-6">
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
      <main className="grid-paper flex min-h-dvh items-center justify-center p-4 sm:p-6">
        <RoughBox
          seed={17}
          fill="var(--paper-sheet)"
          rings="none"
          className="w-full max-w-md"
          bodyClassName="p-6 text-center sm:p-8"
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
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {!isNotFound && (
              <button
                type="button"
                onClick={() => void refetch()}
                className="paper-btn paper-btn--lime paper-btn--shadow h-9 px-4 font-mono text-xs font-bold uppercase"
              >
                Retry
              </button>
            )}
            <Link
              href="/"
              className="paper-btn paper-btn--white paper-btn--shadow h-9 px-4 font-mono text-xs font-bold uppercase"
            >
              Go to Trace
            </Link>
          </div>
        </RoughBox>
      </main>
    );
  }

  const hasActiveFilters = searchQuery.trim() !== "" || typeFilter !== "all";

  return (
    <div className="grid-paper flex min-h-dvh flex-col">
      <PublicHeader workspaceName={data.workspaceName} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6">
          <RoughBox
            seed={9}
            fill="var(--paper-sheet)"
            amp={1.45}
            rings="none"
            shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
            bodyClassName="flex flex-col gap-3 px-4 pt-4 pb-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pt-5 sm:pb-6"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="paper-box paper-box--sm paper-box--lime flex h-10 w-10 shrink-0 items-center justify-center">
                <Folder className="h-5 w-5 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <h1 className="font-notebook-title truncate text-3xl leading-[1.08] font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
                  {data.project.name}
                </h1>
                <p className="font-mono text-xs text-[var(--ink-mute)]">
                  {canvases.length}{" "}
                  {canvases.length === 1 ? "canvas" : "canvases"} · Read only
                </p>
              </div>
            </div>

            {typeCounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {typeCounts.map(([type, count]) => (
                  <span
                    key={type}
                    className="paper-box paper-box--sm paper-box--cream px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[var(--ink-mute)]"
                  >
                    {count} {TYPE_LABELS[type]}
                  </span>
                ))}
              </div>
            )}
          </RoughBox>
        </div>

        {canvases.length > 1 && (
          <div className="mb-5 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="paper-input-wrap relative flex h-9 w-full items-center px-3 sm:max-w-xs">
                <Search className="pointer-events-none mr-2 h-4 w-4 shrink-0 stroke-[2.2] text-[var(--ink)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search canvases…"
                  aria-label="Search canvases in this project"
                  className="w-full border-none bg-transparent font-mono text-base font-medium text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] sm:text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="ml-1 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center text-[var(--ink-mute)] hover:text-[var(--ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div
                className="flex flex-wrap items-center gap-1 font-mono text-[11px]"
                role="group"
                aria-label="Sort canvases"
              >
                <span className="mr-1 text-[var(--ink-faint)]">Sort:</span>
                {(
                  [
                    { id: "edited", label: "Edited" },
                    { id: "name", label: "Name" },
                    { id: "type", label: "Type" },
                  ] as { id: SortField; label: string }[]
                ).map((opt) => {
                  const active = sortField === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSort(opt.id)}
                      className={
                        active
                          ? "paper-box paper-box--sm paper-box--cream cursor-pointer px-2 py-0.5 font-bold text-[var(--ink)]"
                          : "cursor-pointer px-1.5 py-0.5 text-[var(--ink-mute)] hover:text-[var(--ink)]"
                      }
                    >
                      {opt.label}
                      {active && (
                        <span className="ml-1">
                          {sortDirection === "asc" ? "↑" : "↓"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {typeCounts.length > 1 && (
              <div
                role="tablist"
                aria-label="Filter by canvas type"
                className="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={typeFilter === "all"}
                  onClick={() => setTypeFilter("all")}
                  className={cn(
                    "paper-btn h-7.5 shrink-0 px-2.5 font-mono text-[11px] font-bold whitespace-nowrap",
                    typeFilter === "all"
                      ? "paper-btn--lime paper-btn--shadow"
                      : "paper-btn--white",
                  )}
                >
                  All ({canvases.length})
                </button>
                {typeCounts.map(([type, count]) => {
                  const active = typeFilter === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTypeFilter(type)}
                      className={cn(
                        "paper-btn h-7.5 shrink-0 px-2.5 font-mono text-[11px] font-bold whitespace-nowrap",
                        active
                          ? "paper-btn--lime paper-btn--shadow"
                          : "paper-btn--white",
                      )}
                    >
                      {TYPE_LABELS[type]} ({count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {hasActiveFilters && filteredCanvases.length === 0 ? (
          <RoughBox
            seed={13}
            fill="var(--paper-sheet)"
            amp={1.45}
            rings="none"
            shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
            className="w-full"
            bodyClassName="px-6 py-12 text-center"
          >
            <p className="font-notebook-title text-xl font-bold text-[var(--ink)]">
              No matching canvases
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--ink-mute)]">
              Try a different search term or clear your active filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setTypeFilter("all");
              }}
              className="paper-btn paper-btn--lime paper-btn--shadow mt-4 h-8.5 px-4 font-mono text-xs font-bold uppercase"
            >
              Clear filters
            </button>
          </RoughBox>
        ) : (
          <FilesTable
            files={filteredCanvases}
            readOnly
            getCanvasHref={publicFileHref}
          />
        )}
      </main>

      <footer className="ink-divider-top bg-[var(--paper-cream)] pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 font-mono text-[11px] text-[var(--ink-mute)] sm:px-6">
          <span>Shared publicly via Trace · Read-only</span>
          <Link
            href="/"
            className="font-bold text-[var(--ink)] hover:underline"
          >
            Create your own workspace →
          </Link>
        </div>
      </footer>
    </div>
  );
}
