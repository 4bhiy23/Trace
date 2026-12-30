"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowUpRight,
  FileText,
  Globe,
  Link2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  canvasRenameSchema,
  type CanvasSummary,
  type CanvasType,
  type PublicCanvasSummary,
  type UmlSubtype,
} from "@trace/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { canvasApi, canvasHref } from "@/modules/canvas/canvas-api";
import type { SortField, SortDirection } from "./types";
import { RoughBox } from "./RoughBox";
import { cn } from "@/lib/utils";
import {
  handleActionMenuKeyDown,
  handleSpatialContainerKeyDown,
} from "./keyboard-navigation";

type CanvasCardItem = PublicCanvasSummary & { isPublic?: boolean };

interface FilesTableProps {
  files: CanvasCardItem[];
  sortField?: SortField;
  sortDirection?: SortDirection;
  onSort?: (field: SortField) => void;
  getCanvasHref?: (fileId: string) => string;
  readOnly?: boolean;
  isProjectPublic?: boolean;
  onOpenNewFileModal?: () => void;
  onRenameCanvas?: (
    file: CanvasSummary,
    newName: string,
  ) => Promise<void> | void;
  onToggleCanvasPublic?: (
    file: CanvasSummary,
    isPublic: boolean,
  ) => Promise<void> | void;
  onCopyCanvasPublicLink?: (fileId: string) => void;
  onCopyProjectPublicLink?: () => void;
  onCanvasDeleted?: (file: CanvasSummary) => void;
}

