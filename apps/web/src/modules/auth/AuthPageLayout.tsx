"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { AuthCard } from "./AuthCard";
import { TraceLogo } from "./TraceLogo";
import { ThemeToggle } from "./ThemeToggle";
import { RoughBox } from "@/modules/workspace/RoughBox";

interface AuthPageLayoutProps {
  initialMode?: "sign-in" | "sign-up";
}

export function AuthPageLayout({
  initialMode = "sign-up",
}: AuthPageLayoutProps) {
  const [mode, setMode] = useState<"sign-in" | "sign-up">(initialMode);

  const handleModeChange = (nextMode: "sign-in" | "sign-up") => {
    setMode(nextMode);
    if (typeof window !== "undefined") {
      const targetPath = nextMode === "sign-in" ? "/login" : "/signup";
      const nextUrl = `${targetPath}${window.location.search}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState(null, "", nextUrl);
      }
    }
  };

  return (
    <div className="grid-paper flex min-h-screen w-full flex-col text-[var(--ink)] selection:bg-[#e9ffa3] selection:text-[#111111]">
      {/* Top Studio Bar */}
      <header className="ink-divider-bottom grid-paper shrink-0 bg-[var(--paper-cream)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2.5 px-4 sm:gap-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]"
              aria-label="Trace home"
            >
              <TraceLogo size={25} className="dark:invert" />
            </Link>
            <span
              aria-hidden="true"
              className="hidden text-[var(--ink-faint)] sm:inline"
            >
              /
            </span>
            <Link
              href="/"
              className="hidden items-center gap-1 font-mono text-xs font-semibold text-[var(--ink-mute)] transition-colors hover:text-[var(--ink)] hover:underline sm:inline-flex"
            >
              <ArrowLeft className="h-3 w-3 stroke-[2.3]" />
              <span>Overview</span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle
              aria-label="Toggle color theme"
              className="paper-btn paper-btn--white flex h-8 w-8 items-center justify-center p-0"
            />
            <button
              type="button"
              onClick={() =>
                handleModeChange(mode === "sign-up" ? "sign-in" : "sign-up")
              }
              className="paper-btn paper-btn--white h-8 px-3 text-xs uppercase tracking-wider"
            >
              {mode === "sign-up" ? "Sign in" : "Create account"}
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column Studio Desk */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-5 py-8 sm:px-8 lg:py-12">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Editorial & Product Specimen Column */}
          <section
            aria-label="Workspace overview"
            className="order-2 space-y-6 lg:order-1 lg:col-span-6"
          >
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-mute)]">
                <span className="paper-box paper-box--sm paper-box--lime px-2 py-0.5 text-[10px]">
                  NOTEBOOK STUDIO
                </span>
                <span>Docs &amp; diagrams in lockstep</span>
              </div>

              <h1 className="font-notebook-title text-3xl leading-[1.08] font-bold tracking-tight text-[var(--ink)] sm:text-4xl">
                {mode === "sign-in"
                  ? "Pick up right where your draft left off."
                  : "One notebook for specs, schemas, and architecture."}
              </h1>

              <p className="max-w-md font-mono text-xs leading-relaxed text-[var(--ink-mute)] sm:text-[13px]">
                {mode === "sign-in"
                  ? "Open your personal or shared workspaces, follow live collaborator cursors, and save immutable canvas snapshots."
                  : "Every account comes with a private default workspace and full support for Markdown, UML, Flowcharts, Architecture, and DBML."}
              </p>
            </div>

            {/* Grounded Product Specimen Card (replaces generic clipart) */}
            <RoughBox
              seed={23}
              fill="var(--paper-sheet)"
              rings="none"
              tape="none"
              bodyClassName="p-4"
            >
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-dashed border-[var(--ink)]/20 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="paper-box paper-box--sm paper-box--peach px-2 py-0.5 font-mono text-[9.5px] font-bold">
                    DBML
                  </span>
                  <span className="font-notebook-title text-sm font-bold text-[var(--ink)]">
                    billing-ledger.dbml
                  </span>
                </div>
                <span className="font-mono text-[10.5px] text-[var(--ink-mute)]">
                  v4 · 2 in room
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="canvas-pane bg-[var(--paper-cream)] p-2.5 font-mono text-[10.5px] leading-5 sm:col-span-5">
                  <div className="text-[var(--ink-mute)]">
                    1 Table invoices &#123;
                  </div>
                  <div className="bg-[#e9ffa3]/45 px-1 font-bold text-[#111111] dark:bg-[#e9ffa3]/25 dark:text-[var(--ink)]">
                    2 id uuid [pk]
                  </div>
                  <div className="text-[var(--ink)]">3 org_id uuid</div>
                  <div className="text-[var(--ink)]">4 total_cents int</div>
                  <div className="text-[var(--ink-mute)]">5 &#125;</div>
                </div>

                <div className="canvas-pane flex items-center justify-center bg-[var(--paper-sheet)] p-2.5 sm:col-span-7">
                  <svg
                    viewBox="0 0 240 102"
                    className="h-24 w-full text-[var(--ink)]"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="8"
                      y="14"
                      width="92"
                      height="74"
                      rx="2"
                      fill="var(--paper-sheet)"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <rect
                      x="8"
                      y="14"
                      width="92"
                      height="20"
                      fill="#E9FFA3"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <text
                      x="16"
                      y="27"
                      fill="#111111"
                      className="font-mono text-[9.5px] font-bold"
                    >
                      invoices
                    </text>
                    <text
                      x="16"
                      y="49"
                      fill="currentColor"
                      className="font-mono text-[8.5px] font-bold"
                    >
                      PK id · uuid
                    </text>
                    <text
                      x="16"
                      y="65"
                      fill="var(--ink-mute)"
                      className="font-mono text-[8.5px]"
                    >
                      org_id · uuid
                    </text>
                    <text
                      x="16"
                      y="80"
                      fill="var(--ink-mute)"
                      className="font-mono text-[8.5px]"
                    >
                      total_cents
                    </text>

                    <path
                      d="M 100 46 C 122 46, 118 62, 140 62"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx="100"
                      cy="46"
                      r="2.8"
                      fill="#E9FFA3"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                    <circle
                      cx="140"
                      cy="62"
                      r="2.8"
                      fill="#FFC4A3"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />

                    <rect
                      x="140"
                      y="22"
                      width="92"
                      height="66"
                      rx="2"
                      fill="var(--paper-sheet)"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <rect
                      x="140"
                      y="22"
                      width="92"
                      height="20"
                      fill="#FFC4A3"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <text
                      x="148"
                      y="35"
                      fill="#111111"
                      className="font-mono text-[9.5px] font-bold"
                    >
                      orgs
                    </text>
                    <text
                      x="148"
                      y="64"
                      fill="currentColor"
                      className="font-mono text-[8.5px] font-bold"
                    >
                      PK id · uuid
                    </text>
                    <text
                      x="148"
                      y="79"
                      fill="var(--ink-mute)"
                      className="font-mono text-[8.5px]"
                    >
                      slug · text
                    </text>
                  </svg>
                </div>
              </div>
            </RoughBox>

            <ul className="space-y-2 font-mono text-xs text-[var(--ink-mute)]">
              {[
                "Bi-directional code & diagram editing across 5 formats",
                "Real-time Yjs rooms with offline IndexedDB draft cache",
                "Explicit Save snapshots with owner/admin version restore",
              ].map((point) => (
                <li key={point} className="flex items-center gap-2.5">
                  <span className="paper-box paper-box--sm paper-box--lime inline-flex h-5 w-5 shrink-0 items-center justify-center">
                    <Check className="h-3 w-3 stroke-[2.8]" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Right Spiral-Bound Notepad Auth Sheet */}
          <section
            aria-label="Authentication form"
            className="order-1 flex justify-center lg:order-2 lg:col-span-6"
          >
            <AuthCard
              initialMode={initialMode}
              mode={mode}
              onModeChange={handleModeChange}
            />
          </section>
        </div>
      </main>
    </div>
  );
}
