"use client";

import React, { useRef, useEffect } from "react";
import { Search } from "lucide-react";
import { FilterTab } from "./types";
import { cn } from "@/lib/utils";

interface WorkspaceHeaderProps {
  currentTab: FilterTab;
  onSelectTab: (tab: FilterTab) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function WorkspaceHeader({
  currentTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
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
    <header className="ink-divider-bottom flex h-14 shrink-0 flex-wrap items-center justify-between gap-3 bg-[var(--paper-cream)] px-6 transition-colors duration-200 select-none grid-paper">
      <div
        className="flex items-center gap-2.5"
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
                "paper-btn h-8 px-3.5 font-mono text-xs font-bold tracking-wide",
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

      <div className="paper-input-wrap relative flex h-8.5 w-64 items-center px-3 transition-all sm:w-80 md:w-[340px]">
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
        <div className="ml-1.5 flex shrink-0 items-center">
          <kbd className="paper-box paper-box--sm paper-box--cream pointer-events-none px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold text-[var(--ink-mute)]">
            ⌘K
          </kbd>
        </div>
      </div>
    </header>
  );
}
