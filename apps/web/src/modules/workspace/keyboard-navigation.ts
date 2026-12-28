import type React from "react";

/**
 * Checks whether a keyboard event originated from an editable control or
 * interactive form element where character/navigation keys should not be captured.
 */
export function isEditableEventTarget(
  event: KeyboardEvent | React.KeyboardEvent,
): boolean {
  const rawTarget =
    "composedPath" in event && typeof event.composedPath === "function"
      ? event.composedPath()[0]
      : event.target;

  if (!(rawTarget instanceof HTMLElement)) return false;

  if (
    rawTarget.isContentEditable ||
    rawTarget.matches(
      'input, textarea, select, [contenteditable="true"], [role="textbox"], [role="slider"], [role="combobox"]',
    )
  ) {
    return true;
  }

  return Boolean(rawTarget.closest(".cm-editor"));
}

type Direction = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const DIRECTION_KEYS = new Set<string>([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
]);

export function isDirectionKey(key: string): key is Direction {
  return DIRECTION_KEYS.has(key);
}

/**
 * Matches an Option (⌥ on Mac) or Ctrl+Shift shortcut using physical key codes (`event.code`),
 * avoiding macOS Option-character substitution (e.g. ⌥F → ƒ, ⌥L → ¬, ⌥1 → ¡) and
 * never colliding with browser shortcuts (⌘N, ⌘F, ⌘L, ⌘1–9, Ctrl+N, etc.).
 */
export function matchesOptionShortcut(
  event: KeyboardEvent | React.KeyboardEvent,
  code: string,
): boolean {
  const isOptionOnly =
    event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey;
  const isCtrlShiftOnly =
    event.ctrlKey && event.shiftKey && !event.metaKey && !event.altKey;
  return (isOptionOnly || isCtrlShiftOnly) && event.code === code;
}

/**
 * Measures the outer card shell (`[data-nav-card]`) when present so that full-width
 * skeleton buttons and inline title links share identical 2D grid bounding boxes.
 */
function getItemRect(el: HTMLElement): DOMRect {
  const cardShell = el.closest<HTMLElement>("[data-nav-card]");
  return (cardShell ?? el).getBoundingClientRect();
}

/**
 * Edge-based 2D spatial candidate selection using live card bounding rectangles.
 * Preserves native viewport scrolling when no candidate exists in the pressed direction.
 */
export function findSpatialCandidate(
  current: HTMLElement,
  candidates: HTMLElement[],
  direction: Direction,
): HTMLElement | null {
  const currentRect = getItemRect(current);
  const tolerance = 4;

  const visibleCandidates = candidates.filter((el) => {
    if (el === current) return false;
    const measureNode = el.closest<HTMLElement>("[data-nav-card]") ?? el;
    if (
      typeof measureNode.checkVisibility === "function" &&
      !measureNode.checkVisibility()
    ) {
      return false;
    }
    const r = measureNode.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });

  type Scored = {
    el: HTMLElement;
    overlaps: boolean;
    gap: number;
    perpOffset: number;
  };

  const directional: Scored[] = [];

  const curCenterX = (currentRect.left + currentRect.right) / 2;
  const curCenterY = (currentRect.top + currentRect.bottom) / 2;

  for (const el of visibleCandidates) {
    const rect = getItemRect(el);
    let inDirection = false;
    let gap = 0;
    let overlaps = false;
    let perpOffset = 0;

    if (direction === "ArrowRight") {
      inDirection = rect.left >= currentRect.right - tolerance;
      gap = Math.max(0, rect.left - currentRect.right);
      overlaps =
        Math.min(rect.bottom, currentRect.bottom) >
        Math.max(rect.top, currentRect.top) + tolerance;
      perpOffset = Math.abs((rect.top + rect.bottom) / 2 - curCenterY);
    } else if (direction === "ArrowLeft") {
      inDirection = rect.right <= currentRect.left + tolerance;
      gap = Math.max(0, currentRect.left - rect.right);
      overlaps =
        Math.min(rect.bottom, currentRect.bottom) >
        Math.max(rect.top, currentRect.top) + tolerance;
      perpOffset = Math.abs((rect.top + rect.bottom) / 2 - curCenterY);
    } else if (direction === "ArrowDown") {
      inDirection = rect.top >= currentRect.bottom - tolerance;
      gap = Math.max(0, rect.top - currentRect.bottom);
      overlaps =
        Math.min(rect.right, currentRect.right) >
        Math.max(rect.left, currentRect.left) + tolerance;
      perpOffset = Math.abs((rect.left + rect.right) / 2 - curCenterX);
    } else if (direction === "ArrowUp") {
      inDirection = rect.bottom <= currentRect.top + tolerance;
      gap = Math.max(0, currentRect.top - rect.bottom);
      overlaps =
        Math.min(rect.right, currentRect.right) >
        Math.max(rect.left, currentRect.left) + tolerance;
      perpOffset = Math.abs((rect.left + rect.right) / 2 - curCenterX);
    }

    if (inDirection) {
      directional.push({ el, overlaps, gap, perpOffset });
    }
  }

  if (directional.length === 0) return null;

  const aligned = directional.filter((item) => item.overlaps);
  if (aligned.length > 0) {
    aligned.sort((a, b) => a.gap - b.gap || a.perpOffset - b.perpOffset);
    return aligned[0].el;
  }

  const weight = 2.5;
  directional.sort(
    (a, b) => a.gap + weight * a.perpOffset - (b.gap + weight * b.perpOffset),
  );
  return directional[0].el;
}

