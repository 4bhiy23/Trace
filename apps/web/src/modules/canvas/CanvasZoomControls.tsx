"use client";

import { type RefObject, useEffect, useState } from "react";
import { Focus, Minus, Plus } from "lucide-react";

interface CanvasZoomControlsProps {
  zoom: number;
  minZoom?: number;
  maxZoom?: number;
  disabled?: boolean;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFit: () => void;
}

export function CanvasZoomControls({
  zoom,
  minZoom = 0.1,
  maxZoom = 4,
  disabled = false,
  onZoomOut,
  onZoomIn,
  onFit,
}: CanvasZoomControlsProps) {
  return (
    <div className="absolute right-3.5 bottom-3.5 z-10 select-none">
      <div
        className="paper-box paper-box--sm paper-box--white paper-box--shadow inline-flex items-center gap-0.5 px-1.5 py-1 text-[var(--ink)]"
        role="group"
        aria-label="Zoom controls"
      >
        <button
          type="button"
          title="Zoom out"
          aria-label="Zoom out"
          disabled={disabled || zoom <= minZoom + 0.001}
          onClick={onZoomOut}
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center rounded-sm px-2 text-[var(--ink)] transition-colors hover:enabled:bg-[var(--paper-tan)] disabled:cursor-default disabled:opacity-45"
        >
          <Minus size={16} aria-hidden="true" />
        </button>
        <output
          aria-label="Zoom level"
          className="min-w-[3.15rem] text-center font-mono text-xs font-semibold text-[var(--ink)] tabular-nums"
        >
          {Math.round(zoom * 100)}%
        </output>
        <button
          type="button"
          title="Zoom in"
          aria-label="Zoom in"
          disabled={disabled || zoom >= maxZoom - 0.001}
          onClick={onZoomIn}
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center rounded-sm px-2 text-[var(--ink)] transition-colors hover:enabled:bg-[var(--paper-tan)] disabled:cursor-default disabled:opacity-45"
        >
          <Plus size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          title="Fit diagram"
          aria-label="Fit diagram"
          disabled={disabled}
          onClick={onFit}
          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1.5 border-l border-[var(--line)] pl-2.5 pr-2 font-mono text-xs font-bold whitespace-nowrap text-[var(--ink)] transition-colors hover:enabled:bg-[var(--paper-tan)] disabled:cursor-default disabled:opacity-45"
        >
          <Focus size={16} aria-hidden="true" />
          <span>Fit</span>
        </button>
      </div>
    </div>
  );
}

function readVisimerScale(container: HTMLElement): number | null {
  const svg = container.querySelector<SVGSVGElement>(".mw-svg-host svg");
  if (!svg) return null;
  const match = /scale\(([0-9.eE+-]+)\)/.exec(svg.style.transform);
  if (!match) return null;
  const value = Number.parseFloat(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function useVisimerZoom(
  containerRef: RefObject<HTMLDivElement | null>,
): number {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const sync = () => {
      const next = readVisimerScale(container);
      if (next !== null) setZoom(next);
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["style"],
    });

    return () => observer.disconnect();
  }, [containerRef]);

  return zoom;
}
