"use client";

import { useEffect, useLayoutEffect } from "react";
import { roughEdge } from "@/modules/workspace/RoughBox";

const PAPER_SELECTOR = ".paper-box, .paper-btn, .paper-input-wrap";
const PAD = 6;
const MAX_CACHE_ENTRIES = 600;

type PaperAssets = {
  fillMask: string;
  edgeLight: string;
  edgeDark: string;
};

const svgCache = new Map<string, PaperAssets>();

function toDataUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function buildPaperAssets(
  w: number,
  h: number,
  seed: number,
  isSmall: boolean,
  hasShadow: boolean,
): PaperAssets {
  const W = w + PAD * 2;
  const H = h + PAD * 2;
  const minDim = Math.min(w, h);
  const coarseAmp = Math.min(1.35, Math.max(0.48, minDim * 0.03));
  const fineAmp = Math.min(0.52, Math.max(0.18, minDim * 0.012));
  const coarseWave = minDim <= 34 ? 52 : 78;
  const fine = minDim <= 34 ? 5 : 6;
  const sw = isSmall ? 1.6 : 1.85;
  const sx = isSmall ? 2 : 3;
  const sy = isSmall ? 2.5 : 4;

  const d = roughEdge(W, H, seed, {
    inset: PAD + 0.85,
    fine,
    fineAmp,
    coarseWave,
    coarseAmp,
  });

  const fillMask = toDataUrl(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><path d='${d}' fill='#000'/></svg>`,
  );

  const edgeLight = toDataUrl(
    hasShadow
      ? `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><defs><mask id='m'><rect width='100%' height='100%' fill='#fff'/><path d='${d}' fill='#000'/></mask></defs><path d='${d}' transform='translate(${sx} ${sy})' fill='rgba(21,20,15,0.12)' mask='url(#m)'/><path d='${d}' fill='none' stroke='#111111' stroke-width='${sw}' stroke-linecap='round' stroke-linejoin='round'/></svg>`
      : `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><path d='${d}' fill='none' stroke='#111111' stroke-width='${sw}' stroke-linecap='round' stroke-linejoin='round'/></svg>`,
  );

  const edgeDark = toDataUrl(
    hasShadow
      ? `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><defs><mask id='m'><rect width='100%' height='100%' fill='#fff'/><path d='${d}' fill='#000'/></mask></defs><path d='${d}' transform='translate(${sx} ${sy})' fill='rgba(0,0,0,0.48)' mask='url(#m)'/><path d='${d}' fill='none' stroke='rgba(250,247,242,0.88)' stroke-width='${sw}' stroke-linecap='round' stroke-linejoin='round'/></svg>`
      : `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><path d='${d}' fill='none' stroke='rgba(250,247,242,0.88)' stroke-width='${sw}' stroke-linecap='round' stroke-linejoin='round'/></svg>`,
  );

  return { fillMask, edgeLight, edgeDark };
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Keeps every `.paper-box`, `.paper-btn`, and `.paper-input-wrap` rendered with
 * crisp vector quadratic-Bezier `roughEdge` SVG paths matching `<RoughBox />`.
 */
export function PaperBorderEngine() {
  useIsomorphicLayoutEffect(() => {
    const observed = new WeakSet<HTMLElement>();
    const seedMap = new WeakMap<HTMLElement, number>();
    const keyMap = new WeakMap<HTMLElement, string>();
    let seedCounter = 0;

    const syncElement = (el: HTMLElement) => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (w <= 0 || h <= 0) return;

      let seed = seedMap.get(el);
      if (seed === undefined) {
        seedCounter = (seedCounter + 1) % 12;
        seed = 7 + seedCounter * 5;
        seedMap.set(el, seed);
      }

      const isSmall =
        el.classList.contains("paper-box--sm") || Math.min(w, h) <= 28;
      const hasShadow =
        el.classList.contains("paper-box--shadow") ||
        el.classList.contains("paper-btn--shadow");

      const cacheKey = `${w}x${h}:${seed}:${isSmall ? 1 : 0}:${hasShadow ? 1 : 0}`;
      if (keyMap.get(el) === cacheKey) return;
      keyMap.set(el, cacheKey);

      let assets = svgCache.get(cacheKey);
      if (!assets) {
        if (svgCache.size >= MAX_CACHE_ENTRIES) {
          const oldest = svgCache.keys().next().value;
          if (oldest !== undefined) svgCache.delete(oldest);
        }
        assets = buildPaperAssets(w, h, seed, isSmall, hasShadow);
        svgCache.set(cacheKey, assets);
      }

      el.style.setProperty("--paper-fill-mask", assets.fillMask);
      el.style.setProperty("--paper-edge-light", assets.edgeLight);
      el.style.setProperty("--paper-edge-dark", assets.edgeDark);
      if (el.dataset.paperReady !== "1") {
        el.dataset.paperReady = "1";
      }
    };

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target instanceof HTMLElement) {
          syncElement(entry.target);
        }
      }
    });

    const registerTree = (root: ParentNode) => {
      if (root instanceof HTMLElement && root.matches(PAPER_SELECTOR)) {
        if (!observed.has(root)) {
          observed.add(root);
          ro.observe(root);
        }
        syncElement(root);
      }
      const matches = root.querySelectorAll<HTMLElement>(PAPER_SELECTOR);
      for (const el of matches) {
        if (!observed.has(el)) {
          observed.add(el);
          ro.observe(el);
        }
        syncElement(el);
      }
    };

    registerTree(document.body);

    const mo = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList") {
          for (const node of mutation.addedNodes) {
            if (node instanceof HTMLElement) {
              registerTree(node);
            }
          }
        } else if (
          mutation.type === "attributes" &&
          mutation.target instanceof HTMLElement
        ) {
          const target = mutation.target;
          if (target.matches(PAPER_SELECTOR)) {
            if (!observed.has(target)) {
              observed.add(target);
              ro.observe(target);
            }
            syncElement(target);
          }
        }
      }
    });

    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      mo.disconnect();
      ro.disconnect();
    };
  }, []);

  return null;
}
