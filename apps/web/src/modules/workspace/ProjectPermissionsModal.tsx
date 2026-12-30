"use client";

import React, { useEffect, useState } from "react";
import { Shield, X, Eye, Edit3, Check, AlertCircle } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceQueries } from "@/features/workspaces/queries/workspace.options";
import { projectQueries } from "@/features/projects/queries/project.options";
import { projectKeys } from "@/features/projects/queries/project.keys";
import {
  useAddProjectEditor,
  useRemoveProjectEditor,
} from "@/features/projects/queries/project.mutations";
import { WorkspaceProject } from "./types";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";

interface ProjectPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: WorkspaceProject;
  workspaceId: string;
}

export function ProjectPermissionsModal({
  isOpen,
  onClose,
  project,
  workspaceId,
}: ProjectPermissionsModalProps) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: members = [], isLoading: isLoadingMembers } = useQuery(
    workspaceQueries.members(workspaceId),
  );

  const { data: editors = [], isLoading: isLoadingEditors } = useQuery(
    projectQueries.editors(project.id),
  );

  const addEditorMutation = useAddProjectEditor(project.id);
  const removeEditorMutation = useRemoveProjectEditor(project.id);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const editorUserIds = new Set(editors.map((e) => e.userId));

  const handleGrantEditor = async (userId: string) => {
    setErrorMessage(null);
    try {
      await addEditorMutation.mutateAsync({ userId });
      queryClient.invalidateQueries({
        queryKey: projectKeys.listByWorkspace(workspaceId),
      });
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to grant editor access",
      );
    }
  };

  const handleRevokeEditor = async (userId: string) => {
    setErrorMessage(null);
    try {
      await removeEditorMutation.mutateAsync(userId);
      queryClient.invalidateQueries({
        queryKey: projectKeys.listByWorkspace(workspaceId),
      });
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to revoke editor access",
      );
    }
  };

  const isLoading = isLoadingMembers || isLoadingEditors;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4 animate-in fade-in-0 duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-permissions-modal-title"
        className="relative my-6 w-full max-w-[560px] pt-5 select-none animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
          <SpiralBinding seed={11} />
        </div>

        <RoughBox
          seed={17}
          fill="var(--paper-notepad)"
          rings="none"
          ruled={true}
          marginRule={false}
          underSheet={true}
          className="w-full"
          bodyClassName="p-5 sm:p-7 pt-10 sm:pt-11"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="paper-box paper-box--lime paper-box--shadow flex h-12 w-12 shrink-0 items-center justify-center">
                <Shield className="h-6 w-6 stroke-[2.2]" />
              </div>

              <div className="min-w-0">
                <div className="mb-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
                  PROJECT PERMISSIONS
                </div>
                <div className="flex items-center">
                  <h2
                    id="project-permissions-modal-title"
                    className="font-notebook-title truncate text-2xl leading-none font-bold tracking-tight text-[var(--ink)]"
                  >
                    {project.name}
                  </h2>
                  <svg
                    width="18"
                    height="16"
                    viewBox="0 0 20 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    className="ml-2 inline-block shrink-0 text-[var(--ink)]"
                    aria-hidden="true"
                  >
                    <line x1="4" y1="14" x2="16" y2="3" />
                  </svg>
                </div>
                <p className="mt-1.5 font-mono text-xs leading-snug text-[var(--ink-mute)]">
                  Grant or restrict opening and editing access for workspace
                  members.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="paper-btn paper-btn--white paper-btn--shadow mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center p-0"
            >
              <X className="h-5 w-5 stroke-[2.6]" />
            </button>
          </div>

          <div className="my-4 w-full border-b border-dashed border-[var(--ink)]/35" />

          {errorMessage && (
            <div className="paper-box paper-box--sm paper-box--danger mb-4 flex items-center gap-2 p-3 font-mono text-xs font-bold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                WORKSPACE COLLABORATORS ({members.length})
              </span>
              <span className="font-mono text-[10.5px] font-semibold text-[var(--ink-mute)]">
                {editors.length} with explicit edit grants
              </span>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--ink)] border-t-transparent" />
                <span className="font-mono text-xs text-[var(--ink-mute)]">
                  Loading permissions...
                </span>
              </div>
            ) : (
              <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {members.map((member) => {
                  const isOwner = member.role === "owner";
                  const isAdmin = member.role === "admin";
                  const isExplicitEditor = editorUserIds.has(member.userId);
                  const initials = (member.name || member.email)
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <div
                      key={member.userId}
                      className="paper-box paper-box--white flex w-full flex-col gap-2.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-[#111111] font-mono text-xs font-bold text-[#E9FFA3]">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-notebook-title truncate text-sm font-bold text-[var(--ink)]">
                              {member.name || member.email.split("@")[0]}
                            </span>
                            {isOwner && (
                              <span className="paper-box paper-box--sm paper-box--ink px-1.5 py-0.2 font-mono text-[9px] font-bold uppercase">
                                Owner
                              </span>
                            )}
                            {isAdmin && (
                              <span className="paper-box paper-box--sm paper-box--tan px-1.5 py-0.2 font-mono text-[9px] font-bold uppercase">
                                Admin
                              </span>
                            )}
                          </div>
                          <div className="truncate font-mono text-[10px] text-[var(--ink-mute)]">
                            {member.email}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isOwner || isAdmin ? (
                          <span className="paper-box paper-box--sm paper-box--tan px-2.5 py-1 font-mono text-[10.5px] font-bold text-[var(--ink-mute)]">
                            Full Access
                          </span>
                        ) : isExplicitEditor ? (
                          <div className="flex items-center gap-2">
                            <span className="paper-box paper-box--sm paper-box--lime inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase">
                              <Edit3 className="h-3 w-3 stroke-[2.2]" />
                              <span>Editor</span>
                            </span>
                            <button
                              type="button"
                              disabled={removeEditorMutation.isPending}
                              onClick={() => handleRevokeEditor(member.userId)}
                              className="paper-btn paper-btn--white h-7 px-2.5 text-[10.5px] uppercase"
                            >
                              {removeEditorMutation.isPending
                                ? "..."
                                : "Make Viewer"}
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="paper-box paper-box--sm paper-box--tan inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase">
                              <Eye className="h-3 w-3 stroke-[2.2]" />
                              <span>Viewer</span>
                            </span>
                            <button
                              type="button"
                              disabled={addEditorMutation.isPending}
                              onClick={() => handleGrantEditor(member.userId)}
                              className="paper-btn paper-btn--lime paper-btn--shadow h-7 px-2.5 text-[10.5px] uppercase"
                            >
                              {addEditorMutation.isPending
                                ? "..."
                                : "Make Editor"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-dashed border-[var(--ink)]/30 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink-mute)]">
              <div className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-[var(--ink)] text-[10px] font-bold">
                i
              </div>
              <span>
                All workspace members can view by default; grant Editor to allow
                editing canvases.
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 shrink-0 px-5 text-xs uppercase tracking-wider"
            >
              <Check className="h-4 w-4 stroke-[2.4]" />
              <span>DONE</span>
            </button>
          </div>
        </RoughBox>
      </div>
    </div>
  );
}