function CanvasSchematic({
  type,
  subtype,
}: {
  type: CanvasType;
  subtype?: UmlSubtype | null;
}) {
  if (type === "flow") {
    return (
      <svg
        viewBox="0 0 180 62"
        className="h-14 w-full max-w-[164px] text-[var(--ink)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect
          x="14"
          y="20"
          width="34"
          height="22"
          rx="2"
          fill="var(--paper-sheet)"
        />
        <line x1="21" y1="31" x2="41" y2="31" strokeOpacity="0.45" />
        <polygon points="90,13 111,31 90,49 69,31" fill="#E9FFA3" />
        <rect
          x="132"
          y="20"
          width="34"
          height="22"
          rx="11"
          fill="var(--paper-sheet)"
        />
        <line x1="140" y1="31" x2="158" y2="31" strokeOpacity="0.45" />
        <path d="M48 31 H69 M111 31 H132" strokeDasharray="3 2.5" />
      </svg>
    );
  }

  if (type === "architecture") {
    return (
      <svg
        viewBox="0 0 180 62"
        className="h-14 w-full max-w-[164px] text-[var(--ink)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="14" y="13" width="36" height="36" fill="var(--paper-sheet)" />
        <line x1="21" y1="23" x2="43" y2="23" strokeOpacity="0.45" />
        <line x1="21" y1="31" x2="38" y2="31" strokeOpacity="0.35" />
        <rect x="70" y="12" width="38" height="16" fill="#D3B8FC" />
        <rect x="70" y="33" width="38" height="16" fill="var(--paper-sheet)" />
        <ellipse cx="146" cy="19" rx="16" ry="5.5" fill="var(--paper-sheet)" />
        <path
          d="M130 19 V42 C130 45.5 162 45.5 162 42 V19"
          fill="var(--paper-sheet)"
        />
        <ellipse cx="146" cy="19" rx="16" ry="5.5" fill="var(--paper-sheet)" />
        <path d="M50 31 H62 V20 H70 M62 31 V41 H70 M108 20 H130" />
      </svg>
    );
  }

  if (type === "dbml") {
    return (
      <svg
        viewBox="0 0 180 62"
        className="h-14 w-full max-w-[164px] text-[var(--ink)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="18" y="11" width="50" height="39" fill="var(--paper-sheet)" />
        <rect x="18" y="11" width="50" height="11" fill="#FFC4A3" />
        <line x1="24" y1="30" x2="58" y2="30" strokeOpacity="0.4" />
        <line x1="24" y1="39" x2="50" y2="39" strokeOpacity="0.4" />

        <rect x="112" y="13" width="50" height="37" fill="var(--paper-sheet)" />
        <line x1="112" y1="24" x2="162" y2="24" />
        <line x1="118" y1="32" x2="152" y2="32" strokeOpacity="0.4" />
        <line x1="118" y1="40" x2="144" y2="40" strokeOpacity="0.4" />

        <path d="M68 30 C88 30, 92 38, 112 38" />
        <path d="M107 34 L112 38 L107 42" />
      </svg>
    );
  }

  if (type === "uml") {
    if (subtype === "sequence") {
      return (
        <svg
          viewBox="0 0 180 62"
          className="h-14 w-full max-w-[164px] text-[var(--ink)]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="24" y="8" width="38" height="13" fill="#E9FFA3" />
          <rect
            x="118"
            y="8"
            width="38"
            height="13"
            fill="var(--paper-sheet)"
          />
          <line
            x1="43"
            y1="21"
            x2="43"
            y2="54"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.55"
          />
          <line
            x1="137"
            y1="21"
            x2="137"
            y2="54"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.55"
          />
          <path d="M43 32 H135" />
          <path d="M130 28.5 L136 32 L130 35.5" />
          <path d="M137 44 H45" strokeDasharray="3 2.5" />
          <path d="M50 40.5 L44 44 L50 47.5" />
        </svg>
      );
    }

    return (
      <svg
        viewBox="0 0 180 62"
        className="h-14 w-full max-w-[164px] text-[var(--ink)]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="18" y="11" width="52" height="39" fill="var(--paper-sheet)" />
        <rect x="18" y="11" width="52" height="11" fill="#E9FFA3" />
        <line x1="18" y1="35" x2="70" y2="35" strokeOpacity="0.45" />

        <rect x="110" y="11" width="52" height="39" fill="var(--paper-sheet)" />
        <line x1="110" y1="22" x2="162" y2="22" />
        <line x1="110" y1="35" x2="162" y2="35" strokeOpacity="0.45" />

        <line x1="78" y1="31" x2="110" y2="31" />
        <polygon points="70,31 78,26.5 78,35.5" fill="var(--paper-sheet)" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 180 62"
      className="h-14 w-full max-w-[164px] text-[var(--ink)]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line
        x1="28"
        y1="8"
        x2="28"
        y2="54"
        stroke="#D14B3A"
        strokeOpacity="0.35"
      />
      <line x1="38" y1="16" x2="92" y2="16" strokeWidth="2.4" />
      <line x1="38" y1="27" x2="152" y2="27" strokeOpacity="0.45" />
      <line x1="38" y1="36" x2="140" y2="36" strokeOpacity="0.45" />
      <line x1="38" y1="45" x2="112" y2="45" strokeOpacity="0.45" />
    </svg>
  );
}

function getBadgeStyle(type: CanvasType) {
  if (type === "uml" || type === "flow") return "paper-box--lime";
  if (type === "architecture") return "paper-box--purple";
  if (type === "dbml") return "paper-box--peach";
  return "paper-box--notepad";
}

function getBadgeLabel(type: CanvasType, subtype?: UmlSubtype | null) {
  if (type === "uml" && subtype === "sequence") return "SEQUENCE";
  return type.toUpperCase();
}

export function FilesTable({
  files,
  getCanvasHref = canvasHref,
  readOnly = false,
  isProjectPublic = false,
  onOpenNewFileModal,
  onRenameCanvas,
  onToggleCanvasPublic,
  onCopyCanvasPublicLink,
  onCopyProjectPublicLink,
  onCanvasDeleted,
}: FilesTableProps) {
  const router = useRouter();
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [canvasToDelete, setCanvasToDelete] = useState<CanvasSummary | null>(
    null,
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [activeNavIndex, setActiveNavIndex] = useState(0);
  const canCreate = Boolean(onOpenNewFileModal);
  const totalNavItems = (canCreate ? 1 : 0) + files.length;
  const effectiveActiveIndex =
    totalNavItems > 0 ? Math.min(activeNavIndex, totalNavItems - 1) : 0;
  const renameInputRef = useRef<HTMLInputElement>(null);
  const ignoreBlurRef = useRef(false);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionTapIdRef = useRef<string | null>(null);

  const focusCardItem = useCallback((fileId: string) => {
    const card = Array.from(
      gridRef.current?.querySelectorAll<HTMLElement>("[data-card-id]") ?? [],
    ).find((el) => el.dataset.cardId === fileId);
    card?.querySelector<HTMLElement>("[data-nav-item]")?.focus();
  }, []);

  const closeMenuAndRefocus = useCallback(
    (fileId: string) => {
      setActiveMenuId(null);
      requestAnimationFrame(() => focusCardItem(fileId));
    },
    [focusCardItem],
  );

  useEffect(() => {
    if (!activeMenuId) return;
    const frame = requestAnimationFrame(() => {
      menuRef.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [activeMenuId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingId) {
        optionTapIdRef.current = null;
        return;
      }
      if (e.key === "Alt") {
        if (e.repeat || e.metaKey || e.ctrlKey || e.shiftKey) {
          optionTapIdRef.current = null;
          return;
        }
        if (activeMenuId) {
          optionTapIdRef.current = activeMenuId;
          return;
        }
        const active = document.activeElement as HTMLElement | null;
        const card = active?.closest<HTMLElement>("[data-card-id]");
        if (card && gridRef.current?.contains(card) && card.dataset.cardId) {
          optionTapIdRef.current = card.dataset.cardId;
        } else {
          optionTapIdRef.current = null;
        }
      } else {
        optionTapIdRef.current = null;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "Alt") return;
      const targetId = optionTapIdRef.current;
      optionTapIdRef.current = null;
      if (!targetId) return;
      e.preventDefault();
      if (activeMenuId === targetId) {
        closeMenuAndRefocus(targetId);
      } else {
        setActiveMenuId(targetId);
      }
    };

    const onBlur = () => {
      optionTapIdRef.current = null;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [activeMenuId, closeMenuAndRefocus, editingId]);

  useEffect(() => {
    if (!editingId) return;
    const input = renameInputRef.current;
    if (!input) return;
    input.focus();
    input.select();
  }, [editingId]);

  const startEditing = (file: CanvasSummary) => {
    ignoreBlurRef.current = false;
    setEditingId(file.id);
    setDraftName(file.name);
  };

  const cancelEditing = () => {
    ignoreBlurRef.current = true;
    setEditingId(null);
    setDraftName("");
  };

  const commitEditing = async (file: CanvasSummary) => {
    if (savingId === file.id) return;
    ignoreBlurRef.current = true;
    const parsed = canvasRenameSchema.safeParse({ name: draftName });
    if (!parsed.success || parsed.data.name === file.name || !onRenameCanvas) {
      setEditingId(null);
      setDraftName("");
      return;
    }
    setSavingId(file.id);
    try {
      await onRenameCanvas(file, parsed.data.name);
      setEditingId(null);
      setDraftName("");
    } catch {
      ignoreBlurRef.current = false;
      requestAnimationFrame(() => renameInputRef.current?.focus());
    } finally {
      setSavingId(null);
    }
  };
  const deletion = useMutation({
    mutationFn: (file: CanvasSummary) => canvasApi.remove(file.id),
    onSuccess: (_result, file) => {
      onCanvasDeleted?.(file);
      setCanvasToDelete(null);
    },
  });

  return (
    <div className="pt-1 pb-8 select-none">
      {files.length === 0 && !onOpenNewFileModal ? (
        <RoughBox
          seed={11}
          fill="var(--paper-sheet)"
          amp={1.45}
          rings="none"
          tape="none"
          ruled={true}
          marginRule={false}
          shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
          className="w-full"
        >
          <div className="px-6 py-14 text-center">
            <FileText className="mx-auto mb-3 h-7 w-7 stroke-[1.6] text-[var(--ink-mute)]" />
            <p className="font-notebook-title text-xl font-bold text-[var(--ink)]">
              No canvases yet
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--ink-mute)]">
              Canvases in this project will appear here.
            </p>
          </div>
        </RoughBox>
      ) : (
        <div
          ref={gridRef}
          data-nav-grid="canvases"
          role="grid"
          aria-label="Canvases"
          onKeyDown={(e) => handleSpatialContainerKeyDown(e, setActiveNavIndex)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
        >
          {/* Skeleton Canvas Card to Add a New Canvas */}
          {onOpenNewFileModal && (
            <div
              role="row"
              data-nav-card="true"
              className="rounded-sm has-[[data-nav-item]:focus]:outline-2 has-[[data-nav-item]:focus]:outline-offset-4 has-[[data-nav-item]:focus]:outline-[var(--ink)] has-[[data-nav-item]:focus]:[&_.rough-stroke-main]:opacity-100!"
            >
              <RoughBox
                seed={5}
                fill="color-mix(in srgb, var(--paper-notepad) 52%, transparent)"
                amp={1.45}
                rings="none"
                tape="none"
                ruled={false}
                dashed={true}
                shadow={false}
                className="group h-full transition-all duration-150 hover:-translate-y-0.5 hover:[&_.rough-stroke-main]:opacity-100!"
                bodyClassName="h-full"
              >
                <div role="gridcell" className="h-full">
                  <button
                    type="button"
                    data-nav-item="true"
                    tabIndex={effectiveActiveIndex === 0 ? 0 : -1}
                    onFocus={() => setActiveNavIndex(0)}
                    onClick={onOpenNewFileModal}
                    className="flex h-full min-h-[178px] w-full cursor-pointer flex-col justify-between p-3.5 text-left outline-none"
                  >
                    <div>
                      {/* Skeleton Schematic Well */}
                      <div className="relative mb-3 flex h-20 items-center justify-center border border-dashed border-[var(--ink)]/20 bg-[var(--paper-cream)]/60 px-3 py-3 transition-colors group-hover:border-[var(--ink)]/40 group-hover:bg-[#e9ffa3]/22 dark:group-hover:bg-white/[0.05]">
                        {/* Faint ghost skeleton lines behind the + button */}
                        <svg
                          viewBox="0 0 180 62"
                          className="pointer-events-none absolute inset-0 h-full w-full text-[var(--ink)] opacity-[0.12] transition-opacity group-hover:opacity-[0.2]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeDasharray="3 3"
                          aria-hidden="true"
                        >
                          <rect x="20" y="14" width="44" height="34" />
                          <rect x="116" y="14" width="44" height="34" />
                          <line x1="64" y1="31" x2="116" y2="31" />
                        </svg>

                        <div className="paper-box paper-box--sm paper-box--white group-hover:paper-box--lime paper-box--shadow relative z-10 flex h-9 w-9 items-center justify-center transition-transform duration-150 group-hover:scale-105">
                          <Plus className="h-4 w-4 stroke-[2.6]" />
                        </div>
                      </div>

                      {/* Skeleton Title + Ghost Placeholder Bar */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-notebook-title text-base leading-snug font-bold text-[var(--ink-mute)] transition-colors group-hover:text-[var(--ink)] sm:text-[17px]">
                          New canvas
                        </span>
                      </div>
                    </div>

                    {/* Skeleton Footer matching sibling card baselines */}
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-[var(--ink)]/15 pt-2.5">
                      <span className="font-mono text-[11px] text-[var(--ink-faint)] transition-colors group-hover:text-[var(--ink-mute)]">
                        Add document or diagram
                      </span>
                      <kbd className="font-mono text-[10px] font-semibold text-[var(--ink-faint)]">
                        N / ⌥N
                      </kbd>
                    </div>
                  </button>
                </div>
              </RoughBox>
            </div>
          )}

          {files.map((file, idx) => {
            const navIdx = (canCreate ? 1 : 0) + idx;
            const isMenuOpen = activeMenuId === file.id;
            const editedDate = new Date(file.updatedAt).toLocaleDateString(
              "en-GB",
            );
            const createdDate = new Date(file.createdAt).toLocaleDateString(
              "en-GB",
            );

            return (
              <div
                key={file.id}
                role="row"
                data-nav-card="true"
                data-card-id={file.id}
                className={cn(
                  "rounded-sm has-[[data-nav-item]:focus]:outline-2 has-[[data-nav-item]:focus]:outline-offset-4 has-[[data-nav-item]:focus]:outline-[var(--ink)]",
                  isMenuOpen && "relative z-30",
                )}
              >
                <RoughBox
                  seed={11 + idx * 7}
                  fill="var(--paper-sheet)"
                  amp={1.45}
                  rings="none"
                  tape="none"
                  ruled={false}
                  shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.14))"
                  className={cn(
                    "group h-full transition-transform duration-150 hover:-translate-y-0.5",
                    isMenuOpen && "z-30",
                  )}
                  bodyClassName="flex h-full flex-col justify-between p-3.5"
                >
                  <div role="gridcell">
                    {/* Schematic Preview Frame */}
                    <div className="relative mb-3 flex h-20 items-center justify-start border border-dashed border-[var(--ink)]/20 bg-[var(--paper-cream)] py-3 pr-20 pl-3 transition-colors group-hover:bg-[#e9ffa3]/18 group-has-[[data-nav-item]:focus]:bg-[#e9ffa3]/28 dark:group-hover:bg-white/[0.04] dark:group-has-[[data-nav-item]:focus]:bg-white/[0.08]">
                      <CanvasSchematic
                        type={file.type}
                        subtype={file.subtype}
                      />

                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        {!readOnly && file.isPublic && (
                          <span className="paper-box paper-box--sm paper-box--purple flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-bold uppercase whitespace-nowrap">
                            <Globe className="h-2.5 w-2.5 stroke-[2.2]" />
                            PUBLIC
                          </span>
                        )}
                        <span
                          className={cn(
                            "paper-box paper-box--sm px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.04em] whitespace-nowrap",
                            getBadgeStyle(file.type),
                          )}
                        >
                          {getBadgeLabel(file.type, file.subtype)}
                        </span>
                      </div>
                    </div>

                    {/* Canvas Title (Inline transparent input when renaming, otherwise stretched Link) */}
                    {editingId === file.id ? (
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={draftName}
                        maxLength={120}
                        disabled={savingId === file.id}
                        aria-label={`Edit name for ${file.name}`}
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            e.stopPropagation();
                            void commitEditing(file as CanvasSummary);
                          } else if (e.key === "Escape") {
                            e.preventDefault();
                            e.stopPropagation();
                            cancelEditing();
                          }
                        }}
                        onBlur={() => {
                          if (ignoreBlurRef.current) {
                            ignoreBlurRef.current = false;
                            return;
                          }
                          cancelEditing();
                        }}
                        className="font-notebook-title relative z-20 m-0 block w-full border-0 bg-transparent p-0 text-base leading-snug font-bold text-[var(--ink)] caret-[var(--ink)] outline-none selection:bg-[#e9ffa3] selection:text-[#111111] sm:text-[17px]"
                      />
                    ) : (
                      <h3 className="font-notebook-title truncate text-base leading-snug font-bold text-[var(--ink)] sm:text-[17px]">
                        <Link
                          href={getCanvasHref(file.id)}
                          data-nav-item="true"
                          tabIndex={effectiveActiveIndex === navIdx ? 0 : -1}
                          onFocus={() => setActiveNavIndex(navIdx)}
                          onKeyDown={(e) => {
                            if (readOnly) return;
                            if (
                              e.key === "ContextMenu" ||
                              (e.shiftKey && e.key === "F10")
                            ) {
                              e.preventDefault();
                              setActiveMenuId(file.id);
                            } else if (
                              (e.key === "r" ||
                                e.key === "R" ||
                                e.key === "F2") &&
                              !e.metaKey &&
                              !e.ctrlKey &&
                              !e.altKey &&
                              onRenameCanvas
                            ) {
                              e.preventDefault();
                              startEditing(file as CanvasSummary);
                            } else if (
                              ((e.metaKey &&
                                !e.ctrlKey &&
                                !e.altKey &&
                                e.key === "Backspace") ||
                                (!e.metaKey &&
                                  !e.ctrlKey &&
                                  !e.altKey &&
                                  e.key === "Delete")) &&
                              onCanvasDeleted
                            ) {
                              e.preventDefault();
                              deletion.reset();
                              setCanvasToDelete(file as CanvasSummary);
                            }
                          }}
                          className="outline-none group-hover:underline focus-visible:underline after:absolute after:inset-0 after:z-10"
                        >
                          {file.name}
                        </Link>
                      </h3>
                    )}
                  </div>

                  {/* Typewriter Metadata & Actions Footer */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-[var(--ink)]/18 pt-2.5">
                    <span
                      className="truncate font-mono text-[11px] text-[var(--ink-mute)]"
                      title={`Created ${createdDate} · Last edited ${editedDate}`}
                    >
                      Edited {editedDate}
                    </span>

                    {readOnly ? (
                      <span
                        aria-hidden="true"
                        className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold text-[var(--ink-mute)] transition-colors group-hover:text-[var(--ink)]"
                      >
                        <span>View</span>
                        <ArrowUpRight className="h-3.5 w-3.5 stroke-[2.2] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    ) : (
                      <div className="relative z-20 shrink-0">
                        <button
                          type="button"
                          aria-label={`Canvas actions: ${file.name}`}
                          aria-haspopup="menu"
                          aria-expanded={isMenuOpen}
                          title="Canvas actions (⌥)"
                          onClick={() =>
                            setActiveMenuId(isMenuOpen ? null : file.id)
                          }
                          className="paper-btn paper-btn--ghost flex h-9 w-9 items-center justify-center p-0 text-[var(--ink-mute)] hover:text-[var(--ink)] sm:h-7 sm:w-7"
                        >
                          <MoreHorizontal className="h-4 w-4 stroke-[2.2]" />
                        </button>

                        {isMenuOpen && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setActiveMenuId(null)}
                            />
                            <div
                              ref={menuRef}
                              role="menu"
                              aria-label={`Actions for ${file.name}`}
                              onKeyDown={(e) =>
                                handleActionMenuKeyDown(e, () =>
                                  closeMenuAndRefocus(file.id),
                                )
                              }
                              className="paper-box paper-box--notepad paper-box--shadow absolute top-full right-0 z-50 mt-1.5 w-48 p-1.5 text-xs"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  router.push(getCanvasHref(file.id));
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                              >
                                <ArrowUpRight className="h-3.5 w-3.5 stroke-[2]" />
                                <span>Open Canvas</span>
                              </button>

                              {isProjectPublic
                                ? onCopyProjectPublicLink && (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setActiveMenuId(null);
                                        onCopyProjectPublicLink();
                                      }}
                                      className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                                    >
                                      <Link2 className="h-3.5 w-3.5 stroke-[2]" />
                                      <span>Copy Public Link</span>
                                    </button>
                                  )
                                : onToggleCanvasPublic &&
                                  (file.isPublic ? (
                                    <>
                                      {onCopyCanvasPublicLink && (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          onClick={() => {
                                            setActiveMenuId(null);
                                            onCopyCanvasPublicLink(file.id);
                                          }}
                                          className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                                        >
                                          <Link2 className="h-3.5 w-3.5 stroke-[2]" />
                                          <span>Copy Public Link</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setActiveMenuId(null);
                                          void onToggleCanvasPublic(
                                            file as CanvasSummary,
                                            false,
                                          );
                                        }}
                                        className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                                      >
                                        <Lock className="h-3.5 w-3.5 stroke-[2]" />
                                        <span>Make Private</span>
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setActiveMenuId(null);
                                        void onToggleCanvasPublic(
                                          file as CanvasSummary,
                                          true,
                                        );
                                      }}
                                      className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                                    >
                                      <Globe className="h-3.5 w-3.5 stroke-[2]" />
                                      <span>Make Public</span>
                                    </button>
                                  ))}

                              {onRenameCanvas && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onMouseDown={(e) => {
                                    if (editingId === file.id)
                                      e.preventDefault();
                                  }}
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    if (editingId === file.id) {
                                      renameInputRef.current?.focus();
                                    } else {
                                      startEditing(file as CanvasSummary);
                                    }
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                                >
                                  <Pencil className="h-3.5 w-3.5 stroke-[2]" />
                                  <span>Rename Canvas</span>
                                </button>
                              )}

                              {onCanvasDeleted && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    deletion.reset();
                                    setCanvasToDelete(file as CanvasSummary);
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--danger-ink)] outline-none hover:bg-[var(--danger-fill)] focus:bg-[var(--danger-fill)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
                                  <span>Delete Canvas</span>
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </RoughBox>
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(canvasToDelete) && Boolean(onCanvasDeleted)}
        onOpenChange={(open) => {
          if (!open && !deletion.isPending) setCanvasToDelete(null);
        }}
      >
        <DialogContent initialFocus={cancelButton} showCloseButton={false}>
          <DialogTitle>Delete canvas?</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            “{canvasToDelete?.name}” will be permanently deleted from this
            project. This action cannot be undone.
          </DialogDescription>
          {deletion.isError && (
            <p
              role="alert"
              className="paper-box paper-box--sm paper-box--danger px-3 py-2 font-mono text-xs font-bold"
            >
              {deletion.error.message}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/25 pt-3 sm:flex-row sm:justify-end">
            <Button
              ref={cancelButton}
              type="button"
              variant="outline"
              disabled={deletion.isPending}
              onClick={() => setCanvasToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletion.isPending}
              onClick={() => {
                if (canvasToDelete && onCanvasDeleted)
                  deletion.mutate(canvasToDelete);
              }}
            >
              {deletion.isPending ? "Deleting…" : "Delete canvas"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
