"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Lock, Search, X } from "lucide-react";
import type { CanvasType } from "@trace/shared";
import { ApiClientError } from "@/lib/api-client";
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
      <PublicHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-3 pb-8 sm:px-6 sm:pt-4 sm:pb-10">
        <div className="mb-5">
          <RoughBox
            seed={9}
            fill="var(--paper-sheet)"
            amp={1.35}
            rings="none"
            shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
            className="w-full"
          >
            <svg
              viewBox="0 0 96 96"
              width="104"
              height="104"
              role="img"
              aria-label="Public project"
              className="pointer-events-none absolute -top-[13px] -right-[13px] z-20 overflow-visible select-none drop-shadow-[0_2px_0_rgba(17,17,17,0.16)]"
            >
              <path
                d="M 14 7 L 14 16 L 23 16 Z"
                fill="#9b77e0"
                stroke="#111111"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M 89 82 L 80 82 L 80 73 Z"
                fill="#9b77e0"
                stroke="#111111"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M 14 7 L 44 7 L 89 52 L 89 82 Z"
                fill="#d3b8fc"
                stroke="#111111"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <text
                x="59"
                y="37"
                textAnchor="middle"
                dominantBaseline="central"
                transform="rotate(45 59 37)"
                fill="#111111"
                className="font-mono text-[10.5px] font-bold uppercase tracking-[0.14em]"
              >
                PUBLIC
              </text>
            </svg>
            <div className="px-5 py-6 sm:px-7 sm:py-7">
              <h1 className="font-notebook-title truncate pr-10 text-3xl leading-[1.08] font-bold tracking-tight text-[var(--ink)] sm:text-4xl md:text-[2.75rem]">
                {data.project.name}
              </h1>
            </div>
          </RoughBox>
        </div>

        <div className="mb-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex shrink-0 items-baseline gap-2">
              <h2 className="font-notebook-title text-lg font-bold text-[var(--ink)]">
                Canvases
              </h2>
              <span className="font-mono text-xs text-[var(--ink-mute)] tabular-nums">
                ({filteredCanvases.length})
              </span>
            </div>

            <div className="hidden min-w-6 flex-1 border-t border-[var(--ink)]/15 sm:block" />

            {canvases.length > 1 && (
              <div className="flex w-full items-center gap-2 sm:w-auto">
                {/* Search bar on the left */}
                <div className="paper-input-wrap relative flex h-8 min-w-0 flex-1 items-center px-2.5 sm:w-64 sm:flex-none">
                  <Search className="pointer-events-none mr-1.5 h-3.5 w-3.5 shrink-0 stroke-[2.2] text-[var(--ink-mute)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search canvases…"
                    aria-label="Search canvases in this project"
                    className="w-full min-w-0 border-none bg-transparent font-mono text-xs font-medium text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="ml-1 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center text-[var(--ink-mute)] hover:text-[var(--ink)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Type dropdown */}
                {typeCounts.length > 1 && (
                  <div className="paper-box paper-box--sm paper-box--white flex h-8 shrink-0 items-center px-1.5 sm:px-2">
                    <select
                      aria-label="Filter by canvas type"
                      value={typeFilter}
                      onChange={(e) =>
                        setTypeFilter(e.target.value as CanvasType | "all")
                      }
                      className="max-w-[78px] cursor-pointer truncate bg-transparent font-mono text-[11px] font-bold text-[var(--ink)] outline-none sm:max-w-none"
                    >
                      <option value="all">All types</option>
                      {typeCounts.map(([type, count]) => (
                        <option key={type} value={type}>
                          {TYPE_LABELS[type]} ({count})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Sort dropdown */}
                <div className="paper-box paper-box--sm paper-box--white flex h-8 shrink-0 items-center px-1.5 sm:px-2">
                  <select
                    aria-label="Sort canvases"
                    value={sortField}
                    onChange={(e) => {
                      const next = e.target.value as SortField;
                      setSortField(next);
                      setSortDirection(
                        next === "name" || next === "type" ? "asc" : "desc",
                      );
                    }}
                    className="max-w-[66px] cursor-pointer truncate bg-transparent font-mono text-[11px] font-bold text-[var(--ink)] outline-none sm:max-w-none"
                  >
                    <option value="edited">Edited</option>
                    <option value="name">Name</option>
                    <option value="type">Type</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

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
