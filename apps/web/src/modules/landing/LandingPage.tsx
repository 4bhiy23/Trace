"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Database,
  FileText,
  GitBranch,
  Layers,
  Lock,
  LockOpen,
  Workflow,
} from "lucide-react";
import { TraceLogo } from "@/modules/auth/TraceLogo";
import { ThemeToggle } from "@/modules/auth/ThemeToggle";
import { RoughBox } from "@/modules/workspace/RoughBox";
import { cn } from "@/lib/utils";

type FormatKey = "sequence" | "dbml" | "architecture" | "flow" | "markdown";

interface FormatSpecimen {
  key: FormatKey;
  tabLabel: string;
  fileName: string;
  stamp: string;
  stampClass: string;
  diagramHeading: string;
  hint: string;
  lines: { text: string; group?: string }[];
}

const SPECIMENS: FormatSpecimen[] = [
  {
    key: "sequence",
    tabLabel: "Sequence UML",
    fileName: "checkout-auth.uml",
    stamp: "SEQUENCE",
    stampClass: "paper-box--lime",
    diagramHeading: "Sequence diagram",
    hint: "Click any lifeline or message arrow to highlight its Mermaid line.",
    lines: [
      { text: "sequenceDiagram" },
      { text: "  autonumber" },
      { text: "  participant Web as Checkout UI", group: "web" },
      { text: "  participant API as Orders API", group: "api" },
      { text: "  participant Ledger as Payment Ledger", group: "ledger" },
      { text: "" },
      { text: "  Web->>API: POST /v1/orders (idempotency-key)", group: "m1" },
      { text: "  API->>Ledger: ReserveFunds(orderId, 4800)", group: "m2" },
      { text: "  Ledger-->>API: HoldConfirmed(hold_9f2a)", group: "m3" },
      { text: "  API-->>Web: 201 Created · order_71c4", group: "m4" },
    ],
  },
  {
    key: "dbml",
    tabLabel: "DBML Schema",
    fileName: "ledger-schema.dbml",
    stamp: "DBML",
    stampClass: "paper-box--peach",
    diagramHeading: "Schema diagram",
    hint: "Click a table card to inspect its DBML definition.",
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
      {
        text: "Ref: transfers.from_account > accounts.id",
        group: "ref",
      },
    ],
  },
  {
    key: "architecture",
    tabLabel: "Architecture",
    fileName: "edge-routing.arch",
    stamp: "ARCHITECTURE",
    stampClass: "paper-box--purple",
    diagramHeading: "Architecture diagram",
    hint: "Click any service boundary to trace its topology declaration.",
    lines: [
      { text: "architecture-beta" },
      { text: "  group vpc(cloud)[Core VPC]", group: "vpc" },
      { text: "  service edge(internet)[Edge Gateway]", group: "edge" },
      { text: "  service api(server)[Canvas Room API] in vpc", group: "api" },
      { text: "  service pg(database)[PostgreSQL + Yjs] in vpc", group: "pg" },
      { text: "" },
      { text: "  edge:R --> L:api", group: "edge" },
      { text: "  api:R --> L:pg", group: "pg" },
    ],
  },
  {
    key: "flow",
    tabLabel: "Flowchart",
    fileName: "draft-recovery.flow",
    stamp: "FLOW",
    stampClass: "paper-box--lime",
    diagramHeading: "Flowchart",
    hint: "Click a node in the flow to highlight its transition rules.",
    lines: [
      { text: "flowchart LR" },
      { text: "  Edit[Local Keystroke] --> Room{Socket Open?}", group: "edit" },
      { text: "  Room -->|Yes| Sync[Broadcast Yjs Update]", group: "sync" },
      { text: "  Room -->|No| Cache[Write IndexedDB Draft]", group: "cache" },
      { text: "  Cache --> Sync", group: "cache" },
    ],
  },
  {
    key: "markdown",
    tabLabel: "Markdown Spec",
    fileName: "rfc-014-versions.md",
    stamp: "MARKDOWN",
    stampClass: "paper-box--notepad",
    diagramHeading: "Rendered notebook preview",
    hint: "Click any section block to see its underlying Markdown & fenced Mermaid.",
    lines: [
      { text: "# RFC-014: Explicit Version History", group: "doc" },
      { text: "" },
      {
        text: "- [x] Live Yjs edits mutate current draft only",
        group: "tasks",
      },
      {
        text: "- [x] Explicit Save writes immutable snapshot",
        group: "tasks",
      },
      { text: "- [ ] Owner/Admin audit log on restore", group: "tasks" },
      { text: "" },
      { text: "```mermaid", group: "fence" },
      { text: "flowchart LR", group: "fence" },
      { text: "  Draft -->|Explicit Save| v4[Snapshot v4]", group: "fence" },
      { text: "```", group: "fence" },
    ],
  },
];

