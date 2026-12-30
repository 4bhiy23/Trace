"use client";

import React, { useRef, useEffect } from "react";
import { Menu, Search } from "lucide-react";
import { FilterTab } from "./types";
import { cn } from "@/lib/utils";

interface WorkspaceHeaderProps {
  currentTab: FilterTab;
  onSelectTab: (tab: FilterTab) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenMobileNav?: () => void;
}

export function WorkspaceHeader({
  currentTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  onOpenMobileNav,
}: WorkspaceHeaderProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;

      // ⌘K / Ctrl+K focuses search
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.code === "KeyK"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: "All" },
    { id: "recents", label: "Recents" },
    { id: "created-by-me", label: "Created by Me" },
  ];

  return (
    <header className="ink-divider-bottom flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2.5 bg-[var(--paper-cream)] px-4 py-2.5 transition-colors duration-200 select-none grid-paper sm:px-6 lg:h-14 lg:flex-nowrap lg:py-0">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="paper-btn paper-btn--white paper-btn--shadow flex h-8.5 w-8.5 shrink-0 items-center justify-center p-0 lg:hidden"
          >
            <Menu className="h-4 w-4 stroke-[2.2]" />
          </button>
        )}

        <div
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto py-0.5 sm:gap-2.5"
          role="tablist"
          aria-label="Filter files"
          onKeyDown={(e) => {
            if (
              e.key !== "ArrowRight" &&
              e.key !== "ArrowLeft" &&
              e.key !== "Home" &&
              e.key !== "End"
            ) {
              return;
            }
            e.preventDefault();
            const currentIndex = Math.max(
              0,
              tabs.findIndex((t) => t.id === currentTab),
            );
            let nextIndex = currentIndex;
            if (e.key === "ArrowRight") {
              nextIndex = (currentIndex + 1) % tabs.length;
            } else if (e.key === "ArrowLeft") {
              nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
            } else if (e.key === "Home") {
              nextIndex = 0;
            } else if (e.key === "End") {
              nextIndex = tabs.length - 1;
            }
            const nextTab = tabs[nextIndex];
            if (nextTab) {
              onSelectTab(nextTab.id);
              const buttons =
                e.currentTarget.querySelectorAll<HTMLButtonElement>(
                  '[role="tab"]',
                );
              buttons[nextIndex]?.focus();
            }
          }}
        >
          {tabs.map((tab) => {
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                onClick={() => onSelectTab(tab.id)}
                className={cn(
                  "paper-btn h-8 shrink-0 px-2.5 font-mono text-xs font-bold tracking-wide whitespace-nowrap sm:px-3.5",
                  isActive
                    ? "paper-btn--lime paper-btn--shadow paper-btn--fold"
                    : "paper-btn--white",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="paper-input-wrap relative flex h-8.5 w-full items-center px-3 transition-all sm:w-72 md:w-[320px] lg:w-[340px]">
        <Search className="pointer-events-none mr-2.5 h-4 w-4 shrink-0 stroke-[2.2] text-[var(--ink)]" />
        <input
          ref={searchInputRef}
          type="text"
          aria-label="Search projects and canvases"
          placeholder="Search canvases..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              if (searchQuery) {
                onSearchChange("");
              } else {
                searchInputRef.current?.blur();
              }
            } else if (e.key === "ArrowDown") {
              const firstCard = document.querySelector<HTMLElement>(
                '[data-nav-grid] [data-nav-item][tabindex="0"], [data-nav-grid] [data-nav-item]',
              );
              if (firstCard) {
                e.preventDefault();
                firstCard.focus();
              }
            }
          }}
          className="w-full border-none bg-transparent font-mono text-xs font-medium text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)]"
        />
        <div className="ml-1.5 hidden shrink-0 items-center sm:flex">
          <kbd className="paper-box paper-box--sm paper-box--cream pointer-events-none px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold text-[var(--ink-mute)]">
            ⌘K
          </kbd>
        </div>
      </div>
    </header>
  );
}
