"use client";

import React, { useEffect, useState } from "react";
import { Layers, X, Users, Lock, Sparkles, ArrowRight } from "lucide-react";
import { useCreateWorkspace } from "@/features/workspaces/queries/workspace.mutations";
import { WorkspaceItem } from "./types";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateWorkspace?: (workspace: WorkspaceItem) => void;
}

export function CreateWorkspaceModal({
  isOpen,
  onClose,
  onCreateWorkspace,
}: CreateWorkspaceModalProps) {
  const [name, setName] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const createWorkspaceMutation = useCreateWorkspace();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !createWorkspaceMutation.isPending) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, createWorkspaceMutation.isPending, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMessage("Please enter a workspace name.");
      return;
    }

    setErrorMessage(null);

    try {
      const created = await createWorkspaceMutation.mutateAsync({
        name: trimmed,
      });
      if (onCreateWorkspace) {
        onCreateWorkspace({
          id: created.id,
          name: created.name,
          ownerId: created.ownerId,
          isDefault: created.isDefault ?? false,
          role: created.role ?? "owner",
          membersCount: 1,
          createdAt: created.createdAt,
          updatedAt: created.updatedAt,
        });
      }
      setName("");
      onClose();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to create workspace on the server.";
      setErrorMessage(message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4 animate-in fade-in-0 duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-workspace-modal-title"
        className="relative my-6 w-full max-w-140 pt-5 select-none animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
          <SpiralBinding seed={8} />
        </div>

        <RoughBox
          seed={14}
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
                <Layers className="h-6 w-6 stroke-[2.2]" />
              </div>

              <div className="min-w-0">
                <div className="mb-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
                  COLLABORATION WORKSPACE
                </div>
                <div className="flex items-center">
                  <h2
                    id="create-workspace-modal-title"
                    className="font-notebook-title text-2xl leading-none font-bold tracking-tight text-[var(--ink)]"
                  >
                    Add Workspace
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
                  Create a shared collaboration notebook for your team and
                  projects.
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

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="ws-name-input"
                  className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
                >
                  WORKSPACE NAME
                </label>
                <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--danger-ink)]">
                  REQUIRED
                </span>
              </div>
              <div className="paper-input-wrap w-full px-3.5 py-2.5">
                <input
                  id="ws-name-input"
                  autoFocus
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Design Systems, Platform Engineering, Sprint 42"
                  required
                  className="w-full border-none bg-transparent font-mono text-xs font-bold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[var(--ink)]" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                  WORKSPACE TYPES
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="paper-box paper-box--white flex w-full flex-col items-start p-3.5">
                  <div className="mb-1 flex items-center gap-1.5 font-notebook-title text-sm font-bold text-[var(--ink)]">
                    <Lock className="h-3.5 w-3.5 stroke-[2.2] text-[var(--ink-mute)]" />
                    <span>Default Private</span>
                  </div>
                  <p className="font-mono text-[11px] leading-relaxed text-[var(--ink-mute)]">
                    Personal, default canvas storage for draft diagrams and
                    private files.
                  </p>
                </div>

                <div className="paper-box paper-box--lime paper-box--shadow flex w-full flex-col items-start p-3.5">
                  <div className="mb-1 flex w-full items-center justify-between">
                    <div className="flex items-center gap-1.5 font-notebook-title text-sm font-bold text-[#111111]">
                      <Users className="h-3.5 w-3.5 stroke-[2.2]" />
                      <span>Collab Workspace</span>
                    </div>
                    <span className="paper-box paper-box--sm paper-box--ink px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider">
                      NEW
                    </span>
                  </div>
                  <p className="font-mono text-[11px] leading-relaxed text-[#24211c]">
                    Multi-user collaboration. Supports team invites, shared
                    projects, and canvas sync.
                  </p>
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="paper-box paper-box--sm paper-box--danger p-2.5 font-mono text-xs font-bold">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/30 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3.5">
              <button
                type="button"
                onClick={onClose}
                disabled={createWorkspaceMutation.isPending}
                className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
              >
                <span>Cancel</span>
              </button>

              <button
                type="submit"
                disabled={createWorkspaceMutation.isPending}
                className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
              >
                <span>
                  {createWorkspaceMutation.isPending
                    ? "Creating..."
                    : "Create Workspace"}
                </span>
                <ArrowRight className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>
          </form>
        </RoughBox>
      </div>
    </div>
  );
}
