"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  LayoutGrid,
  Folder,
  Plus,
  ChevronDown,
  LogOut,
  Layers,
  Users,
  User,
  Archive,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/modules/auth/AuthGuard";
import { useLeaveWorkspace } from "@/features/workspaces/queries/workspace.mutations";
import { WorkspaceProject, WorkspaceItem } from "./types";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";
import { cn } from "@/lib/utils";

interface WorkspaceSidebarProps {
  currentView: string;
  onSelectView: (view: string) => void;
  projects: WorkspaceProject[];
  onOpenNewProjectModal?: () => void;
  workspaces: WorkspaceItem[];
  activeWorkspaceId: string;
  onSelectWorkspace: (workspaceId: string) => void;
  onOpenNewWorkspaceModal: () => void;
  onDeleteWorkspace?: (workspace: WorkspaceItem) => void;
  onLeaveWorkspace: () => void;
  workspaceMenuOpen?: boolean;
  onWorkspaceMenuOpenChange?: (open: boolean) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function WorkspaceSidebar({
  currentView,
  onSelectView,
  projects,
  onOpenNewProjectModal,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onOpenNewWorkspaceModal,
  onDeleteWorkspace,
  onLeaveWorkspace,
  workspaceMenuOpen,
  onWorkspaceMenuOpenChange,
  mobileOpen = false,
  onCloseMobile,
}: WorkspaceSidebarProps) {
  const { user, signOut } = useAuth();
  const [internalTeamMenuOpen, setInternalTeamMenuOpen] = useState(false);
  const teamMenuOpen = workspaceMenuOpen ?? internalTeamMenuOpen;
  const setTeamMenuOpen = React.useCallback(
    (open: boolean) => {
      setInternalTeamMenuOpen(open);
      onWorkspaceMenuOpenChange?.(open);
    },
    [onWorkspaceMenuOpenChange],
  );
  const switcherTriggerRef = useRef<HTMLButtonElement>(null);
  const switcherMenuRef = useRef<HTMLDivElement>(null);
  const [isLeaveOpen, setIsLeaveOpen] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const leaveWorkspace = useLeaveWorkspace();

  useEffect(() => {
    if (!teamMenuOpen) return;
    const frame = requestAnimationFrame(() => {
      const items =
        switcherMenuRef.current?.querySelectorAll<HTMLButtonElement>(
          "[data-ws-menu-item]",
        );
      const activeItem =
        switcherMenuRef.current?.querySelector<HTMLButtonElement>(
          '[data-ws-menu-item][data-active="true"]',
        );
      (activeItem ?? items?.[0])?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [teamMenuOpen]);

  useEffect(() => {
    if (!teamMenuOpen && !isLeaveOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isLeaveOpen && !leaveWorkspace.isPending) {
        e.preventDefault();
        setIsLeaveOpen(false);
      } else if (teamMenuOpen) {
        e.preventDefault();
        setTeamMenuOpen(false);
        switcherTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [teamMenuOpen, isLeaveOpen, leaveWorkspace.isPending, setTeamMenuOpen]);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  const defaultWorkspace = workspaces.find(
    (w) => w.isDefault && w.ownerId === user?.id,
  );
  const collabWorkspaces = workspaces.filter((w) => w !== defaultWorkspace);
  const canLeaveActiveWorkspace =
    activeWorkspace && activeWorkspace.role !== "owner";

  const handleLeaveWorkspace = async () => {
    if (!activeWorkspace) return;
    setLeaveError(null);
    try {
      await leaveWorkspace.mutateAsync(activeWorkspace.id);
      setIsLeaveOpen(false);
      onLeaveWorkspace();
    } catch (err: unknown) {
      setLeaveError(
        err instanceof Error ? err.message : "Could not leave workspace.",
      );
    }
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Workspace sidebar"
        className={cn(
          "ink-divider-right grid-paper fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(296px,86vw)] shrink-0 flex-col bg-[var(--paper-cream)] text-[var(--ink)] transition-transform duration-200 select-none lg:relative lg:z-auto lg:w-[296px] lg:translate-x-0",
          mobileOpen
            ? "translate-x-0 shadow-2xl"
            : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="ink-divider-bottom flex h-14 shrink-0 items-center justify-between px-4">
          <button
            type="button"
            onClick={() => {
              onSelectView("dashboard");
              onCloseMobile?.();
            }}
            className="flex cursor-pointer items-center transition-opacity hover:opacity-80 focus:outline-none active:opacity-60"
            aria-label="Trace Home"
          >
            <Image
              src="/trace_logo.png"
              alt="Trace"
              width={100}
              height={33}
              priority
              className="h-7 w-auto object-contain dark:invert"
            />
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="paper-btn paper-btn--white paper-btn--shadow flex h-8 w-8 items-center justify-center p-0 lg:hidden"
            >
              <X className="h-4 w-4 stroke-[2.4]" />
            </button>
          )}
        </div>

        {/* 1. TOP: WORKSPACE SWITCHER CARD */}
        <div className="shrink-0 px-3.5 pt-5 pb-2">
          <div className="relative">
            <button
              ref={switcherTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={teamMenuOpen}
              title="Switch workspace (W)"
              onClick={() => setTeamMenuOpen(!teamMenuOpen)}
              className="paper-btn paper-btn--white paper-btn--shadow flex w-full items-center justify-between px-3 py-2.5 text-left"
            >
              <div className="mr-1.5 flex min-w-0 flex-1 items-center gap-2">
                <Layers className="h-4 w-4 shrink-0 stroke-[2.2]" />
                <span className="font-notebook-title truncate text-sm font-bold text-[var(--ink)]">
                  {activeWorkspace?.name || user?.name || "Workspace"}
                </span>
                <span className="paper-box paper-box--sm paper-box--tan ml-auto shrink-0 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase">
                  {activeWorkspace?.isDefault &&
                  activeWorkspace.ownerId === user?.id
                    ? "PRIVATE"
                    : activeWorkspace?.role === "owner"
                      ? "OWNER"
                      : activeWorkspace?.role?.toUpperCase() || "COLLAB"}
                </span>
                <kbd className="paper-box paper-box--sm paper-box--white paper-box--shadow hidden shrink-0 px-1.5 py-0.5 font-mono text-[10px] font-bold md:inline-flex">
                  W
                </kbd>
              </div>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 shrink-0 text-[var(--ink)] transition-transform duration-200",
                  teamMenuOpen && "rotate-180",
                )}
              />
            </button>

            {/* Workspace Dropdown Popover */}
            {teamMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setTeamMenuOpen(false)}
                />
                <div
                  ref={switcherMenuRef}
                  role="menu"
                  aria-label="Workspaces"
                  onKeyDown={(e) => {
                    if (
                      e.key !== "ArrowDown" &&
                      e.key !== "ArrowUp" &&
                      e.key !== "Home" &&
                      e.key !== "End"
                    ) {
                      return;
                    }
                    const items = Array.from(
                      e.currentTarget.querySelectorAll<HTMLButtonElement>(
                        "[data-ws-menu-item]",
                      ),
                    );
                    if (!items.length) return;
                    e.preventDefault();
                    const curIdx = items.indexOf(e.target as HTMLButtonElement);
                    let nextIdx = 0;
                    if (e.key === "ArrowDown") {
                      nextIdx = curIdx === -1 ? 0 : (curIdx + 1) % items.length;
                    } else if (e.key === "ArrowUp") {
                      nextIdx =
                        curIdx === -1
                          ? items.length - 1
                          : (curIdx - 1 + items.length) % items.length;
                    } else if (e.key === "Home") {
                      nextIdx = 0;
                    } else if (e.key === "End") {
                      nextIdx = items.length - 1;
                    }
                    items[nextIdx]?.focus();
                  }}
                  className="paper-box paper-box--notepad paper-box--shadow absolute top-full right-0 left-0 z-50 mt-2.5 p-2.5 animate-in fade-in-50 zoom-in-95 duration-150"
                >
                  <div className="px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--ink-mute)]">
                    WORKSPACES
                  </div>

                  {defaultWorkspace && (
                    <div className="mb-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        data-ws-menu-item="true"
                        data-active={activeWorkspaceId === defaultWorkspace.id}
                        onClick={() => {
                          onSelectWorkspace(defaultWorkspace.id);
                          setTeamMenuOpen(false);
                        }}
                        className={cn(
                          "paper-box paper-box--sm flex w-full cursor-pointer items-center justify-between px-2.5 py-1.5 font-mono text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]",
                          activeWorkspaceId === defaultWorkspace.id
                            ? "paper-box--lime paper-box--shadow"
                            : "paper-box--white hover:paper-box--tan",
                        )}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <User className="h-3.5 w-3.5 shrink-0 stroke-[2.2]" />
                          <span className="truncate">
                            {defaultWorkspace.name}
                          </span>
                        </div>
                        {activeWorkspaceId === defaultWorkspace.id && (
                          <span className="h-2 w-2 shrink-0 bg-[#111111]" />
                        )}
                      </button>
                    </div>
                  )}

                  {collabWorkspaces.length > 0 && (
                    <div className="mb-1.5 space-y-1.5">
                      {collabWorkspaces.map((ws) => {
                        const isActive = activeWorkspaceId === ws.id;
                        const isOwner = ws.role === "owner";
                        return (
                          <div
                            key={ws.id}
                            className={cn(
                              "group/ws paper-box paper-box--sm flex w-full items-center justify-between px-2.5 py-1.5 font-mono text-xs font-bold transition-all has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ink)]",
                              isActive
                                ? "paper-box--lime paper-box--shadow"
                                : "paper-box--white hover:paper-box--tan",
                            )}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              data-ws-menu-item="true"
                              data-active={isActive}
                              onClick={() => {
                                onSelectWorkspace(ws.id);
                                setTeamMenuOpen(false);
                              }}
                              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 truncate text-left outline-none"
                            >
                              <Users className="h-3.5 w-3.5 shrink-0 stroke-[2.2]" />
                              <span className="truncate">{ws.name}</span>
                            </button>

                            <div className="ml-1.5 flex shrink-0 items-center gap-1.5">
                              {isOwner && onDeleteWorkspace && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setTeamMenuOpen(false);
                                    onDeleteWorkspace(ws);
                                  }}
                                  title="Delete workspace (owner only)"
                                  aria-label={`Delete ${ws.name}`}
                                  className="cursor-pointer p-1.5 opacity-100 transition-all focus-visible:opacity-100 hover:opacity-100! hover:text-[var(--danger-strong)] lg:p-0.5 lg:opacity-0 lg:group-hover/ws:opacity-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5 stroke-[2.2]" />
                                </button>
                              )}
                              {isActive && (
                                <span className="h-2 w-2 shrink-0 bg-[#111111]" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="my-2 border-t border-dashed border-[var(--ink)]/30" />

                  <button
                    type="button"
                    role="menuitem"
                    data-ws-menu-item="true"
                    onClick={() => {
                      setTeamMenuOpen(false);
                      onOpenNewWorkspaceModal();
                    }}
                    className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold flex w-full items-center justify-center gap-2 px-2.5 py-2 text-xs uppercase"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.8]" />
                    <span>Add Workspace</span>
                  </button>

                  {canLeaveActiveWorkspace && (
                    <>
                      <div className="my-2 border-t border-dashed border-[var(--ink)]/30" />
                      <button
                        type="button"
                        role="menuitem"
                        data-ws-menu-item="true"
                        onClick={() => {
                          setTeamMenuOpen(false);
                          setLeaveError(null);
                          setIsLeaveOpen(true);
                        }}
                        className="paper-btn paper-btn--ghost flex w-full items-center justify-center gap-2 px-2.5 py-1.5 text-xs uppercase text-[var(--danger-ink)]"
                      >
                        <LogOut className="h-3.5 w-3.5 stroke-[2.4]" />
                        <span>Leave {activeWorkspace.name}</span>
                      </button>
                    </>
                  )}
                  {activeWorkspace?.role === "owner" &&
                    !activeWorkspace.isDefault && (
                      <p className="px-2.5 pt-2 text-center font-mono text-[10px] text-[var(--ink-mute)]">
                        Transfer ownership to leave this workspace.
                      </p>
                    )}
                </div>
              </>
            )}
          </div>
        </div>

        <nav
          aria-label="Workspace navigation"
          className="flex-1 space-y-6 overflow-y-auto px-3.5 py-3"
          onKeyDown={(e) => {
            if (
              e.key !== "ArrowDown" &&
              e.key !== "ArrowUp" &&
              e.key !== "Home" &&
              e.key !== "End"
            ) {
              return;
            }
            const items = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>(
                "[data-sidebar-nav]",
              ),
            );
            const idx = items.indexOf(e.target as HTMLButtonElement);
            if (idx === -1) return;
            e.preventDefault();
            let nextIdx = idx;
            if (e.key === "ArrowDown") {
              nextIdx = (idx + 1) % items.length;
            } else if (e.key === "ArrowUp") {
              nextIdx = (idx - 1 + items.length) % items.length;
            } else if (e.key === "Home") {
              nextIdx = 0;
            } else if (e.key === "End") {
              nextIdx = items.length - 1;
            }
            items[nextIdx]?.focus();
          }}
        >
          <div>
            <div className="mb-2.5 flex items-center gap-2 px-0.5">
              <span className="shrink-0 font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                OVERVIEW
              </span>
              <div className="h-0 flex-1 border-b-2 border-dashed border-[var(--ink)]/35" />
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                data-sidebar-nav="true"
                onClick={() => onSelectView("dashboard")}
                className={cn(
                  "paper-btn flex w-full items-center justify-between px-3 py-2 text-left text-xs",
                  currentView === "dashboard" || currentView === "all"
                    ? "paper-btn--lime paper-btn--shadow paper-btn--fold"
                    : "paper-btn--ghost font-medium",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <LayoutGrid className="h-4 w-4 stroke-[2.2]" />
                  <span>Dashboard</span>
                </div>
                <span className="paper-box paper-box--sm paper-box--white paper-box--shadow hidden px-1.5 py-0.5 font-mono text-[10px] font-bold md:inline-flex">
                  D
                </span>
              </button>

              <button
                type="button"
                data-sidebar-nav="true"
                onClick={() => onSelectView("collaborators")}
                className={cn(
                  "paper-btn flex w-full items-center justify-between px-3 py-2 text-left text-xs",
                  currentView === "collaborators"
                    ? "paper-btn--lime paper-btn--shadow paper-btn--fold"
                    : "paper-btn--ghost font-medium",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 stroke-[2.2]" />
                  <span>Collaborators</span>
                </div>
                <span className="paper-box paper-box--sm paper-box--white paper-box--shadow hidden px-1.5 py-0.5 font-mono text-[10px] font-bold md:inline-flex">
                  C
                </span>
              </button>

              <button
                type="button"
                data-sidebar-nav="true"
                onClick={() => onSelectView("archived")}
                className={cn(
                  "paper-btn flex w-full items-center justify-between px-3 py-2 text-left text-xs",
                  currentView === "archived"
                    ? "paper-btn--lime paper-btn--shadow paper-btn--fold"
                    : "paper-btn--ghost font-medium",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Archive className="h-4 w-4 stroke-[2.2]" />
                  <span>Archived</span>
                </div>
                <span className="paper-box paper-box--sm paper-box--white paper-box--shadow hidden px-1.5 py-0.5 font-mono text-[10px] font-bold md:inline-flex">
                  A
                </span>
              </button>
            </div>
          </div>

          {/* PROJECTS SECTION */}
          <div>
            <div className="mb-2.5 flex items-center gap-2 px-0.5">
              <button
                type="button"
                data-sidebar-nav="true"
                onClick={() => onSelectView("project")}
                className={cn(
                  "shrink-0 cursor-pointer font-mono text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]",
                  currentView === "project"
                    ? "paper-box paper-box--sm paper-box--lime paper-box--shadow px-2 py-0.5"
                    : "text-[var(--ink)] hover:underline",
                )}
                title="View Projects"
              >
                PROJECTS
              </button>
              <div className="h-0 flex-1 border-b-2 border-dashed border-[var(--ink)]/35" />
              {activeWorkspace?.role !== "member" && onOpenNewProjectModal && (
                <button
                  type="button"
                  onClick={onOpenNewProjectModal}
                  className="paper-btn paper-btn--white paper-btn--shadow flex h-6.5 w-6.5 shrink-0 items-center justify-center p-0"
                  title="Create New Project (⇧P)"
                  aria-label="Create New Project"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.8]" />
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              {projects.map((project) => {
                const isSelected = currentView === `project:${project.id}`;

                return (
                  <button
                    key={project.id}
                    type="button"
                    data-sidebar-nav="true"
                    onClick={() => onSelectView(`project:${project.id}`)}
                    className={cn(
                      "paper-btn flex w-full items-center justify-between px-3 py-2 text-left text-xs",
                      isSelected
                        ? "paper-btn--lime paper-btn--shadow paper-btn--fold"
                        : "paper-btn--ghost font-medium",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5 truncate">
                      <Folder className="h-4 w-4 shrink-0 stroke-[2.1]" />
                      <span className="truncate font-mono text-xs lowercase">
                        {project.name.toLowerCase()}
                      </span>
                    </div>
                    <span className="paper-box paper-box--sm paper-box--white paper-box--shadow px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      {project.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* HAND-DRAWN DIVIDER + USER PROFILE */}
        <div className="shrink-0 space-y-3 px-3.5 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="w-full px-0.5 py-1">
            <svg
              width="100%"
              height="4"
              viewBox="0 0 260 4"
              fill="none"
              preserveAspectRatio="none"
              className="text-[var(--ink)]"
              aria-hidden="true"
            >
              <path
                d="M2 2 C 60 1.2, 120 2.8, 180 1.8 C 210 2.2, 240 1.6, 258 2"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {user && (
            <div className="paper-box paper-box--white paper-box--shadow flex cursor-default items-center justify-between p-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-[#111111] font-mono text-xs font-bold text-[#E9FFA3]">
                  {(user.name || user.email || "S")[0].toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-notebook-title truncate text-sm leading-tight font-bold text-[var(--ink)]">
                    {user.name || "Workspace Author"}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[var(--ink-mute)]">
                    {user.email || ""}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={signOut}
                title="Sign Out"
                className="paper-btn paper-btn--white paper-btn--shadow ml-2 flex h-7 w-7 shrink-0 items-center justify-center p-0"
              >
                <LogOut className="h-3.5 w-3.5 stroke-[2.2]" />
              </button>
            </div>
          )}
        </div>

        {isLeaveOpen && activeWorkspace && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            onClick={() => !leaveWorkspace.isPending && setIsLeaveOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="leave-workspace-title"
              className="relative w-full max-w-md pt-5"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
                <SpiralBinding seed={15} />
              </div>
              <RoughBox
                seed={17}
                fill="var(--paper-notepad)"
                rings="none"
                ruled={true}
                marginRule={false}
                underSheet={true}
                className="w-full"
                bodyClassName="p-6 pt-10"
              >
                <button
                  type="button"
                  onClick={() => setIsLeaveOpen(false)}
                  disabled={leaveWorkspace.isPending}
                  aria-label="Close dialog"
                  className="paper-btn paper-btn--white paper-btn--shadow absolute top-8 right-5 flex h-8 w-8 items-center justify-center p-0"
                >
                  <X className="h-4 w-4 stroke-[2.4]" />
                </button>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--danger-ink)]">
                  Leave workspace
                </p>
                <h2
                  id="leave-workspace-title"
                  className="font-notebook-title mt-1 text-2xl font-bold text-[var(--ink)]"
                >
                  Leave {activeWorkspace.name}?
                </h2>
                <p className="mt-3 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                  You will lose access to this workspace and any project-editor
                  grants. You can rejoin only if someone invites you again.
                </p>
                {leaveError && (
                  <p className="paper-box paper-box--sm paper-box--danger mt-4 p-2.5 font-mono text-xs font-bold">
                    {leaveError}
                  </p>
                )}
                <div className="mt-6 flex justify-end gap-3 border-t border-dashed border-[var(--ink)]/25 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsLeaveOpen(false)}
                    disabled={leaveWorkspace.isPending}
                    className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                  >
                    Stay
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLeaveWorkspace()}
                    disabled={leaveWorkspace.isPending}
                    className="paper-btn paper-btn--danger paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                  >
                    <LogOut className="h-4 w-4" />
                    {leaveWorkspace.isPending ? "Leaving…" : "Leave workspace"}
                  </button>
                </div>
              </RoughBox>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
