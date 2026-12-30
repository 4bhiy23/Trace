"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Globe, Link2 } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { TraceLogo } from "@/modules/auth/TraceLogo";
import { cn } from "@/lib/utils";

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
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2.5 px-3 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          {/* On mobile canvas views with a back link, prioritize the back button over the logo */}
          <Link
            href="/"
            className={cn(
              "shrink-0 items-center text-[var(--ink)] transition-opacity hover:opacity-80",
              backHref ? "hidden sm:flex" : "flex",
            )}
            aria-label="Trace home"
          >
            <TraceLogo size={22} className="dark:invert" />
          </Link>

          {backHref && (
            <Link
              href={backHref}
              aria-label={
                backLabel ? `Back to ${backLabel}` : "Back to project"
              }
              title={backLabel ? `Back to ${backLabel}` : "Back to project"}
              className="paper-btn paper-btn--white paper-btn--shadow inline-flex h-9 w-9 shrink-0 items-center justify-center p-0 font-mono text-xs font-bold text-[var(--ink)] sm:h-8 sm:w-auto sm:gap-1.5 sm:px-2.5"
            >
              <ArrowLeft className="h-4 w-4 shrink-0 stroke-[2.2] sm:h-3.5 sm:w-3.5" />
              <span className="hidden max-w-[160px] truncate sm:inline">
                {backLabel ?? "Project"}
              </span>
            </Link>
          )}

          <span
            className={cn(
              "h-5 w-px shrink-0 bg-[var(--ink)]/20",
              backHref ? "hidden sm:block" : "block",
            )}
            aria-hidden="true"
          />

          {title ? (
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-2">
                <h1 className="font-notebook-title truncate text-[15px] leading-tight font-bold text-[var(--ink)] sm:text-base">
                  {title}
                </h1>
                {badge && (
                  <span className="paper-box paper-box--sm paper-box--notepad hidden shrink-0 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase sm:inline-flex">
                    {badge}
                  </span>
                )}
              </div>
              <p className="flex items-center gap-1 truncate font-mono text-[10.5px] text-[var(--ink-mute)]">
                <Globe className="hidden h-2.5 w-2.5 shrink-0 stroke-[2.2] sm:inline" />
                <span className="truncate">
                  <span className="hidden sm:inline">Public · </span>
                  {workspaceName}
                </span>
              </p>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2">
              <span className="paper-box paper-box--sm paper-box--purple hidden shrink-0 items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-bold uppercase whitespace-nowrap sm:inline-flex">
                <Globe className="h-2.5 w-2.5 stroke-[2.2]" />
                Public
              </span>
              <p className="font-notebook-title truncate text-[15px] font-bold text-[var(--ink)] sm:text-base">
                <span className="hidden sm:inline">From </span>
                {workspaceName}
              </p>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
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
