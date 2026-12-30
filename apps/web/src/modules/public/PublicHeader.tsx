"use client";

import Link from "next/link";
import { ArrowLeft, Globe } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { TraceLogo } from "@/modules/auth/TraceLogo";

interface PublicHeaderProps {
  workspaceName: string;
  backHref?: string;
  backLabel?: string;
  title?: string;
  badge?: string;
}

export function PublicHeader({
  workspaceName,
  backHref,
  backLabel,
  title,
  badge,
}: PublicHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--ink)]/20 bg-[var(--paper-cream)]/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-[var(--ink)]"
            aria-label="Trace home"
          >
            <TraceLogo size={24} />
          </Link>

          <span
            className="h-5 w-px shrink-0 bg-[var(--ink)]/20"
            aria-hidden="true"
          />

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="paper-box paper-box--sm paper-box--purple inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-bold uppercase whitespace-nowrap">
              <Globe className="h-2.5 w-2.5 stroke-[2.2]" />
              Public
            </span>
            <p className="font-notebook-title truncate text-base font-bold text-[var(--ink)] sm:text-lg">
              From {workspaceName}
            </p>
            {title && (
              <>
                <span
                  className="font-mono text-xs text-[var(--ink-faint)]"
                  aria-hidden="true"
                >
                  /
                </span>
                <span className="truncate font-mono text-xs font-bold text-[var(--ink-mute)]">
                  {title}
                </span>
              </>
            )}
            {badge && (
              <span className="paper-box paper-box--sm paper-box--notepad px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                {badge}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {backHref && (
            <Link
              href={backHref}
              className="paper-btn paper-btn--white paper-btn--shadow inline-flex h-8 items-center gap-1.5 px-3 font-mono text-xs font-bold text-[var(--ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>{backLabel ?? "Back to project"}</span>
            </Link>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