const PROJECT_INDEX_ITEMS: {
  key: FormatKey;
  title: string;
  meta: string;
  stamp: string;
  stampClass: string;
}[] = [
  {
    key: "sequence",
    title: "checkout-auth.uml",
    meta: "v6 · 2 in room",
    stamp: "SEQUENCE",
    stampClass: "paper-box--lime",
  },
  {
    key: "dbml",
    title: "ledger-schema.dbml",
    meta: "v4 · Edited 12m ago",
    stamp: "DBML",
    stampClass: "paper-box--peach",
  },
  {
    key: "architecture",
    title: "edge-routing.arch",
    meta: "v2 · Edited 1h ago",
    stamp: "ARCHITECTURE",
    stampClass: "paper-box--purple",
  },
  {
    key: "markdown",
    title: "rfc-014-versions.md",
    meta: "v9 · Edited today",
    stamp: "MARKDOWN",
    stampClass: "paper-box--notepad",
  },
];

const ACCESS_ROWS = [
  {
    role: "OWNER",
    badgeClass: "paper-box--lime",
    scope: "Full workspace, member roles & ownership transfer",
    drafts: "Edit all projects & canvases",
    versions: "Save & restore any version",
  },
  {
    role: "ADMIN",
    badgeClass: "paper-box--lime",
    scope: "Create/archive projects & invite members",
    drafts: "Edit all projects & canvases",
    versions: "Save & restore any version",
  },
  {
    role: "EDITOR",
    badgeClass: "paper-box--purple",
    scope: "Assigned per project by owner or admin",
    drafts: "Live Yjs editing on granted projects",
    versions: "Save immutable snapshots; read history",
  },
  {
    role: "VIEWER",
    badgeClass: "paper-box--tan",
    scope: "Default across workspace projects",
    drafts: "Follow live collaborator cursors read-only",
    versions: "Inspect full version history",
  },
];

