"use client";

import React, { useState, useEffect } from "react";
import { AlertTriangle, Trash2, X, AlertCircle } from "lucide-react";
import { useDeleteWorkspace } from "@/features/workspaces/queries/workspace.mutations";
import { WorkspaceItem } from "./types";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";

interface DeleteWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspace: WorkspaceItem | null;
  onDeleted: (workspaceId: string) => void;
}

export function DeleteWorkspaceModal({
  isOpen,
  onClose,
  workspace,
  onDeleted,
}: DeleteWorkspaceModalProps) {
  const [confirmInput, setConfirmInput] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const deleteWorkspaceMutation = useDeleteWorkspace();

  useEffect(() => {
    if (isOpen) {
      setConfirmInput("");
      setErrorMessage(null);
    }
  }, [isOpen, workspace]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleteWorkspaceMutation.isPending) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, deleteWorkspaceMutation.isPending, onClose]);

  if (!isOpen || !workspace) return null;

  const isConfirmed =
    confirmInput.trim().toLowerCase() === workspace.name.trim().toLowerCase();

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfirmed) return;

    setErrorMessage(null);
    try {
      await deleteWorkspaceMutation.mutateAsync(workspace.id);
      onDeleted(workspace.id);
      onClose();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to delete workspace on the server.";
      setErrorMessage(message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-xs select-none sm:items-center sm:p-4 animate-in fade-in-0 duration-200"
      onClick={onClose}
    >
      <div
        className="relative my-6 w-full max-w-125 pt-5 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-workspace-title"
      >
        <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
          <SpiralBinding seed={11} />
        </div>

        <RoughBox
          seed={19}
          fill="var(--paper-notepad)"
          rings="none"
          ruled={true}
          marginRule={false}
          underSheet={true}
          className="w-full"
          bodyClassName="p-6 pt-10 sm:pt-11 text-[var(--ink)]"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="paper-box paper-box--danger paper-box--shadow flex h-12 w-12 shrink-0 items-center justify-center">
                <AlertTriangle className="h-6 w-6 stroke-[2.2]" />
              </div>

              <div className="min-w-0">
                <div className="mb-0.5 flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--danger-ink)]">
                  <span>IRREVERSIBLE ACTION</span>
                  <span className="paper-box paper-box--sm paper-box--danger-solid px-1.5 py-0.5 font-mono text-[9px] font-bold">
                    DANGER
                  </span>
                </div>
                <h2
                  id="delete-workspace-title"
                  className="font-notebook-title text-2xl leading-none font-bold tracking-tight text-[var(--ink)]"
                >
                  Delete Workspace
                </h2>
                <p className="mt-1.5 font-mono text-xs leading-snug text-[var(--ink-mute)]">
                  Action requires owner confirmation
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="paper-btn paper-btn--white paper-btn--shadow flex h-9 w-9 shrink-0 items-center justify-center p-0"
            >
              <X className="h-5 w-5 stroke-[2.6]" />
            </button>
          </div>

          <div className="my-4 w-full border-b border-dashed border-[var(--ink)]/35" />

          <div className="paper-box paper-box--danger mb-4 space-y-1.5 p-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger-strong)]" />
              <div className="space-y-1">
                <p className="font-notebook-title text-base font-bold text-[var(--ink)]">
                  Are you sure you want to delete{" "}
                  <span className="underline decoration-[var(--danger-strong)] decoration-2">
                    {workspace.name}
                  </span>
                  ?
                </p>
                <p className="font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                  This action is <strong>permanent</strong>. All projects,
                  canvases, files, invites, and collaborator permissions in this
                  workspace will be permanently deleted.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleDelete} className="space-y-4">
            <div>
              <label
                htmlFor="confirm-workspace-name"
                className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
              >
                Type{" "}
                <span className="font-black underline">
                  &quot;{workspace.name}&quot;
                </span>{" "}
                to confirm:
              </label>
              <div className="paper-input-wrap w-full px-3.5 py-2.5">
                <input
                  id="confirm-workspace-name"
                  type="text"
                  autoFocus
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder={workspace.name}
                  className="w-full border-none bg-transparent font-mono text-xs font-bold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] sm:text-sm"
                  disabled={deleteWorkspaceMutation.isPending}
                />
              </div>
            </div>

            {errorMessage && (
              <div className="paper-box paper-box--sm paper-box--danger flex items-center gap-1.5 p-2.5 font-mono text-xs font-bold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/30 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3.5">
              <button
                type="button"
                onClick={onClose}
                disabled={deleteWorkspaceMutation.isPending}
                className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-10 px-4 text-xs uppercase tracking-wider"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isConfirmed || deleteWorkspaceMutation.isPending}
                className="paper-btn paper-btn--danger paper-btn--shadow paper-btn--fold h-10 px-4 text-xs uppercase tracking-wider"
              >
                <Trash2 className="h-4 w-4 stroke-[2.4]" />
                <span>
                  {deleteWorkspaceMutation.isPending
                    ? "Deleting..."
                    : "Delete Workspace"}
                </span>
              </button>
            </div>
          </form>
        </RoughBox>
      </div>
    </div>
  );
}
