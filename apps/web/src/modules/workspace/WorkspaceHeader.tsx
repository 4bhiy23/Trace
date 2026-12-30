"use client";

import React, { useRef, useEffect } from "react";
import { Menu, Search, X } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { TraceLogo } from "@/modules/auth/TraceLogo";
import { FilterTab } from "./types";
import { cn } from "@/lib/utils";

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "recents", label: "Recents" },
  { id: "created-by-me", label: "Created by Me" },
];

interface WorkspaceHeaderProps {
  title?: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenMobileNav?: () => void;
  onLogoClick?: () => void;
}

export function WorkspaceHeader({
  title,
  searchQuery,
  onSearchChange,
  onOpenMobileNav,
  onLogoClick,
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

  return (
    <header className="ink-divider-bottom grid-paper flex h-14 shrink-0 items-center justify-between gap-2.5 bg-[var(--paper-cream)] px-3 transition-colors duration-200 select-none sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5 lg:flex-1">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 shrink-0 items-center justify-center p-0 sm:h-8 sm:w-8 lg:hidden"
          >
            <Menu className="h-4 w-4 stroke-[2.2]" />
          </button>
        )}

        {title && (
          <p className="font-notebook-title hidden truncate text-base font-bold text-[var(--ink)] lg:block">
            {title}
          </p>
        )}
      </div>

      {/* Centered Trace logo on mobile/tablet (replaces search bar) */}
      <button
        type="button"
        onClick={onLogoClick}
        aria-label="Trace home"
        className="flex cursor-pointer items-center transition-opacity hover:opacity-80 focus:outline-none active:opacity-60 lg:hidden"
      >
        <TraceLogo size={24} className="dark:invert" />
      </button>

      <div className="flex shrink-0 items-center justify-end gap-2">
        <div className="paper-input-wrap relative hidden h-8.5 w-[320px] items-center px-3 transition-all lg:flex">
          <Search className="pointer-events-none mr-2 h-4 w-4 shrink-0 stroke-[2.2] text-[var(--ink)]" />
          <input
            ref={searchInputRef}
            type="text"
            aria-label="Search projects and canvases"
            placeholder="Search…"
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
            className="w-full min-w-0 border-none bg-transparent font-mono text-xs font-medium text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="ml-1 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center text-[var(--ink-mute)] hover:text-[var(--ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <div className="ml-1.5 flex shrink-0 items-center">
              <kbd className="paper-box paper-box--sm paper-box--cream pointer-events-none px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold text-[var(--ink-mute)]">
                ⌘K
              </kbd>
            </div>
          )}
        </div>

        <ThemeToggle
          aria-label="Toggle color theme"
          className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 shrink-0 items-center justify-center p-0 sm:h-8 sm:w-8"
        />
      </div>
    </header>
  );
}

export function WorkspaceFilterTabs({
  currentTab,
  onSelectTab,
}: {
  currentTab: FilterTab;
  onSelectTab: (tab: FilterTab) => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-2 select-none"
      role="tablist"
      aria-label="Filter items"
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
          FILTER_TABS.findIndex((t) => t.id === currentTab),
        );
        let nextIndex = currentIndex;
        if (e.key === "ArrowRight") {
          nextIndex = (currentIndex + 1) % FILTER_TABS.length;
        } else if (e.key === "ArrowLeft") {
          nextIndex =
            (currentIndex - 1 + FILTER_TABS.length) % FILTER_TABS.length;
        } else if (e.key === "Home") {
          nextIndex = 0;
        } else if (e.key === "End") {
          nextIndex = FILTER_TABS.length - 1;
        }
        const nextTab = FILTER_TABS[nextIndex];
        if (nextTab) {
          onSelectTab(nextTab.id);
          const buttons =
            e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
          buttons[nextIndex]?.focus();
        }
      }}
    >
      {FILTER_TABS.map((tab) => {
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
              "paper-btn h-7.5 shrink-0 px-2.5 font-mono text-[11px] font-bold tracking-wide whitespace-nowrap sm:h-8 sm:px-3.5 sm:text-xs",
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
  );
}