function SpecimenDiagram({
  format,
  activeGroup,
  onSelectGroup,
  locked,
}: {
  format: FormatKey;
  activeGroup: string | null;
  onSelectGroup: (group: string) => void;
  locked: boolean;
}) {
  if (format === "sequence") {
    const isGroup = (g: string) => activeGroup === g;
    return (
      <svg
        viewBox="0 0 500 280"
        className="h-auto w-full max-w-[520px] select-none text-[var(--ink)]"
        fill="none"
      >
        {/* Participants */}
        {[
          { id: "web", x: 50, label: "Checkout UI", fill: "#E9FFA3" },
          {
            id: "api",
            x: 200,
            label: "Orders API",
            fill: "var(--paper-sheet)",
          },
          {
            id: "ledger",
            x: 350,
            label: "Payment Ledger",
            fill: "var(--paper-sheet)",
          },
        ].map((actor) => (
          <g
            key={actor.id}
            onClick={() => onSelectGroup(actor.id)}
            className="cursor-pointer"
          >
            <line
              x1={actor.x + 50}
              y1={48}
              x2={actor.x + 50}
              y2={252}
              stroke="currentColor"
              strokeOpacity="0.32"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />
            <rect
              x={actor.x}
              y={16}
              width={100}
              height={32}
              rx={2}
              fill={isGroup(actor.id) ? "#E9FFA3" : actor.fill}
              stroke="currentColor"
              strokeWidth={isGroup(actor.id) ? "2.3" : "1.7"}
            />
            <text
              x={actor.x + 50}
              y={36}
              textAnchor="middle"
              fill="currentColor"
              className="font-mono text-[11px] font-bold"
            >
              {actor.label}
            </text>
          </g>
        ))}

        {/* Messages */}
        {[
          {
            id: "m1",
            y: 88,
            x1: 100,
            x2: 250,
            label: "1. POST /v1/orders",
            dashed: false,
          },
          {
            id: "m2",
            y: 132,
            x1: 250,
            x2: 400,
            label: "2. ReserveFunds(4800)",
            dashed: false,
          },
          {
            id: "m3",
            y: 176,
            x1: 400,
            x2: 250,
            label: "3. HoldConfirmed(hold_9f2a)",
            dashed: true,
          },
          {
            id: "m4",
            y: 220,
            x1: 250,
            x2: 100,
            label: "4. 201 Created · order_71c4",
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
                  y={msg.y - 22}
                  width={Math.abs(msg.x2 - msg.x1) - 16}
                  height={28}
                  rx={2}
                  fill="#E9FFA3"
                  opacity="0.55"
                />
              )}
              <line
                x1={msg.x1}
                y1={msg.y}
                x2={msg.x2}
                y2={msg.y}
                stroke="currentColor"
                strokeWidth={selected ? "2.2" : "1.6"}
                strokeDasharray={msg.dashed ? "5 4" : undefined}
              />
              <path
                d={`M ${msg.x2 - dir * 7} ${msg.y - 4.5} L ${msg.x2} ${msg.y} L ${msg.x2 - dir * 7} ${msg.y + 4.5}`}
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x={(msg.x1 + msg.x2) / 2}
                y={msg.y - 7}
                textAnchor="middle"
                fill="currentColor"
                className="font-mono text-[10.5px] font-semibold"
              >
                {msg.label}
              </text>
            </g>
          );
        })}

        {!locked && (
          <g transform="translate(338, 240)">
            <rect x="0" y="0" width="98" height="20" rx="2" fill="#111111" />
            <text
              x="49"
              y="13.5"
              textAnchor="middle"
              fill="#E9FFA3"
              className="font-mono text-[9.5px] font-bold"
            >
              Maya editing…
            </text>
          </g>
        )}
      </svg>
    );
  }

  if (format === "dbml") {
    return (
      <svg
        viewBox="0 0 500 250"
        className="h-auto w-full max-w-[520px] select-none text-[var(--ink)]"
        fill="none"
      >
        {/* Relationship curve */}
        <g onClick={() => onSelectGroup("ref")} className="cursor-pointer">
          <path
            d="M 272 136 C 232 136, 244 88, 204 88"
            stroke="currentColor"
            strokeWidth={activeGroup === "ref" ? "2.6" : "1.7"}
          />
          <circle
            cx="272"
            cy="136"
            r="3.5"
            fill="#FFC4A3"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <circle
            cx="204"
            cy="88"
            r="3.5"
            fill="#E9FFA3"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </g>

        {/* Table: accounts */}
        <g onClick={() => onSelectGroup("accounts")} className="cursor-pointer">
          <rect
            x="34"
            y="38"
            width="170"
            height="130"
            rx="2"
            fill="var(--paper-sheet)"
            stroke="currentColor"
            strokeWidth={activeGroup === "accounts" ? "2.4" : "1.75"}
          />
          <rect
            x="34"
            y="38"
            width="170"
            height="30"
            fill="#E9FFA3"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <text
            x="46"
            y="57"
            fill="#111111"
            className="font-mono text-[11.5px] font-bold"
          >
            accounts
          </text>
          <text
            x="46"
            y="88"
            fill="currentColor"
            className="font-mono text-[10.5px] font-bold"
          >
            PK id{" "}
            <tspan fill="var(--ink-mute)" fontWeight="500">
              uuid
            </tspan>
          </text>
          <line
            x1="34"
            y1="100"
            x2="204"
            y2="100"
            stroke="currentColor"
            strokeOpacity="0.18"
          />
          <text
            x="46"
            y="120"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            workspace_id <tspan fill="var(--ink-mute)">uuid</tspan>
          </text>
          <line
            x1="34"
            y1="132"
            x2="204"
            y2="132"
            stroke="currentColor"
            strokeOpacity="0.18"
          />
          <text
            x="46"
            y="152"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            balance_cents <tspan fill="var(--ink-mute)">bigint</tspan>
          </text>
        </g>

        {/* Table: transfers */}
        <g
          onClick={() => onSelectGroup("transfers")}
          className="cursor-pointer"
        >
          <rect
            x="272"
            y="54"
            width="192"
            height="130"
            rx="2"
            fill="var(--paper-sheet)"
            stroke="currentColor"
            strokeWidth={activeGroup === "transfers" ? "2.4" : "1.75"}
          />
          <rect
            x="272"
            y="54"
            width="192"
            height="30"
            fill="#FFC4A3"
            stroke="currentColor"
            strokeWidth="1.75"
          />
          <text
            x="284"
            y="73"
            fill="#111111"
            className="font-mono text-[11.5px] font-bold"
          >
            transfers
          </text>
          <text
            x="284"
            y="104"
            fill="currentColor"
            className="font-mono text-[10.5px] font-bold"
          >
            PK id{" "}
            <tspan fill="var(--ink-mute)" fontWeight="500">
              uuid
            </tspan>
          </text>
          <line
            x1="272"
            y1="116"
            x2="464"
            y2="116"
            stroke="currentColor"
            strokeOpacity="0.18"
          />
          <text
            x="284"
            y="136"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            FK from_account <tspan fill="var(--ink-mute)">uuid</tspan>
          </text>
          <line
            x1="272"
            y1="148"
            x2="464"
            y2="148"
            stroke="currentColor"
            strokeOpacity="0.18"
          />
          <text
            x="284"
            y="168"
            fill="currentColor"
            className="font-mono text-[10.5px]"
          >
            amount_cents <tspan fill="var(--ink-mute)">bigint</tspan>
          </text>
        </g>
      </svg>
    );
  }

  if (format === "architecture") {
    return (
      <svg
        viewBox="0 0 500 245"
        className="h-auto w-full max-w-[520px] select-none text-[var(--ink)]"
        fill="none"
      >
        {/* VPC Boundary */}
        <g onClick={() => onSelectGroup("vpc")} className="cursor-pointer">
          <rect
            x="176"
            y="26"
            width="294"
            height="192"
            rx="3"
            fill="var(--paper-cream)"
            stroke="currentColor"
            strokeWidth={activeGroup === "vpc" ? "2.3" : "1.5"}
            strokeDasharray="6 4"
          />
          <text
            x="190"
            y="48"
            fill="currentColor"
            className="font-mono text-[10.5px] font-bold uppercase"
          >
            GROUP: CORE VPC
          </text>
        </g>

        {/* Edge Gateway */}
        <g onClick={() => onSelectGroup("edge")} className="cursor-pointer">
          <rect
            x="26"
            y="88"
            width="114"
            height="68"
            rx="2"
            fill={activeGroup === "edge" ? "#E9FFA3" : "var(--paper-sheet)"}
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="83"
            y="118"
            textAnchor="middle"
            fill="currentColor"
            className="font-mono text-[11px] font-bold"
          >
            Edge Gateway
          </text>
          <text
            x="83"
            y="136"
            textAnchor="middle"
            fill="var(--ink-mute)"
            className="font-mono text-[9.5px]"
          >
            internet
          </text>
        </g>

        {/* Canvas Room API */}
        <g onClick={() => onSelectGroup("api")} className="cursor-pointer">
          <rect
            x="200"
            y="88"
            width="118"
            height="68"
            rx="2"
            fill={activeGroup === "api" ? "#E9FFA3" : "#D3B8FC"}
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="259"
            y="118"
            textAnchor="middle"
            fill="#111111"
            className="font-mono text-[11px] font-bold"
          >
            Canvas Room API
          </text>
          <text
            x="259"
            y="136"
            textAnchor="middle"
            fill="#111111"
            className="font-mono text-[9.5px]"
          >
            Hocuspocus WS
          </text>
        </g>

        {/* PostgreSQL */}
        <g onClick={() => onSelectGroup("pg")} className="cursor-pointer">
          <rect
            x="354"
            y="88"
            width="96"
            height="68"
            rx="2"
            fill={activeGroup === "pg" ? "#E9FFA3" : "var(--paper-sheet)"}
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="402"
            y="118"
            textAnchor="middle"
            fill="currentColor"
            className="font-mono text-[11px] font-bold"
          >
            PostgreSQL
          </text>
          <text
            x="402"
            y="136"
            textAnchor="middle"
            fill="var(--ink-mute)"
            className="font-mono text-[9.5px]"
          >
            Yjs + Drizzle
          </text>
        </g>

        {/* Arrows */}
        <line
          x1="140"
          y1="122"
          x2="200"
          y2="122"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M 193 117.5 L 200 122 L 193 126.5"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <line
          x1="318"
          y1="122"
          x2="354"
          y2="122"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M 347 117.5 L 354 122 L 347 126.5"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
    );
  }

  if (format === "flow") {
    return (
      <svg
        viewBox="0 0 500 235"
        className="h-auto w-full max-w-[520px] select-none text-[var(--ink)]"
        fill="none"
      >
        <g onClick={() => onSelectGroup("edit")} className="cursor-pointer">
          <rect
            x="24"
            y="92"
            width="116"
            height="48"
            rx="2"
            fill={activeGroup === "edit" ? "#E9FFA3" : "var(--paper-sheet)"}
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="82"
            y="120"
            textAnchor="middle"
            fill="currentColor"
            className="font-mono text-[10.5px] font-bold"
          >
            Local Keystroke
          </text>

          <polygon
            points="228,74 282,116 228,158 174,116"
            fill="#E9FFA3"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="228"
            y="119"
            textAnchor="middle"
            fill="#111111"
            className="font-mono text-[10px] font-bold"
          >
            Socket Open?
          </text>
        </g>

        <g onClick={() => onSelectGroup("sync")} className="cursor-pointer">
          <rect
            x="336"
            y="42"
            width="138"
            height="46"
            rx="2"
            fill={activeGroup === "sync" ? "#E9FFA3" : "var(--paper-sheet)"}
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="405"
            y="69"
            textAnchor="middle"
            fill="currentColor"
            className="font-mono text-[10.5px] font-bold"
          >
            Broadcast Yjs
          </text>
        </g>

        <g onClick={() => onSelectGroup("cache")} className="cursor-pointer">
          <rect
            x="336"
            y="146"
            width="138"
            height="46"
            rx="2"
            fill={activeGroup === "cache" ? "#E9FFA3" : "#FFC4A3"}
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <text
            x="405"
            y="173"
            textAnchor="middle"
            fill="#111111"
            className="font-mono text-[10.5px] font-bold"
          >
            IndexedDB Draft
          </text>
        </g>

        <line
          x1="140"
          y1="116"
          x2="174"
          y2="116"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M 282 116 H 306 V 65 H 336"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M 282 116 H 306 V 169 H 336"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M 405 146 V 88"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeDasharray="4 3"
        />
      </svg>
    );
  }

  return (
    <div className="w-full max-w-[460px] space-y-3.5 p-2 text-left text-[var(--ink)]">
      <div
        onClick={() => onSelectGroup("doc")}
        className={cn(
          "cursor-pointer px-2 py-1 transition-colors",
          activeGroup === "doc" && "bg-[#e9ffa3]/40",
        )}
      >
        <h4 className="font-notebook-title text-xl font-bold">
          RFC-014: Explicit Version History
        </h4>
      </div>

      <div
        onClick={() => onSelectGroup("tasks")}
        className={cn(
          "cursor-pointer space-y-1.5 px-2 py-1 font-mono text-xs transition-colors",
          activeGroup === "tasks" && "bg-[#e9ffa3]/40",
        )}
      >
        <div className="flex items-center gap-2">
          <span className="inline-flex h-3.5 w-3.5 items-center justify-center border border-[var(--ink)] bg-[#E9FFA3] text-[10px] font-bold text-[#111111]">
            ✓
          </span>
          <span>Live Yjs edits mutate current draft only</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-3.5 w-3.5 items-center justify-center border border-[var(--ink)] bg-[#E9FFA3] text-[10px] font-bold text-[#111111]">
            ✓
          </span>
          <span>Explicit Save writes immutable snapshot</span>
        </div>
        <div className="flex items-center gap-2 text-[var(--ink-mute)]">
          <span className="inline-flex h-3.5 w-3.5 border border-[var(--ink)] bg-[var(--paper-sheet)]" />
          <span>Owner/Admin audit log on restore</span>
        </div>
      </div>

      <div
        onClick={() => onSelectGroup("fence")}
        className={cn(
          "paper-box paper-box--white paper-box--shadow cursor-pointer p-3",
          activeGroup === "fence" && "paper-box--lime",
        )}
      >
        <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-[var(--ink-mute)]">
          <span>MERMAID EMBED</span>
          <span className="underline">Edit source</span>
        </div>
        <svg
          viewBox="0 0 280 44"
          className="h-9 w-full text-[var(--ink)]"
          fill="none"
        >
          <rect
            x="6"
            y="8"
            width="92"
            height="28"
            rx="2"
            fill="var(--paper-sheet)"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <text
            x="52"
            y="25"
            textAnchor="middle"
            fill="currentColor"
            className="font-mono text-[10px] font-bold"
          >
            Live Draft
          </text>
          <line
            x1="98"
            y1="22"
            x2="168"
            y2="22"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M 162 18 L 168 22 L 162 26"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <rect
            x="168"
            y="8"
            width="104"
            height="28"
            rx="2"
            fill="#E9FFA3"
            stroke="#111111"
            strokeWidth="1.6"
          />
          <text
            x="220"
            y="25"
            textAnchor="middle"
            fill="#111111"
            className="font-mono text-[10px] font-bold"
          >
            Snapshot v4
          </text>
        </svg>
      </div>
    </div>
  );
}

