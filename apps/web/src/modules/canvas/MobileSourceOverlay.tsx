"use client";

import { useState } from "react";
import { Check, Code2, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileSourceToggleButton({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={onToggle}
      className={cn(
        "paper-btn h-7.5 px-2.5 font-mono text-[11px] font-bold",
        open ? "paper-btn--lime" : "paper-btn--white",
      )}
    >
      <Code2 className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
      <span>{open ? "Diagram" : "Source"}</span>
    </button>
  );
}

export function MobileSourceOverlay({
  open,
  label,
  source,
}: {
  open: boolean;
  label: string;
  source: string;
}) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-[var(--canvas-paper)]">
      <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--canvas-rule)] px-3 py-2">
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--ink-mute)]">
          {label}
        </span>
        {source.trim() && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="paper-btn paper-btn--white h-7 px-2.5 font-mono text-[11px] font-bold"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 stroke-[2.4]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 stroke-[2.2]" aria-hidden="true" />
            )}
            <span>{copied ? "Copied" : "Copy source"}</span>
          </button>
        )}
      </div>
      <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-[var(--ink)]">
        <code>{source || "This canvas is empty."}</code>
      </pre>
    </div>
  );
}
