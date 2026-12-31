"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { TraceLogo } from "@/modules/auth/TraceLogo";
import { ThemeToggle } from "@/modules/auth/ThemeToggle";
import { cn } from "@/lib/utils";

type FormatKey = "markdown" | "dbml" | "sequence" | "architecture" | "flow";

interface FormatSpecimen {
  key: FormatKey;
  label: string;
  fileName: string;
  previewTitle: string;
  lines: { text: string; group?: string }[];
}

const SPECIMENS: FormatSpecimen[] = [
  {
    key: "markdown",
    label: "Markdown",
    fileName: "checkout-spec.md",
    previewTitle: "Document preview",
    lines: [
      { text: "# Checkout service spec", group: "heading" },
      { text: "" },
      {
        text: "Write technical docs alongside system diagrams.",
        group: "body",
      },
      {
        text: "Organize large specs into nested document tabs.",
        group: "body",
      },
      { text: "" },
      { text: "- [x] Nested document tabs", group: "tasks" },
      { text: "- [x] Offline IndexedDB recovery", group: "tasks" },
      { text: "- [x] Public read-only links", group: "tasks" },
    ],
  },
  {
    key: "dbml",
    label: "DBML",
    fileName: "ledger-schema.dbml",
    previewTitle: "Schema diagram",
    lines: [
      { text: "Table accounts {", group: "accounts" },
      { text: "  id uuid [pk]", group: "accounts" },
      { text: "  workspace_id uuid [not null]", group: "accounts" },
      { text: "  balance_cents bigint [not null]", group: "accounts" },
      { text: "}", group: "accounts" },
      { text: "" },
      { text: "Table transfers {", group: "transfers" },
      { text: "  id uuid [pk]", group: "transfers" },
      { text: "  from_account uuid [not null]", group: "transfers" },
      { text: "  amount_cents bigint [not null]", group: "transfers" },
      { text: "}", group: "transfers" },
      { text: "Ref: transfers.from_account > accounts.id", group: "ref" },
    ],
  },
  {
    key: "sequence",
    label: "Sequence UML",
    fileName: "checkout-auth.uml",
    previewTitle: "Sequence diagram",
    lines: [
      { text: "sequenceDiagram" },
      { text: "  participant Web as Checkout UI", group: "web" },
      { text: "  participant API as Orders API", group: "api" },
      { text: "  participant Ledger as Payment Ledger", group: "ledger" },
      { text: "" },
      { text: "  Web->>API: POST /v1/orders", group: "m1" },
      { text: "  API->>Ledger: ReserveFunds(4800)", group: "m2" },
      { text: "  Ledger-->>API: HoldConfirmed", group: "m3" },
      { text: "  API-->>Web: 201 Created", group: "m4" },
    ],
  },
  {
    key: "architecture",
    label: "Architecture",
    fileName: "edge-routing.arch",
    previewTitle: "Architecture diagram",
    lines: [
      { text: "architecture-beta" },
      { text: "  group vpc(cloud)[Core VPC]", group: "vpc" },
      { text: "  service edge(internet)[Edge Gateway]", group: "edge" },
      { text: "  service api(server)[Canvas API] in vpc", group: "api" },
      { text: "  service pg(database)[PostgreSQL] in vpc", group: "pg" },
      { text: "" },
      { text: "  edge:R --> L:api", group: "edge" },
      { text: "  api:R --> L:pg", group: "pg" },
    ],
  },
  {
    key: "flow",
    label: "Flowchart",
    fileName: "draft-recovery.flow",
    previewTitle: "Flowchart",
    lines: [
      { text: "flowchart LR" },
      { text: "  Edit[Local Edit] --> Room{Connected?}", group: "edit" },
      { text: "  Room -->|Yes| Sync[Sync Yjs Room]", group: "sync" },
      { text: "  Room -->|No| Cache[Save Local Draft]", group: "cache" },
      { text: "  Cache --> Sync", group: "cache" },
    ],
  },
];

