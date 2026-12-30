"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Boxes,
  Check,
  Database,
  FileText,
  Layers,
  Link2,
  Workflow,
} from "lucide-react";
import type { CanvasType } from "@trace/shared";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { TraceLogo } from "@/modules/auth/TraceLogo";

const CANVAS_ICONS: Record<CanvasType, typeof FileText> = {
  markdown: FileText,
  dbml: Database,
  architecture: Layers,
  flow: Workflow,
  uml: Boxes,
};

interface PublicHeaderProps {
  backHref?: string;
  backLabel?: string;
  title?: string;
  canvasType?: CanvasType;
}

export function PublicHeader({
  backHref,
  backLabel,
  title,
  canvasType,
}: PublicHeaderProps) {
  const TitleIcon = canvasType ? CANVAS_ICONS[canvasType] : null;
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <header className="ink-divider-bottom sticky top-0 z-30 bg-[var(--paper-cream)]/95 backdrop-blur-xs">
      <div className="grid h-14 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 sm:grid-cols-[1fr_minmax(0,auto)_1fr] sm:px-6">
        <div className="flex min-w-0 items-center justify-self-start">
          {backHref ? (
            <Link
              href={backHref}
              aria-label={
                backLabel ? `Back to ${backLabel}` : "Back to project"
              }
              title={backLabel ? `Back to ${backLabel}` : "Back to project"}
              className="paper-btn paper-btn--white paper-btn--shadow inline-flex h-9 w-9 shrink-0 items-center justify-center p-0 font-mono text-xs font-bold text-[var(--ink)] sm:h-8 sm:w-auto sm:gap-1.5 sm:px-3"
            >
              <ArrowLeft className="h-4 w-4 shrink-0 stroke-[2.2] sm:h-3.5 sm:w-3.5" />
              <span className="hidden max-w-[160px] truncate uppercase sm:inline">
                {backLabel ?? "Project"}
              </span>
            </Link>
          ) : (
            <Link
              href="/"
              className="inline-flex shrink-0 items-center text-[var(--ink)] transition-opacity hover:opacity-80"
              aria-label="Trace home"
            >
              <TraceLogo size={30} className="dark:invert" />
            </Link>
          )}
        </div>

        <div className="min-w-0 max-w-full justify-self-center">
          {title && (
            <h1 className="font-notebook-title flex items-center justify-center gap-2 text-base leading-tight font-bold text-[var(--ink)] sm:text-lg">
              {TitleIcon && (
                <TitleIcon size={17} aria-hidden="true" className="shrink-0" />
              )}
              <span className="truncate">{title}</span>
            </h1>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 justify-self-end">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            aria-label={copied ? "Link copied" : "Copy public link"}
            title={copied ? "Link copied" : "Copy public link"}
            className="paper-btn paper-btn--white paper-btn--shadow inline-flex h-9 w-9 items-center justify-center p-0 font-mono text-xs font-bold text-[var(--ink)] sm:h-8 sm:w-auto sm:gap-1.5 sm:px-2.5"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 stroke-[2.4] text-[#48601c] dark:text-[#e9ffa3]" />
            ) : (
              <Link2 className="h-3.5 w-3.5 stroke-[2.2]" />
            )}
            <span className="hidden sm:inline">
              {copied ? "Copied" : "Share"}
            </span>
          </button>
          <ThemeToggle
            aria-label="Toggle color theme"
            className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 items-center justify-center p-0 sm:h-8 sm:w-8"
          />
        </div>
      </div>
    </header>
  );
}
