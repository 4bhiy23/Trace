"use client";

import React, { useEffect } from "react";
import { X, HelpCircle, Keyboard } from "lucide-react";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortcuts = [
    {
      key: "W",
      description: "Toggle workspaces switcher menu",
    },
    {
      key: "D / P / C / A",
      description: "Go to Dashboard, Projects, Collaborators, or Archived",
    },
    {
      key: "1 / 2 / 3",
      description: "Switch filter tabs (All, Recents, Created by Me)",
    },
    {
      key: "↑ ↓ ← →",
      description: "Navigate cards (⌘↑ / ⌘↓ jumps to first / last)",
    },
    {
      key: "N / ⌥ N",
      description: "New project (Dashboard) or new canvas (in project)",
    },
    { key: "⇧ P / ⇧ N", description: "Create a new project" },
    {
      key: "⇧ +",
      description: "Invite collaborators (on Collaborators screen)",
    },
    { key: "⌘ K", description: "Focus quick search (↓ jumps to cards)" },
    {
      key: "⌥",
      description: "Open focused project or canvas actions menu",
    },
    { key: "R", description: "Rename focused project or canvas card" },
    { key: "⌘ ⌫", description: "Delete focused canvas card" },
    {
      key: "[ / Esc",
      description: "Return from project view or close dialogs",
    },
    { key: "/ / ?", description: "Toggle keyboard shortcuts reference" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs animate-in fade-in-0 duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        className="relative w-full max-w-[460px] pt-5 select-none animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
          <SpiralBinding seed={7} />
        </div>

        <RoughBox
          seed={15}
          fill="var(--paper-notepad)"
          rings="none"
          ruled={true}
          marginRule={false}
          underSheet={true}
          className="w-full"
          bodyClassName="flex max-h-[calc(100dvh-4rem)] flex-col p-5 pt-10 sm:p-7 sm:pt-11"
        >
          <div className="flex shrink-0 items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="paper-box paper-box--lime paper-box--shadow flex h-12 w-12 shrink-0 items-center justify-center">
                <Keyboard className="h-6 w-6 stroke-[2.2]" />
              </div>

              <div className="min-w-0">
                <div className="mb-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
                  QUICK COMMANDS
                </div>
                <div className="flex items-center">
                  <h2
                    id="shortcuts-modal-title"
                    className="font-notebook-title text-2xl leading-none font-bold tracking-tight text-[var(--ink)]"
                  >
                    Keyboard Shortcuts
                  </h2>
                  <svg
                    width="18"
                    height="16"
                    viewBox="0 0 20 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    className="ml-2 inline-block shrink-0 text-[var(--ink)]"
                    aria-hidden="true"
                  >
                    <path d="M4 14L16 2" />
                  </svg>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="paper-btn paper-btn--white paper-btn--shadow mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center p-0"
            >
              <X className="h-5 w-5 stroke-[2.6]" />
            </button>
          </div>

          <div className="my-4 w-full shrink-0 border-b border-dashed border-[var(--ink)]/35" />

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain pr-1">
            {shortcuts.map((s) => (
              <div
                key={s.key}
                className="paper-box paper-box--white flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <span className="font-notebook-title text-sm font-bold text-[var(--ink)]">
                  {s.description}
                </span>
                <kbd className="paper-box paper-box--sm paper-box--lime paper-box--shadow shrink-0 whitespace-nowrap px-2 py-0.5 font-mono text-[11px] font-bold">
                  {s.key}
                </kbd>
              </div>
            ))}
          </div>

          <div className="mt-5 flex shrink-0 items-center justify-between border-t border-dashed border-[var(--ink)]/35 pt-3 font-mono text-[11px] text-[var(--ink-mute)]">
            <div className="flex items-center gap-1.5">
              <HelpCircle className="h-4 w-4 stroke-[2.2] text-[var(--ink)]" />
              <span className="font-medium text-[var(--ink)]">
                Trace v1.0 • Notebook Edition
              </span>
            </div>
            <span className="font-bold text-[var(--ink)]">
              Docs &amp; Specs ↗
            </span>
          </div>

          <div className="mt-5 flex shrink-0 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 px-6 text-xs uppercase tracking-wider"
            >
              Done
            </button>
          </div>
        </RoughBox>
      </div>
    </div>
  );
}