const CAPABILITIES = [
  {
    title: "Two-way source and canvas",
    description:
      "Write DBML, Mermaid, or Markdown directly, or drag tables and elements visually. Both views update the same underlying source.",
  },
  {
    title: "Live rooms with offline drafts",
    description:
      "Each canvas runs in its own Yjs collaboration room with live presence and encrypted local draft caching when a connection drops.",
  },
  {
    title: "Nested Markdown tabs",
    description:
      "Keep multi-page specs and RFCs inside one document with nested sub-tabs, custom icons, drag-and-drop ordering, and direct tab links.",
  },
  {
    title: "Public read-only sharing",
    description:
      "Publish individual canvases or entire projects with a shareable read-only link that reflects live edits without requiring sign-in.",
  },
];

const ACCESS_ROWS = [
  {
    role: "Owner",
    scope: "Manage workspace, admins, ownership transfer, and all projects",
    permissions: "Edit all canvases and publish public read-only links",
  },
  {
    role: "Admin",
    scope: "Create or archive projects, invite members, and manage editors",
    permissions: "Edit all canvases and publish public read-only links",
  },
  {
    role: "Editor",
    scope: "Granted per project by a workspace owner or admin",
    permissions: "Edit live drafts with collaborators and offline sync",
  },
  {
    role: "Viewer",
    scope: "Default access across every project in the workspace",
    permissions: "Follow live edits and collaborator cursors read-only",
  },
];