/**
 * Focuses the currently active (or first) card inside `[data-nav-grid]` when
 * the user presses an arrow key while nothing interactive is focused yet.
 */
export function focusActiveGridCard(): boolean {
  const grid = document.querySelector<HTMLElement>("[data-nav-grid]");
  if (!grid) return false;
  const activeItem =
    grid.querySelector<HTMLElement>('[data-nav-item][tabindex="0"]') ??
    grid.querySelector<HTMLElement>("[data-nav-item]");
  if (!activeItem) return false;
  activeItem.focus();
  activeItem.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

/**
 * Handles arrow-key spatial navigation and Home/End (or ⌘+Arrow) jumps across a container's
 * primary item controls (`[data-nav-item]`), updating roving tabindex.
 */
export function handleSpatialContainerKeyDown(
  event: React.KeyboardEvent<HTMLElement>,
  onActiveItemChange?: (index: number) => void,
) {
  if (event.defaultPrevented || event.ctrlKey || event.shiftKey) {
    return;
  }

  const isMetaJump =
    event.metaKey &&
    !event.altKey &&
    (event.key === "ArrowUp" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowRight");

  if ((event.metaKey || event.altKey) && !isMetaJump) {
    return;
  }

  const rawTarget =
    typeof event.nativeEvent.composedPath === "function"
      ? event.nativeEvent.composedPath()[0]
      : event.target;
  if (!(rawTarget instanceof HTMLElement)) return;
  if (
    rawTarget.matches(
      ':read-write, input, textarea, select, [role="slider"], [role="textbox"]',
    ) ||
    rawTarget.closest('[role="menu"]')
  ) {
    return;
  }

  const container = event.currentTarget;
  const items = Array.from(
    container.querySelectorAll<HTMLElement>("[data-nav-item]"),
  );
  if (items.length === 0) return;

  // Support starting navigation even if a secondary control inside a card had focus
  let currentEl = items.includes(rawTarget) ? rawTarget : null;
  if (!currentEl) {
    const parentCard = rawTarget.closest<HTMLElement>("[data-nav-card]");
    currentEl =
      parentCard?.querySelector<HTMLElement>("[data-nav-item]") ?? null;
  }
  if (!currentEl) return;

  let nextEl: HTMLElement | null;

  if (
    event.key === "Home" ||
    (isMetaJump && (event.key === "ArrowUp" || event.key === "ArrowLeft"))
  ) {
    nextEl = items[0] ?? null;
  } else if (
    event.key === "End" ||
    (isMetaJump && (event.key === "ArrowDown" || event.key === "ArrowRight"))
  ) {
    nextEl = items[items.length - 1] ?? null;
  } else if (isDirectionKey(event.key)) {
    nextEl = findSpatialCandidate(currentEl, items, event.key);
  } else {
    return;
  }

  if (!nextEl || nextEl === currentEl) return;

  event.preventDefault();
  const nextIndex = items.indexOf(nextEl);
  items.forEach((item, idx) => {
    item.tabIndex = idx === nextIndex ? 0 : -1;
  });
  onActiveItemChange?.(nextIndex);
  nextEl.focus();
  (nextEl.closest<HTMLElement>("[data-nav-card]") ?? nextEl).scrollIntoView({
    block: "nearest",
    inline: "nearest",
  });
}

/**
 * Handles keyboard navigation inside an open card action menu (`role="menu"`).
 * Cycles focus across `[role="menuitem"]` buttons with ArrowUp/ArrowDown, jumps
 * with Home/End, and closes on Escape or Tab.
 */
export function handleActionMenuKeyDown(
  event: React.KeyboardEvent<HTMLElement>,
  onClose: () => void,
) {
  if (
    event.key !== "ArrowDown" &&
    event.key !== "ArrowUp" &&
    event.key !== "Home" &&
    event.key !== "End" &&
    event.key !== "Escape" &&
    event.key !== "Tab"
  ) {
    return;
  }

  event.stopPropagation();

  if (event.key === "Escape" || event.key === "Tab") {
    event.preventDefault();
    onClose();
    return;
  }

  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
  ).filter((el) => !el.hasAttribute("disabled"));
  if (items.length === 0) return;

  event.preventDefault();
  const currentIndex = items.indexOf(event.target as HTMLElement);
  let nextIndex = 0;

  if (event.key === "ArrowDown") {
    nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
  } else if (event.key === "ArrowUp") {
    nextIndex =
      currentIndex === -1
        ? items.length - 1
        : (currentIndex - 1 + items.length) % items.length;
  } else if (event.key === "Home") {
    nextIndex = 0;
  } else if (event.key === "End") {
    nextIndex = items.length - 1;
  }

  items[nextIndex]?.focus();
}