export function LandingPage({
  isAuthenticated = false,
}: {
  isAuthenticated?: boolean;
}) {
  const [activeFormat, setActiveFormat] = useState<FormatKey>("sequence");
  const [activeGroup, setActiveGroup] = useState<string | null>("m2");
  const [specimenLocked, setSpecimenLocked] = useState(false);

  const specimen =
    SPECIMENS.find((item) => item.key === activeFormat) ?? SPECIMENS[0];

  const selectFormat = (key: FormatKey) => {
    setActiveFormat(key);
    const next = SPECIMENS.find((item) => item.key === key);
    const firstGroup = next?.lines.find((line) => line.group)?.group ?? null;
    setActiveGroup(firstGroup);
  };

  return (
    <div className="grid-paper min-h-screen w-full text-[var(--ink)] selection:bg-[#e9ffa3] selection:text-[#111111]">
      {/* Sticky Notebook Header */}
      <header className="ink-divider-bottom grid-paper sticky top-0 z-40 bg-[var(--paper-cream)]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-2.5 px-4 sm:gap-4 sm:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]"
              aria-label="Trace home"
            >
              <TraceLogo size={26} className="dark:invert" />
            </Link>

            <nav
              aria-label="Primary"
              className="hidden items-center gap-5 font-mono text-xs font-bold text-[var(--ink-mute)] md:flex"
            >
              <a
                href="#workbench"
                className="transition-colors hover:text-[var(--ink)] hover:underline"
              >
                Canvases
              </a>
              <a
                href="#architecture"
                className="transition-colors hover:text-[var(--ink)] hover:underline"
              >
                How it works
              </a>
              <a
                href="#permissions"
                className="transition-colors hover:text-[var(--ink)] hover:underline"
              >
                Permissions
              </a>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <ThemeToggle
              aria-label="Toggle color theme"
              className="paper-btn paper-btn--white flex h-8 w-8 items-center justify-center p-0"
            />
            {isAuthenticated ? (
              <Link
                href="/workspace"
                className="paper-btn paper-btn--lime paper-btn--shadow h-8.5 px-3 text-xs uppercase tracking-wider sm:px-3.5"
              >
                <span className="sm:hidden">Workspace</span>
                <span className="hidden sm:inline">Open workspace</span>
                <ArrowRight className="h-3.5 w-3.5 stroke-[2.4]" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="paper-btn paper-btn--ghost h-8.5 px-2.5 text-xs uppercase tracking-wider sm:px-3"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="paper-btn paper-btn--lime paper-btn--shadow h-8.5 px-2.5 text-xs uppercase tracking-wider sm:px-3.5"
                >
                  <span className="sm:hidden">Start</span>
                  <span className="hidden sm:inline">Start drafting</span>
                  <ArrowRight className="h-3.5 w-3.5 stroke-[2.4]" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-20 px-5 pt-10 pb-24 sm:px-8 sm:pt-14">
        {/* 1. Asymmetric Drafting Desk Hero */}
        <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-5 lg:col-span-7 lg:pt-2">
            <div className="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-mute)]">
              <span className="paper-box paper-box--sm paper-box--tan px-2 py-0.5 text-[10px] text-[var(--ink)]">
                YJS REAL-TIME
              </span>
              <span>Markdown · UML · Flow · Architecture · DBML</span>
            </div>

            <h1 className="font-notebook-title text-4xl leading-[1.06] font-bold tracking-tight text-[var(--ink)] sm:text-5xl lg:text-[54px]">
              Write the source.
              <br />
              Shape the diagram.
            </h1>

            <p className="max-w-xl font-mono text-xs leading-relaxed text-[var(--ink-mute)] sm:text-[13.5px]">
              Trace keeps technical documentation, database schemas, and system
              diagrams in one collaborative workspace. Edit text DSLs on the
              left or manipulate the rendered diagram on the right—every change
              stays in lockstep without polluting version history until you
              save.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isAuthenticated ? (
                <Link
                  href="/workspace"
                  className="paper-btn paper-btn--lime paper-btn--shadow h-11 px-5 text-xs uppercase tracking-wider"
                >
                  <span>Open your workspace</span>
                  <ArrowRight className="h-4 w-4 stroke-[2.4]" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className="paper-btn paper-btn--lime paper-btn--shadow h-11 px-5 text-xs uppercase tracking-wider"
                  >
                    <span>Create a workspace</span>
                    <ArrowRight className="h-4 w-4 stroke-[2.4]" />
                  </Link>
                  <Link
                    href="/login"
                    className="paper-btn paper-btn--white paper-btn--shadow h-11 px-5 text-xs uppercase tracking-wider"
                  >
                    Sign in to existing
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Right Project Sheet Index Card (clickable to switch workbench below) */}
          <div className="lg:col-span-5">
            <RoughBox
              seed={9}
              fill="var(--paper-sheet)"
              amp={1.35}
              rings="none"
              tape="none"
              bodyClassName="p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--ink)]/20 pb-3">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-mute)]">
                    Project Sheet · Active
                  </div>
                  <div className="font-notebook-title text-xl font-bold text-[var(--ink)]">
                    checkout-core
                  </div>
                </div>
                <span className="paper-box paper-box--sm paper-box--lime px-2 py-0.5 font-mono text-[10px] font-bold">
                  4 CANVASES
                </span>
              </div>

              <div className="mt-2 divide-y divide-dashed divide-[var(--ink)]/15">
                {PROJECT_INDEX_ITEMS.map((item) => {
                  const selected = activeFormat === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectFormat(item.key)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 px-2 py-2.5 text-left transition-colors",
                        selected
                          ? "bg-[#e9ffa3]/35 dark:bg-white/[0.06]"
                          : "hover:bg-[var(--paper-cream)]",
                      )}
                    >
                      <div className="min-w-0">
                        <div className="font-notebook-title truncate text-sm font-bold text-[var(--ink)]">
                          {item.title}
                        </div>
                        <div className="font-mono text-[10.5px] text-[var(--ink-mute)]">
                          {item.meta}
                        </div>
                      </div>
                      <span
                        className={cn(
                          "paper-box paper-box--sm shrink-0 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase",
                          item.stampClass,
                        )}
                      >
                        {item.stamp}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-dashed border-[var(--ink)]/20 pt-2.5 font-mono text-[10.5px] text-[var(--ink-mute)]">
                <span>Click a canvas to preview below</span>
                <span>↓ Workbench</span>
              </div>
            </RoughBox>
          </div>
        </section>

        {/* 2. Interactive 5-Format Split-Pane Workbench */}
        <section id="workbench" className="scroll-mt-20 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-notebook-title text-xl font-bold text-[var(--ink)] sm:text-2xl">
                Five independent canvases
              </h2>
              <span className="font-mono text-xs text-[var(--ink-mute)]">
                (interactive preview)
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Canvas formats"
              className="flex flex-wrap items-center gap-2"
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
                      "paper-btn h-8 px-3 text-xs",
                      active
                        ? "paper-btn--lime paper-btn--shadow"
                        : "paper-btn--white",
                    )}
                  >
                    {item.tabLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Authentic Straight-Bordered Split Canvas Workbench */}
          <div className="space-y-3">
            <div className="canvas-pane flex flex-wrap items-center justify-between gap-3 bg-[var(--paper-cream)] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "paper-box paper-box--sm px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                    specimen.stampClass,
                  )}
                >
                  {specimen.stamp}
                </span>
                <span className="font-notebook-title truncate text-base font-bold text-[var(--ink)]">
                  {specimen.fileName}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className="flex -space-x-1.5"
                  aria-label="Active collaborators"
                >
                  <span className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-full border-2 border-[#111111] bg-[#111111] font-mono text-[10px] font-bold text-[#E9FFA3]">
                    M
                  </span>
                  <span className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-full border-2 border-[#111111] bg-[#D3B8FC] font-mono text-[10px] font-bold text-[#111111]">
                    A
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[var(--ink-mute)]">
                  Draft synced
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left Source Pane */}
              <div className="canvas-pane flex flex-col overflow-hidden lg:col-span-5">
                <div className="flex items-center justify-between border-b border-[var(--ink)] bg-[var(--paper-cream)] px-3.5 py-2">
                  <span className="font-mono text-xs font-bold">Source</span>
                  <span className="font-mono text-[10.5px] text-[var(--ink-mute)]">
                    {specimenLocked ? "Read-only" : "CodeMirror + Yjs"}
                  </span>
                </div>

                <div className="flex-1 overflow-x-auto bg-[var(--paper-sheet)] py-3 font-mono text-xs leading-6">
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
                          "flex items-start px-3 transition-colors",
                          line.group && "cursor-pointer",
                          highlighted
                            ? "bg-[#e9ffa3]/45 text-[#111111] dark:bg-[#e9ffa3]/25 dark:text-[var(--ink)]"
                            : "hover:bg-[var(--paper-cream)]",
                        )}
                      >
                        <span className="w-7 shrink-0 select-none pr-2 text-right text-[11px] text-[var(--ink-faint)] tabular-nums">
                          {index + 1}
                        </span>
                        <pre className="whitespace-pre font-mono">
                          {line.text || " "}
                        </pre>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Rendered Diagram Pane */}
              <div className="canvas-pane flex flex-col overflow-hidden lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ink)] bg-[var(--paper-cream)] px-3.5 py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold">
                      {specimen.diagramHeading}
                    </span>
                    {specimenLocked && (
                      <span className="paper-box paper-box--sm paper-box--tan px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase">
                        Locked
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-pressed={specimenLocked}
                    onClick={() => setSpecimenLocked((prev) => !prev)}
                    className={cn(
                      "paper-btn h-7 px-2.5 text-[11px]",
                      specimenLocked ? "paper-btn--lime" : "paper-btn--white",
                    )}
                  >
                    {specimenLocked ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <LockOpen className="h-3 w-3" />
                    )}
                    <span>{specimenLocked ? "Locked" : "Lock"}</span>
                  </button>
                </div>

                <div className="border-b border-dashed border-[var(--ink)]/15 bg-[var(--paper-sheet)] px-3.5 py-1.5 font-mono text-[11px] text-[var(--ink-mute)]">
                  {specimen.hint}
                </div>

                <div className="flex min-h-[260px] flex-1 items-center justify-center bg-[var(--paper-sheet)] p-4">
                  <SpecimenDiagram
                    format={specimen.key}
                    activeGroup={activeGroup}
                    onSelectGroup={setActiveGroup}
                    locked={specimenLocked}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Three Core Architectural Mechanics */}
        <section id="architecture" className="scroll-mt-20 space-y-5">
          <div className="flex items-center gap-3">
            <h2 className="font-notebook-title text-xl font-bold text-[var(--ink)] sm:text-2xl">
              Built for engineering teams
            </h2>
            <div className="flex-1 border-t border-[var(--ink)]/15" />
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <RoughBox
              seed={13}
              fill="var(--paper-sheet)"
              rings="none"
              tape="none"
              bodyClassName="flex h-full flex-col justify-between p-5"
            >
              <div>
                <div className="mb-4 flex h-12 items-center justify-between border border-dashed border-[var(--ink)]/20 bg-[var(--paper-cream)] px-3">
                  <Workflow className="h-5 w-5 stroke-[2]" />
                  <span className="paper-box paper-box--sm paper-box--lime px-2 py-0.5 font-mono text-[10px] font-bold">
                    01 · SYNCED AST
                  </span>
                </div>
                <h3 className="font-notebook-title text-lg font-bold text-[var(--ink)]">
                  Two-way code &amp; visual editing
                </h3>
                <p className="mt-2 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                  Drag DBML tables, reorder UML sequence messages, or connect
                  architecture services visually—or write the DSL directly. Both
                  views mutate the same source text.
                </p>
              </div>
            </RoughBox>

            <RoughBox
              seed={21}
              fill="var(--paper-sheet)"
              rings="none"
              tape="none"
              bodyClassName="flex h-full flex-col justify-between p-5"
            >
              <div>
                <div className="mb-4 flex h-12 items-center justify-between border border-dashed border-[var(--ink)]/20 bg-[var(--paper-cream)] px-3">
                  <Layers className="h-5 w-5 stroke-[2]" />
                  <span className="paper-box paper-box--sm paper-box--purple px-2 py-0.5 font-mono text-[10px] font-bold">
                    02 · YJS ROOMS
                  </span>
                </div>
                <h3 className="font-notebook-title text-lg font-bold text-[var(--ink)]">
                  Isolated rooms &amp; offline drafts
                </h3>
                <p className="mt-2 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                  Each canvas runs in its own Hocuspocus WebSocket room with
                  live collaborator awareness, plus encrypted IndexedDB caching
                  so unsent drafts survive flaky networks.
                </p>
              </div>
            </RoughBox>

            <RoughBox
              seed={29}
              fill="var(--paper-sheet)"
              rings="none"
              tape="none"
              bodyClassName="flex h-full flex-col justify-between p-5"
            >
              <div>
                <div className="mb-4 flex h-12 items-center justify-between border border-dashed border-[var(--ink)]/20 bg-[var(--paper-cream)] px-3">
                  <GitBranch className="h-5 w-5 stroke-[2]" />
                  <span className="paper-box paper-box--sm paper-box--peach px-2 py-0.5 font-mono text-[10px] font-bold">
                    03 · SNAPSHOTS
                  </span>
                </div>
                <h3 className="font-notebook-title text-lg font-bold text-[var(--ink)]">
                  Noise-free version history
                </h3>
                <p className="mt-2 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                  Keystrokes and layout drags never spam history. Clicking Save
                  commits one immutable version with author and message, and
                  restores append a new auditable entry.
                </p>
              </div>
            </RoughBox>
          </div>
        </section>

        {/* 4. Ring-Bound Access & Permission Ledger */}
        <section id="permissions" className="scroll-mt-20 space-y-5">
          <div className="flex items-center gap-3">
            <h2 className="font-notebook-title text-xl font-bold text-[var(--ink)] sm:text-2xl">
              Server-enforced workspace permissions
            </h2>
            <div className="flex-1 border-t border-[var(--ink)]/15" />
          </div>

          <RoughBox
            seed={17}
            fill="var(--paper-sheet)"
            rings="full"
            tape="none"
            marginRule={true}
            className="w-full"
          >
            <div className="mx-3 my-4 sm:my-7 sm:mr-6 sm:ml-[58px]">
              <div className="paper-box paper-box--sm paper-box--tan hidden grid-cols-12 items-center gap-3 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider md:grid">
                <span className="col-span-2">Role</span>
                <span className="col-span-4">
                  Workspace &amp; Project Scope
                </span>
                <span className="col-span-3">Live Draft Room</span>
                <span className="col-span-3">Version History</span>
              </div>

              <div className="divide-y divide-dashed divide-[var(--ink)]/20">
                {ACCESS_ROWS.map((row) => (
                  <div
                    key={row.role}
                    className="grid grid-cols-1 gap-2 px-3 py-3.5 font-mono text-xs md:grid-cols-12 md:items-center md:gap-3 md:px-4"
                  >
                    <div className="md:col-span-2">
                      <span
                        className={cn(
                          "paper-box paper-box--sm inline-flex px-2.5 py-0.5 text-[10.5px] font-bold",
                          row.badgeClass,
                        )}
                      >
                        {row.role}
                      </span>
                    </div>
                    <div className="font-semibold text-[var(--ink)] md:col-span-4">
                      <span className="mr-1.5 text-[10px] font-bold uppercase text-[var(--ink-faint)] md:hidden">
                        Scope:
                      </span>
                      {row.scope}
                    </div>
                    <div className="text-[var(--ink-mute)] md:col-span-3">
                      <span className="mr-1.5 text-[10px] font-bold uppercase text-[var(--ink-faint)] md:hidden">
                        Drafts:
                      </span>
                      {row.drafts}
                    </div>
                    <div className="text-[var(--ink-mute)] md:col-span-3">
                      <span className="mr-1.5 text-[10px] font-bold uppercase text-[var(--ink-faint)] md:hidden">
                        Versions:
                      </span>
                      {row.versions}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </RoughBox>
        </section>

        {/* 5. Closing Drafting Sheet CTA */}
        <section>
          <RoughBox
            seed={31}
            fill="var(--paper-notepad)"
            rings="none"
            tape="none"
            ruled={true}
            marginRule={false}
            bodyClassName="flex flex-col items-start justify-between gap-6 px-6 py-8 sm:flex-row sm:items-center sm:px-9"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ink-mute)]">
                <FileText className="h-3.5 w-3.5" />
                <Database className="h-3.5 w-3.5" />
                <span>Default private workspace included</span>
              </div>
              <h2 className="font-notebook-title text-2xl font-bold text-[var(--ink)] sm:text-3xl">
                Ready to open a fresh project sheet?
              </h2>
              <p className="font-mono text-xs text-[var(--ink-mute)]">
                Start in your personal notebook or invite collaborators into a
                shared workspace.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <Link
                  href="/workspace"
                  className="paper-btn paper-btn--lime paper-btn--shadow h-11 px-5 text-xs uppercase tracking-wider"
                >
                  <span>Go to workspace</span>
                  <ArrowRight className="h-4 w-4 stroke-[2.4]" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="paper-btn paper-btn--white paper-btn--shadow h-11 px-4 text-xs uppercase tracking-wider"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className="paper-btn paper-btn--lime paper-btn--shadow h-11 px-5 text-xs uppercase tracking-wider"
                  >
                    <span>Create free account</span>
                    <ArrowRight className="h-4 w-4 stroke-[2.4]" />
                  </Link>
                </>
              )}
            </div>
          </RoughBox>
        </section>
      </main>

      {/* Colophon Footer */}
      <footer className="ink-divider-top bg-[var(--paper-cream)]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-6 font-mono text-xs text-[var(--ink-mute)] sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-3">
            <TraceLogo size={20} className="dark:invert" />
            <span>Collaborative technical documentation &amp; diagrams.</span>
          </div>
          <div className="flex items-center gap-5 font-bold text-[var(--ink)]">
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