function SpecimenPreview({
  format,
  activeGroup,
  onSelectGroup,
}: {
  format: FormatKey;
  activeGroup: string | null;
  onSelectGroup: (group: string) => void;
}) {
  if (format === "markdown") {
    return (
      <div className="flex w-full max-w-[520px] flex-col gap-4 sm:flex-row">
        <div className="w-full shrink-0 border border-[var(--line)] bg-[var(--paper-cream)] p-2.5 text-left sm:w-40">
          <div className="mb-2 text-[11px] font-medium text-[var(--ink-mute)]">
            Document tabs
          </div>
          <ul className="space-y-1 text-xs">
            <li className="flex items-center gap-1.5 rounded-[2px] bg-[#e9ffa3] px-2 py-1 font-medium text-[#111111]">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Overview</span>
            </li>
            <li className="flex items-center gap-1.5 px-2 py-1 pl-5 text-[var(--ink-mute)]">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">API contract</span>
            </li>
            <li className="flex items-center gap-1.5 px-2 py-1 text-[var(--ink-mute)]">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Rollout plan</span>
            </li>
          </ul>
        </div>

        <div className="flex-1 space-y-3 text-left text-[var(--ink)]">
          <button
            type="button"
            onClick={() => onSelectGroup("heading")}
            className={cn(
              "block w-full rounded-[2px] px-2 py-1 text-left transition-colors",
              activeGroup === "heading" &&
                "bg-[#e9ffa3]/50 dark:bg-[#e9ffa3]/20",
            )}
          >
            <span className="block font-[var(--font-display)] text-lg font-semibold tracking-tight">
              Checkout service spec
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectGroup("body")}
            className={cn(
              "block w-full rounded-[2px] px-2 py-1 text-left text-sm leading-relaxed text-[var(--ink-mute)] transition-colors",
              activeGroup === "body" && "bg-[#e9ffa3]/50 dark:bg-[#e9ffa3]/20",
            )}
          >
            Write technical docs alongside system diagrams. Organize large specs
            into nested document tabs.
          </button>

          <button
            type="button"
            onClick={() => onSelectGroup("tasks")}
            className={cn(
              "block w-full space-y-1.5 rounded-[2px] px-2 py-1.5 text-left text-xs transition-colors",
              activeGroup === "tasks" && "bg-[#e9ffa3]/50 dark:bg-[#e9ffa3]/20",
            )}
          >
            {[
              "Nested document tabs",
              "Offline IndexedDB recovery",
              "Public read-only links",
            ].map((item) => (
              <span key={item} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-flex h-3.5 w-3.5 items-center justify-center border border-[var(--ink)] bg-[#e9ffa3] text-[10px] font-bold text-[#111111]"
                >
                  ✓
                </span>
                <span>{item}</span>
              </span>
            ))}
          </button>
        </div>
      </div>
    );
  }

  if (format === "dbml") {
    return (
      <svg
        viewBox="0 0 500 230"
        className="h-auto w-full max-w-[500px] select-none text-[var(--ink)]"
        fill="none"
        role="img"
        aria-label="DBML schema diagram with accounts and transfers tables"
      >
        <g onClick={() => onSelectGroup("ref")} className="cursor-pointer">
          <path
            d="M 272 132 C 232 132, 244 82, 204 82"
            stroke="currentColor"
            strokeWidth={activeGroup === "ref" ? "2.4" : "1.5"}
          />
          <circle
            cx="272"
            cy="132"
            r="3.5"
            fill="#e9ffa3"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle
            cx="204"
            cy="82"
            r="3.5"
            fill="#e9ffa3"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </g>

        <g onClick={() => onSelectGroup("accounts")} className="cursor-pointer">
          <rect
            x="34"
            y="32"
            width="170"
            height="130"
            rx="2"
            fill="var(--paper-sheet)"
            stroke="currentColor"
            strokeWidth={activeGroup === "accounts" ? "2.2" : "1.5"}
          />
          <rect
            x="34"
            y="32"
            width="170"
            height="30"
            fill={activeGroup === "accounts" ? "#e9ffa3" : "var(--paper-cream)"}
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <text
            x="46"
            y="51"
            fill={activeGroup === "accounts" ? "#111111" : "currentColor"}
            className="font-mono text-[11.5px] font-semibold"
          >
            accounts
          </text>
          <text
            x="46"
            y="82"
            fill="currentColor"
            className="font-mono text-[10.5px] font-semibold"
          >
            id <tspan fill="var(--ink-mute)">uuid · pk</tspan>
          </text>
          <line
            x1="34"
            y1="94"
            x2="204"
            y2="94"
            stroke="currentColor"
            strokeOpacity="0.16"
          />
          <text
            x="46"
            y="114"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            workspace_id <tspan fill="var(--ink-mute)">uuid</tspan>
          </text>
          <line
            x1="34"
            y1="126"
            x2="204"
            y2="126"
            stroke="currentColor"
            strokeOpacity="0.16"
          />
          <text
            x="46"
            y="146"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            balance_cents <tspan fill="var(--ink-mute)">bigint</tspan>
          </text>
        </g>

        <g
          onClick={() => onSelectGroup("transfers")}
          className="cursor-pointer"
        >
          <rect
            x="272"
            y="50"
            width="192"
            height="130"
            rx="2"
            fill="var(--paper-sheet)"
            stroke="currentColor"
            strokeWidth={activeGroup === "transfers" ? "2.2" : "1.5"}
          />
          <rect
            x="272"
            y="50"
            width="192"
            height="30"
            fill={
              activeGroup === "transfers" ? "#e9ffa3" : "var(--paper-cream)"
            }
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <text
            x="284"
            y="69"
            fill={activeGroup === "transfers" ? "#111111" : "currentColor"}
            className="font-mono text-[11.5px] font-semibold"
          >
            transfers
          </text>
          <text
            x="284"
            y="100"
            fill="currentColor"
            className="font-mono text-[10.5px] font-semibold"
          >
            id <tspan fill="var(--ink-mute)">uuid · pk</tspan>
          </text>
          <line
            x1="272"
            y1="112"
            x2="464"
            y2="112"
            stroke="currentColor"
            strokeOpacity="0.16"
          />
          <text
            x="284"
            y="132"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            from_account <tspan fill="var(--ink-mute)">uuid · fk</tspan>
          </text>
          <line
            x1="272"
            y1="144"
            x2="464"
            y2="144"
            stroke="currentColor"
            strokeOpacity="0.16"
          />
          <text
            x="284"
            y="164"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            amount_cents <tspan fill="var(--ink-mute)">bigint</tspan>
          </text>
        </g>
      </svg>
    );
  }

  if (format === "sequence") {
    const isGroup = (g: string) => activeGroup === g;
    return (
      <svg
        viewBox="0 0 500 250"
        className="h-auto w-full max-w-[500px] select-none text-[var(--ink)]"
        fill="none"
        role="img"
        aria-label="Sequence diagram between Checkout UI, Orders API, and Payment Ledger"
      >
        {[
          { id: "web", x: 50, label: "Checkout UI" },
          { id: "api", x: 200, label: "Orders API" },
          { id: "ledger", x: 350, label: "Payment Ledger" },
        ].map((actor) => (
          <g
            key={actor.id}
            onClick={() => onSelectGroup(actor.id)}
            className="cursor-pointer"
          >
            <line
              x1={actor.x + 50}
              y1={46}
              x2={actor.x + 50}
              y2={232}
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <rect
              x={actor.x}
              y={14}
              width={100}
              height={32}
              rx={2}
              fill={isGroup(actor.id) ? "#e9ffa3" : "var(--paper-sheet)"}
              stroke="currentColor"
              strokeWidth={isGroup(actor.id) ? "2.1" : "1.5"}
            />
            <text
              x={actor.x + 50}
              y={34}
              textAnchor="middle"
              fill={isGroup(actor.id) ? "#111111" : "currentColor"}
              className="font-mono text-[10.5px] font-semibold"
            >
              {actor.label}
            </text>
          </g>
        ))}

        {[
          {
            id: "m1",
            y: 84,
            x1: 100,
            x2: 250,
            label: "POST /v1/orders",
            dashed: false,
          },
          {
            id: "m2",
            y: 126,
            x1: 250,
            x2: 400,
            label: "ReserveFunds(4800)",
            dashed: false,
          },
          {
            id: "m3",
            y: 168,
            x1: 400,
            x2: 250,
            label: "HoldConfirmed",
            dashed: true,
          },
          {
            id: "m4",
            y: 210,
            x1: 250,
            x2: 100,
            label: "201 Created",
            dashed: true,
          },
        ].map((msg) => {
          const dir = msg.x2 > msg.x1 ? 1 : -1;
          const selected = isGroup(msg.id);
          return (
            <g
              key={msg.id}
              onClick={() => onSelectGroup(msg.id)}
              className="cursor-pointer"
            >
              {selected && (
                <rect
                  x={Math.min(msg.x1, msg.x2) + 8}
                  y={msg.y - 20}
                  width={Math.abs(msg.x2 - msg.x1) - 16}
                  height={26}
                  rx={2}
                  fill="#e9ffa3"
                  opacity="0.55"
                />
              )}
              <line
                x1={msg.x1}
                y1={msg.y}
                x2={msg.x2}
                y2={msg.y}
                stroke="currentColor"
                strokeWidth={selected ? "2.1" : "1.5"}
                strokeDasharray={msg.dashed ? "5 4" : undefined}
              />
              <path
                d={`M ${msg.x2 - dir * 7} ${msg.y - 4} L ${msg.x2} ${msg.y} L ${msg.x2 - dir * 7} ${msg.y + 4}`}
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x={(msg.x1 + msg.x2) / 2}
                y={msg.y - 7}
                textAnchor="middle"
                fill="currentColor"
                className="font-mono text-[10px]"
              >
                {msg.label}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  if (format === "architecture") {
    return (
      <svg
        viewBox="0 0 500 220"
        className="h-auto w-full max-w-[500px] select-none text-[var(--ink)]"
        fill="none"
        role="img"
        aria-label="Architecture diagram showing Edge Gateway connected to Canvas API and PostgreSQL inside Core VPC"
      >
        <g onClick={() => onSelectGroup("vpc")} className="cursor-pointer">
          <rect
            x="176"
            y="22"
            width="294"
            height="176"
            rx="2"
            fill="var(--paper-cream)"
            stroke="currentColor"
            strokeWidth={activeGroup === "vpc" ? "2.1" : "1.4"}
            strokeDasharray="6 4"
          />
          <text
            x="190"
            y="42"
            fill="var(--ink-mute)"
            className="font-mono text-[10px] font-semibold"
          >
            Core VPC
          </text>
        </g>

        {[
          { id: "edge", x: 26, w: 114, title: "Edge Gateway", sub: "internet" },
          { id: "api", x: 200, w: 118, title: "Canvas API", sub: "Hocuspocus" },
          {
            id: "pg",
            x: 354,
            w: 96,
            title: "PostgreSQL",
            sub: "Yjs + Drizzle",
          },
        ].map((node) => {
          const selected = activeGroup === node.id;
          return (
            <g
              key={node.id}
              onClick={() => onSelectGroup(node.id)}
              className="cursor-pointer"
            >
              <rect
                x={node.x}
                y="78"
                width={node.w}
                height="66"
                rx="2"
                fill={selected ? "#e9ffa3" : "var(--paper-sheet)"}
                stroke="currentColor"
                strokeWidth={selected ? "2.1" : "1.5"}
              />
              <text
                x={node.x + node.w / 2}
                y="108"
                textAnchor="middle"
                fill={selected ? "#111111" : "currentColor"}
                className="font-mono text-[10.5px] font-semibold"
              >
                {node.title}
              </text>
              <text
                x={node.x + node.w / 2}
                y="125"
                textAnchor="middle"
                fill={selected ? "#24211c" : "var(--ink-mute)"}
                className="font-mono text-[9.5px]"
              >
                {node.sub}
              </text>
            </g>
          );
        })}

        <line
          x1="140"
          y1="111"
          x2="200"
          y2="111"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M 193 107 L 200 111 L 193 115"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="318"
          y1="111"
          x2="354"
          y2="111"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M 347 107 L 354 111 L 347 115"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 500 215"
      className="h-auto w-full max-w-[500px] select-none text-[var(--ink)]"
      fill="none"
      role="img"
      aria-label="Flowchart showing local edits syncing to Yjs or saving as an offline draft"
    >
      <g onClick={() => onSelectGroup("edit")} className="cursor-pointer">
        <rect
          x="24"
          y="84"
          width="112"
          height="46"
          rx="2"
          fill={activeGroup === "edit" ? "#e9ffa3" : "var(--paper-sheet)"}
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <text
          x="80"
          y="111"
          textAnchor="middle"
          fill={activeGroup === "edit" ? "#111111" : "currentColor"}
          className="font-mono text-[10.5px] font-semibold"
        >
          Local Edit
        </text>
        <polygon
          points="226,68 278,107 226,146 174,107"
          fill={activeGroup === "edit" ? "#e9ffa3" : "var(--paper-cream)"}
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <text
          x="226"
          y="110"
          textAnchor="middle"
          fill={activeGroup === "edit" ? "#111111" : "currentColor"}
          className="font-mono text-[10px] font-semibold"
        >
          Connected?
        </text>
      </g>

      <g onClick={() => onSelectGroup("sync")} className="cursor-pointer">
        <rect
          x="334"
          y="36"
          width="138"
          height="44"
          rx="2"
          fill={activeGroup === "sync" ? "#e9ffa3" : "var(--paper-sheet)"}
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <text
          x="403"
          y="62"
          textAnchor="middle"
          fill={activeGroup === "sync" ? "#111111" : "currentColor"}
          className="font-mono text-[10.5px] font-semibold"
        >
          Sync Yjs Room
        </text>
      </g>

      <g onClick={() => onSelectGroup("cache")} className="cursor-pointer">
        <rect
          x="334"
          y="136"
          width="138"
          height="44"
          rx="2"
          fill={activeGroup === "cache" ? "#e9ffa3" : "var(--paper-sheet)"}
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <text
          x="403"
          y="162"
          textAnchor="middle"
          fill={activeGroup === "cache" ? "#111111" : "currentColor"}
          className="font-mono text-[10.5px] font-semibold"
        >
          Save Local Draft
        </text>
      </g>

      <line
        x1="136"
        y1="107"
        x2="174"
        y2="107"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M 278 107 H 304 V 58 H 334"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M 278 107 H 304 V 158 H 334"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M 403 136 V 80"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeDasharray="4 3"
      />
    </svg>
  );
}

export function LandingPage({
  isAuthenticated = false,
}: {
  isAuthenticated?: boolean;
}) {
  const [activeFormat, setActiveFormat] = useState<FormatKey>("markdown");
  const [activeGroup, setActiveGroup] = useState<string | null>("heading");

  const specimen =
    SPECIMENS.find((item) => item.key === activeFormat) ?? SPECIMENS[0];

  const selectFormat = (key: FormatKey) => {
    setActiveFormat(key);
    const next = SPECIMENS.find((item) => item.key === key);
    setActiveGroup(next?.lines.find((line) => line.group)?.group ?? null);
  };

  return (
    <div className="grid-paper min-h-screen w-full text-[var(--ink)] selection:bg-[#e9ffa3] selection:text-[#111111]">
      <header className="grid-paper sticky top-0 z-40 border-b border-[var(--line-soft)] bg-[var(--paper-desk)]/92 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="flex items-center outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]"
              aria-label="Trace home"
            >
              <TraceLogo size={24} className="dark:invert" />
            </Link>

            <nav
              aria-label="Primary"
              className="hidden items-center gap-6 text-[15px] text-[var(--ink-mute)] md:flex"
            >
              <a
                href="#formats"
                className="transition-colors hover:text-[var(--ink)]"
              >
                Formats
              </a>
              <a
                href="#how-it-works"
                className="transition-colors hover:text-[var(--ink)]"
              >
                How it works
              </a>
              <a
                href="#access"
                className="transition-colors hover:text-[var(--ink)]"
              >
                Access
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle
              aria-label="Toggle color theme"
              className="paper-btn paper-btn--white flex h-8.5 w-8.5 items-center justify-center p-0"
            />
            {isAuthenticated ? (
              <Link
                href="/workspace"
                className="paper-btn paper-btn--lime paper-btn--shadow h-8.5 px-3.5 text-sm font-medium"
              >
                Open workspace
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="paper-btn paper-btn--ghost h-8.5 px-2.5 text-sm font-medium"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="paper-btn paper-btn--lime paper-btn--shadow h-8.5 px-3.5 text-sm font-medium"
                >
                  Create workspace
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 sm:px-8">
        {/* Opening */}
        <section className="pt-14 pb-10 sm:pt-20 sm:pb-14">
          <div className="max-w-2xl space-y-4">
            <h1 className="font-[var(--font-display)] text-4xl leading-[1.06] font-semibold tracking-[-0.03em] text-[var(--ink)] sm:text-6xl">
              One workspace for specs and diagrams.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--ink-mute)] sm:text-lg">
              A collaborative workspace for engineering specs and system
              diagrams. Edit as text or shape on canvas—every change stays in
              sync, even offline.
            </p>
          </div>
        </section>

        {/* Interactive Split Workbench */}
        <section id="formats" className="scroll-mt-24 pb-24 sm:pb-32">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Canvas formats"
              className="flex flex-wrap items-center gap-1.5"
            >
              {SPECIMENS.map((item) => {
                const active = item.key === activeFormat;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => selectFormat(item.key)}
                    className={cn(
                      "h-8 cursor-pointer rounded-[2px] px-3 text-sm font-medium transition-colors",
                      active
                        ? "bg-[#e9ffa3] text-[#111111]"
                        : "text-[var(--ink-mute)] hover:bg-[var(--paper-tan)] hover:text-[var(--ink)]",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-[var(--ink-mute)]">
              Sample preview · click any line or node
            </span>
          </div>

          <div className="paper-box paper-box--white paper-box--shadow p-1.5">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-2.5">
              <span className="font-mono text-xs font-medium text-[var(--ink)]">
                {specimen.fileName}
              </span>
            </div>

            <div className="grid grid-cols-1 divide-y divide-[var(--line-soft)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              <div className="overflow-x-auto px-1.5 py-4 font-mono text-xs leading-6 lg:col-span-5">
                {specimen.lines.map((line, index) => {
                  const highlighted =
                    Boolean(line.group) && line.group === activeGroup;
                  return (
                    <div
                      key={`${specimen.key}-${index}`}
                      onClick={() => {
                        if (line.group) setActiveGroup(line.group);
                      }}
                      className={cn(
                        "flex items-start rounded-[2px] px-2.5 transition-colors",
                        line.group && "cursor-pointer",
                        highlighted
                          ? "bg-[#e9ffa3]/55 text-[#111111] dark:bg-[#e9ffa3]/20 dark:text-[var(--ink)]"
                          : "hover:bg-[var(--paper-cream)]",
                      )}
                    >
                      <span className="w-6 shrink-0 select-none pr-2.5 text-right text-[11px] text-[var(--ink-faint)] tabular-nums">
                        {index + 1}
                      </span>
                      <pre className="whitespace-pre font-mono">
                        {line.text || " "}
                      </pre>
                    </div>
                  );
                })}
              </div>

              <div className="flex min-h-[260px] items-center justify-center p-6 lg:col-span-7">
                <SpecimenPreview
                  format={specimen.key}
                  activeGroup={activeGroup}
                  onSelectGroup={setActiveGroup}
                />
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="scroll-mt-24 border-t border-[var(--line-soft)] py-20 sm:py-28"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <h2 className="font-[var(--font-display)] text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-3xl">
                Built to stay out of your way
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-x-10 gap-y-9 sm:grid-cols-2 lg:col-span-8">
              {CAPABILITIES.map((item) => (
                <div key={item.title} className="space-y-2">
                  <h3 className="text-base font-semibold text-[var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-mute)]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Permissions */}
        <section
          id="access"
          className="scroll-mt-24 border-t border-[var(--line-soft)] py-20 sm:py-28"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-3 lg:col-span-4">
              <h2 className="font-[var(--font-display)] text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-3xl">
                Clear roles, enforced on the server
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-mute)]">
                Every workspace member can read every project. Write access is
                granted per project, and public sharing stays restricted to
                owners and admins.
              </p>
            </div>

            <div className="lg:col-span-8">
              <div className="paper-box paper-box--white paper-box--shadow divide-y divide-[var(--line-soft)] px-5 py-2">
                {ACCESS_ROWS.map((row) => (
                  <div
                    key={row.role}
                    className="grid grid-cols-1 gap-1.5 py-4 sm:grid-cols-12 sm:gap-4"
                  >
                    <div className="text-sm font-semibold text-[var(--ink)] sm:col-span-2">
                      {row.role}
                    </div>
                    <div className="text-sm text-[var(--ink)] sm:col-span-5">
                      {row.scope}
                    </div>
                    <div className="text-sm text-[var(--ink-mute)] sm:col-span-5">
                      {row.permissions}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Closing */}
        <section className="py-16 sm:py-24">
          <div className="paper-box paper-box--cream paper-box--shadow flex flex-col items-start justify-between gap-6 px-6 py-8 sm:flex-row sm:items-center sm:px-9">
            <div className="space-y-1.5">
              <h2 className="font-[var(--font-display)] text-2xl font-semibold tracking-[-0.02em] text-[var(--ink)] sm:text-3xl">
                Start in a private workspace
              </h2>
              <p className="text-sm text-[var(--ink-mute)]">
                Every account includes a personal workspace, with shared
                workspaces when your team is ready.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {isAuthenticated ? (
                <Link
                  href="/workspace"
                  className="paper-btn paper-btn--lime paper-btn--shadow h-10.5 px-5 text-sm font-medium"
                >
                  Open workspace
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="paper-btn paper-btn--white paper-btn--shadow h-10.5 px-4 text-sm font-medium"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className="paper-btn paper-btn--lime paper-btn--shadow h-10.5 px-5 text-sm font-medium"
                  >
                    Create workspace
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line-soft)]">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-5 py-8 text-sm text-[var(--ink-mute)] sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-3">
            <TraceLogo size={18} className="dark:invert" />
            <span>Collaborative technical documentation and diagrams.</span>
          </div>
          <div className="flex items-center gap-5 text-[var(--ink)]">
            {isAuthenticated ? (
              <Link href="/workspace" className="hover:underline">
                Workspace
              </Link>
            ) : (
              <>
                <Link href="/login" className="hover:underline">
                  Sign in
                </Link>
                <Link href="/signup" className="hover:underline">
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
