"use client";

import React from "react";
import { Plus } from "lucide-react";
import { RoughBox } from "./RoughBox";

interface CreateBlankCardProps {
  onClick: () => void;
  title?: string;
  subtitle?: string;
  actionLabel?: string;
}

export function CreateBlankCard({
  onClick,
  title = "New project",
  subtitle = "Group related canvases and manage editor access.",
  actionLabel = "New Project",
}: CreateBlankCardProps) {
  return (
    <div className="pt-1 select-none">
      <RoughBox
        seed={5}
        fill="var(--paper-notepad)"
        amp={1.35}
        rings="none"
        tape="none"
        ruled={false}
        tilt={0}
        shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
        className="w-full"
      >
        <div className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div className="min-w-0">
            <h2 className="font-notebook-title text-lg leading-snug font-bold text-[var(--ink)] sm:text-xl">
              {title}
            </h2>
            <p className="mt-0.5 font-mono text-xs text-[var(--ink-mute)]">
              {subtitle}
            </p>
          </div>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onClick}
              className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-9 px-4 font-mono text-xs font-bold uppercase tracking-wider"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
              <span>{actionLabel}</span>
            </button>
          </div>
        </div>
      </RoughBox>
    </div>
  );
}
