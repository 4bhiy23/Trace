"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  handleActionMenuKeyDown,
  handleSpatialContainerKeyDown,
} from "./keyboard-navigation";
import {
  Folder,
  MoreHorizontal,
  Edit3,
  Archive,
  ArchiveRestore,
  Trash2,
  FolderOpen,
  Globe,
  Link2,
  Lock,
  Plus,
  Shield,
  X,
} from "lucide-react";
import { WorkspaceProject } from "./types";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";
import { cn } from "@/lib/utils";
import { ProjectPermissionsModal } from "./ProjectPermissionsModal";

interface ProjectsTableProps {
  projects: WorkspaceProject[];
  onSelectProject: (projectId: string) => void;
  onRenameProject?: (projectId: string, currentName: string) => void;
  onToggleProjectPublic?: (projectId: string, isPublic: boolean) => void;
  onCopyProjectPublicLink?: (projectId: string) => void;
  onArchiveProject?: (projectId: string) => void;
  onUnarchiveProject?: (projectId: string) => void;
  onPermanentlyDeleteProject?: (projectId: string) => Promise<void>;
  onOpenNewProjectModal?: () => void;
  isArchived?: boolean;
  currentUserRole?: "owner" | "admin" | "member";
  workspaceId?: string;
}

export function ProjectsTable({
  projects,
  onSelectProject,
  onRenameProject,
  onToggleProjectPublic,
  onCopyProjectPublicLink,
  onArchiveProject,
  onUnarchiveProject,
  onPermanentlyDeleteProject,
  onOpenNewProjectModal,
  isArchived = false,
  currentUserRole = "owner",
  workspaceId,
}: ProjectsTableProps) {
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [managingProject, setManagingProject] =
    useState<WorkspaceProject | null>(null);
  const [projectToPermanentlyDelete, setProjectToPermanentlyDelete] =
    useState<WorkspaceProject | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isOwnerOrAdmin =
    currentUserRole === "owner" || currentUserRole === "admin";
  const [activeNavIndex, setActiveNavIndex] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionTapIdRef = useRef<string | null>(null);

  const focusCardItem = useCallback((projectId: string) => {
    const card = Array.from(
      gridRef.current?.querySelectorAll<HTMLElement>("[data-card-id]") ?? [],
    ).find((el) => el.dataset.cardId === projectId);
    card?.querySelector<HTMLElement>("[data-nav-item]")?.focus();
  }, []);

  const closeMenuAndRefocus = useCallback(
    (projectId: string) => {
      setActiveMenuId(null);
      requestAnimationFrame(() => focusCardItem(projectId));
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
  }, [activeMenuId, closeMenuAndRefocus]);

  useEffect(() => {
    if (!projectToPermanentlyDelete) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setProjectToPermanentlyDelete(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [projectToPermanentlyDelete]);

  const handlePermanentlyDelete = async () => {
    if (!projectToPermanentlyDelete || !onPermanentlyDeleteProject) return;
    try {
      await onPermanentlyDeleteProject(projectToPermanentlyDelete.id);
      setProjectToPermanentlyDelete(null);
      setDeleteConfirmation("");
      setDeleteError(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Failed to permanently delete project",
      );
    }
  };

  const canCreate = !isArchived && Boolean(onOpenNewProjectModal);
  const totalNavItems = (canCreate ? 1 : 0) + projects.length;
  const effectiveActiveIndex =
    totalNavItems > 0 ? Math.min(activeNavIndex, totalNavItems - 1) : 0;

  return (
    <div className="relative pt-1 pb-8 select-none">
      {projects.length === 0 && !canCreate ? (
        <RoughBox
          seed={7}
          fill="var(--paper-sheet)"
          rings="none"
          className="w-full"
        >
          <div className="px-6 py-14 text-center">
            <Folder className="mx-auto mb-3 h-7 w-7 stroke-[1.6] text-[var(--ink-mute)]" />
            <p className="font-notebook-title text-xl font-bold text-[var(--ink)]">
              {isArchived ? "No archived projects" : "No projects yet"}
            </p>
            <p className="mt-1 font-mono text-xs text-[var(--ink-mute)]">
              {isArchived
                ? "Archived projects will appear here."
                : "Projects shared with you will appear here."}
            </p>
          </div>
        </RoughBox>
      ) : (
        <div
          ref={gridRef}
          data-nav-grid="projects"
          role="grid"
          aria-label={isArchived ? "Archived projects" : "Projects"}
          onKeyDown={(e) => {
            if (e.key === "Escape" && activeMenuId) {
              e.preventDefault();
              e.stopPropagation();
              setActiveMenuId(null);
              return;
            }
            handleSpatialContainerKeyDown(e, setActiveNavIndex);
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
        >
          {/* Skeleton card to create a new project */}
          {canCreate && (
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
                dashed
                shadow={false}
                className="group h-full transition-transform duration-150 hover:-translate-y-0.5"
                bodyClassName="h-full"
              >
                <div role="gridcell" className="h-full">
                  <button
                    type="button"
                    data-nav-item="true"
                    tabIndex={effectiveActiveIndex === 0 ? 0 : -1}
                    onFocus={() => setActiveNavIndex(0)}
                    onClick={onOpenNewProjectModal}
                    className="flex h-full min-h-[178px] w-full cursor-pointer flex-col justify-between p-3.5 text-left outline-none"
                  >
                    <div>
                      <div className="mb-3 flex h-20 items-center justify-center border border-dashed border-[var(--ink)]/20 bg-[var(--paper-cream)]/60 transition-colors group-hover:border-[var(--ink)]/40 group-hover:bg-[#e9ffa3]/22">
                        <div className="paper-box paper-box--sm paper-box--white group-hover:paper-box--lime paper-box--shadow flex h-9 w-9 items-center justify-center">
                          <Plus className="h-4 w-4 stroke-[2.6]" />
                        </div>
                      </div>
                      <span className="font-notebook-title text-base leading-snug font-bold text-[var(--ink-mute)] transition-colors group-hover:text-[var(--ink)] sm:text-[17px]">
                        New project
                      </span>
                    </div>
                    <div className="mt-3 border-t border-dashed border-[var(--ink)]/15 pt-2.5 font-mono text-[11px] text-[var(--ink-faint)] group-hover:text-[var(--ink-mute)]">
                      Group canvases &amp; manage editor access
                    </div>
                  </button>
                </div>
              </RoughBox>
            </div>
          )}

          {projects.map((project, idx) => {
            const navIdx = (canCreate ? 1 : 0) + idx;
            const isMenuOpen = activeMenuId === project.id;
            const count = project.count;
            const accessLevel = isOwnerOrAdmin
              ? "ADMIN"
              : project.access === "editor"
                ? "EDITOR"
                : "VIEWER";
            const updated = project.updatedAt || project.createdAt;

            return (
              <div
                key={project.id}
                role="row"
                data-nav-card="true"
                data-card-id={project.id}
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
                  className={cn(
                    "group h-full transition-transform duration-150 hover:-translate-y-0.5",
                    isMenuOpen && "z-30",
                  )}
                  bodyClassName="flex h-full min-h-[178px] flex-col justify-between p-3.5"
                >
                  <div role="gridcell">
                    {/* Folder well */}
                    <div className="relative mb-3 flex h-20 items-center gap-3 border border-dashed border-[var(--ink)]/20 bg-[var(--paper-cream)] px-3 transition-colors group-hover:bg-[#e9ffa3]/18 group-has-[[data-nav-item]:focus]:bg-[#e9ffa3]/28">
                      <div className="paper-box paper-box--sm paper-box--white group-hover:paper-box--lime group-has-[[data-nav-item]:focus]:paper-box--lime flex h-11 w-11 shrink-0 items-center justify-center">
                        <Folder className="h-5 w-5 stroke-[2]" />
                      </div>
                      <span className="paper-box paper-box--sm paper-box--white px-2 py-0.5 font-mono text-[11px] font-bold uppercase whitespace-nowrap">
                        {count} {count === 1 ? "canvas" : "canvases"}
                      </span>
                      <div className="absolute top-2 right-2 flex items-center gap-1.5">
                        {project.isPublic && !project.archivedAt && (
                          <span className="paper-box paper-box--sm paper-box--purple flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                            <Globe className="h-2.5 w-2.5 stroke-[2.2]" />
                            PUBLIC
                          </span>
                        )}
                        <span
                          className={cn(
                            "paper-box paper-box--sm px-2 py-0.5 font-mono text-[10px] font-bold uppercase",
                            project.archivedAt
                              ? "paper-box--danger"
                              : accessLevel !== "VIEWER"
                                ? "paper-box--lime"
                                : "paper-box--tan",
                          )}
                        >
                          {project.archivedAt ? "ARCHIVED" : accessLevel}
                        </span>
                      </div>
                    </div>

                    {/* Title (stretched button covers the card) */}
                    <h3 className="font-notebook-title truncate text-base leading-snug font-bold text-[var(--ink)] sm:text-[17px]">
                      <button
                        type="button"
                        data-nav-item="true"
                        tabIndex={effectiveActiveIndex === navIdx ? 0 : -1}
                        onFocus={() => setActiveNavIndex(navIdx)}
                        onKeyDown={(e) => {
                          if (
                            e.key === "ContextMenu" ||
                            (e.shiftKey && e.key === "F10")
                          ) {
                            e.preventDefault();
                            setActiveMenuId(project.id);
                          } else if (
                            (e.key === "r" ||
                              e.key === "R" ||
                              e.key === "F2") &&
                            !e.metaKey &&
                            !e.ctrlKey &&
                            !e.altKey &&
                            isOwnerOrAdmin &&
                            onRenameProject
                          ) {
                            e.preventDefault();
                            onRenameProject(project.id, project.name);
                          }
                        }}
                        onClick={() => onSelectProject(project.id)}
                        className="cursor-pointer text-left outline-none group-hover:underline focus-visible:underline after:absolute after:inset-0 after:z-10"
                      >
                        {project.name}
                      </button>
                    </h3>
                    {project.description && (
                      <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--ink-mute)]">
                        {project.description}
                      </p>
                    )}
                  </div>

                  {/* Footer */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-[var(--ink)]/18 pt-2.5">
                    <span className="truncate font-mono text-[11px] text-[var(--ink-mute)]">
                      {updated ? `Updated ${updated}` : ""}
                    </span>

                    <div className="relative z-20 shrink-0">
                      <button
                        type="button"
                        aria-label={`Project actions: ${project.name}`}
                        aria-haspopup="menu"
                        aria-expanded={isMenuOpen}
                        title="Project actions (⌥)"
                        onClick={() =>
                          setActiveMenuId(isMenuOpen ? null : project.id)
                        }
                        className="paper-btn paper-btn--ghost flex h-8 w-8 items-center justify-center p-0 text-[var(--ink-mute)] hover:text-[var(--ink)] sm:h-7 sm:w-7"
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
                            aria-label={`Actions for ${project.name}`}
                            onKeyDown={(e) =>
                              handleActionMenuKeyDown(e, () =>
                                closeMenuAndRefocus(project.id),
                              )
                            }
                            className="paper-box paper-box--notepad paper-box--shadow absolute top-full right-0 z-50 mt-1.5 w-48 p-1.5 text-xs"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setActiveMenuId(null);
                                onSelectProject(project.id);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                            >
                              <FolderOpen className="h-3.5 w-3.5 stroke-[2]" />
                              <span>Open Project</span>
                            </button>

                            {isOwnerOrAdmin && workspaceId && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  setManagingProject(project);
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                              >
                                <Shield className="h-3.5 w-3.5 stroke-[2]" />
                                <span>Manage Permissions</span>
                              </button>
                            )}

                            {isOwnerOrAdmin &&
                              !project.archivedAt &&
                              onToggleProjectPublic &&
                              (project.isPublic ? (
                                <>
                                  {onCopyProjectPublicLink && (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setActiveMenuId(null);
                                        onCopyProjectPublicLink(project.id);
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
                                      onToggleProjectPublic(project.id, false);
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
                                    onToggleProjectPublic(project.id, true);
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                                >
                                  <Globe className="h-3.5 w-3.5 stroke-[2]" />
                                  <span>Make Public</span>
                                </button>
                              ))}

                            {isOwnerOrAdmin && onRenameProject && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setActiveMenuId(null);
                                  onRenameProject(project.id, project.name);
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                              >
                                <Edit3 className="h-3.5 w-3.5 stroke-[2]" />
                                <span>Rename Project</span>
                              </button>
                            )}

                            {isOwnerOrAdmin &&
                              onArchiveProject &&
                              !project.archivedAt && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    onArchiveProject(project.id);
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--danger-ink)] outline-none hover:bg-[var(--danger-fill)] focus:bg-[var(--danger-fill)]"
                                >
                                  <Archive className="h-3.5 w-3.5 stroke-[2]" />
                                  <span>Archive Project</span>
                                </button>
                              )}

                            {isOwnerOrAdmin &&
                              onUnarchiveProject &&
                              project.archivedAt && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    onUnarchiveProject(project.id);
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--ink)] outline-none hover:bg-[#E9FFA3] hover:text-[#111111] focus:bg-[#E9FFA3] focus:text-[#111111]"
                                >
                                  <ArchiveRestore className="h-3.5 w-3.5 stroke-[2]" />
                                  <span>Unarchive Project</span>
                                </button>
                              )}

                            {currentUserRole === "owner" &&
                              onPermanentlyDeleteProject &&
                              project.archivedAt && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setProjectToPermanentlyDelete(project);
                                    setDeleteConfirmation("");
                                    setDeleteError(null);
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left font-mono text-xs font-bold text-[var(--danger-ink)] outline-none hover:bg-[var(--danger-fill)] focus:bg-[var(--danger-fill)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5 stroke-[2]" />
                                  <span>Delete Permanently</span>
                                </button>
                              )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </RoughBox>
              </div>
            );
          })}
        </div>
      )}

      {managingProject && workspaceId && (
        <ProjectPermissionsModal
          isOpen={Boolean(managingProject)}
          onClose={() => setManagingProject(null)}
          project={managingProject}
          workspaceId={workspaceId}
        />
      )}

      {projectToPermanentlyDelete && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setProjectToPermanentlyDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="permanent-delete-title"
            className="relative w-full max-w-md pt-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
              <SpiralBinding seed={19} />
            </div>
            <RoughBox
              seed={23}
              fill="var(--paper-notepad)"
              rings="none"
              ruled={true}
              marginRule={false}
              underSheet={true}
              className="w-full"
              bodyClassName="p-6 pt-10"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--danger-ink)]">
                    IRREVERSIBLE ACTION
                  </p>
                  <h2
                    id="permanent-delete-title"
                    className="font-notebook-title mt-1 text-xl font-bold text-[var(--ink)]"
                  >
                    Delete permanently?
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setProjectToPermanentlyDelete(null)}
                  aria-label="Close dialog"
                  className="paper-btn paper-btn--white paper-btn--shadow h-8 w-8 p-0"
                >
                  <X className="h-4 w-4 stroke-[2.5]" />
                </button>
              </div>

              <p className="mt-3 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                This will permanently delete{" "}
                <strong className="text-[var(--ink)]">
                  {projectToPermanentlyDelete.name}
                </strong>
                . Type its name below to confirm.
              </p>

              <div className="paper-input-wrap mt-4 w-full">
                <input
                  autoFocus
                  value={deleteConfirmation}
                  onChange={(event) =>
                    setDeleteConfirmation(event.target.value)
                  }
                  className="w-full border-0 bg-transparent px-3 py-2 font-mono text-sm font-bold text-[var(--ink)] outline-none"
                  aria-label="Project name confirmation"
                />
              </div>

              {deleteError && (
                <p className="paper-box paper-box--sm paper-box--danger mt-3 px-2.5 py-1.5 font-mono text-xs font-bold">
                  {deleteError}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-3 border-t border-dashed border-[var(--ink)]/25 pt-4">
                <button
                  type="button"
                  onClick={() => setProjectToPermanentlyDelete(null)}
                  className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    deleteConfirmation !== projectToPermanentlyDelete.name
                  }
                  onClick={handlePermanentlyDelete}
                  className="paper-btn paper-btn--danger paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  Delete permanently
                </button>
              </div>
            </RoughBox>
          </div>
        </div>
      )}
    </div>
  );
}
