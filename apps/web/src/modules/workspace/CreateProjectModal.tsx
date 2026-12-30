"use client";

import React, { useEffect, useState } from "react";
import {
  FolderPlus,
  Shield,
  Crown,
  Trash2,
  Plus,
  X,
  Info,
  ChevronDown,
} from "lucide-react";
import { useCreateProject } from "@/features/projects/queries/project.mutations";
import { projectApi } from "@/features/projects/api/project.api";
import { workspaceQueries } from "@/features/workspaces/queries/workspace.options";
import { useQuery } from "@tanstack/react-query";
import { AccessPermission, ProjectMemberAssignment, Role } from "./types";
import { useAuth } from "@/modules/auth/AuthGuard";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string;
  onCreateProject?: (data: {
    name: string;
    access: AccessPermission;
    members: ProjectMemberAssignment[];
  }) => void;
}

export function CreateProjectModal({
  isOpen,
  onClose,
  workspaceId,
  onCreateProject,
}: CreateProjectModalProps) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<Role>("editor");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createProjectMutation = useCreateProject(workspaceId || "");
  const { data: workspaceMemberList = [] } = useQuery(
    workspaceQueries.members(workspaceId || ""),
  );

  const ownerEmail = user?.email || "";
  const ownerName = user?.name || ownerEmail.split("@")[0] || "Workspace Owner";

  const [members, setMembers] = useState<ProjectMemberAssignment[]>(() => [
    {
      name: ownerName,
      email: ownerEmail,
      role: "owner",
      isOwner: true,
    },
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !createProjectMutation.isPending) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, createProjectMutation.isPending, onClose]);

  if (!isOpen) return null;

  const handleAddMember = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newMemberEmail.trim().toLowerCase();
    if (!trimmed) return;

    if (!trimmed.includes("@") || !trimmed.includes(".")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    if (members.some((m) => m.email.toLowerCase() === trimmed)) {
      setErrorMessage("This person has already been added.");
      return;
    }

    const nameFromEmail = trimmed
      .split("@")[0]
      .split(/[._-]/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

    setMembers((prev) => [
      ...prev,
      {
        name: nameFromEmail || "Collaborator",
        email: trimmed,
        role: newMemberRole,
        isOwner: false,
      },
    ]);
    setNewMemberEmail("");
    setErrorMessage(null);
  };

  const handleRemoveMember = (email: string) => {
    setMembers((prev) => prev.filter((m) => m.email !== email));
  };

  const handleRoleChange = (email: string, role: Role) => {
    setMembers((prev) =>
      prev.map((m) => (m.email === email ? { ...m, role } : m)),
    );
  };

  const handleMakeOwner = (email: string) => {
    setMembers((prev) =>
      prev.map((m) => {
        if (m.email === email) {
          return { ...m, role: "owner", isOwner: true };
        }
        if (m.isOwner) {
          return { ...m, role: "editor", isOwner: false };
        }
        return m;
      }),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    if (workspaceId) {
      try {
        const createdProject = await createProjectMutation.mutateAsync({
          name: trimmed,
        });

        const editorAssignments = members.filter(
          (m) => m.role === "editor" && !m.isOwner,
        );
        for (const ea of editorAssignments) {
          const match = workspaceMemberList.find(
            (wm) => wm.email.toLowerCase() === ea.email.toLowerCase(),
          );
          if (match && match.role === "member") {
            try {
              await projectApi.addEditor(createdProject.id, {
                userId: match.userId,
              });
            } catch {
              // Ignore if already editor
            }
          }
        }

        setName("");
        setNewMemberEmail("");
        setErrorMessage(null);
        onClose();
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to create project",
        );
      }
    } else if (onCreateProject) {
      onCreateProject({
        name: trimmed,
        access: "workspace",
        members,
      });
      setName("");
      setNewMemberEmail("");
      setErrorMessage(null);
      onClose();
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
        aria-labelledby="create-project-modal-title"
        className="relative my-6 w-full max-w-140 pt-5 select-none animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
          <SpiralBinding seed={9} />
        </div>

        <RoughBox
          seed={13}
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
                <FolderPlus className="h-6 w-6 stroke-[2.2]" />
              </div>

              <div className="min-w-0">
                <div className="mb-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
                  WORKSPACE FOLDER
                </div>
                <div className="flex items-center">
                  <h2
                    id="create-project-modal-title"
                    className="font-notebook-title text-2xl leading-none font-bold tracking-tight text-[var(--ink)]"
                  >
                    Create New Project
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
                  Set up a project partition and assign team permissions.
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
                  htmlFor="proj-name-input"
                  className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
                >
                  PROJECT NAME
                </label>
                <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--danger-ink)]">
                  REQUIRED
                </span>
              </div>
              <div className="paper-input-wrap w-full px-3.5 py-2">
                <input
                  id="proj-name-input"
                  autoFocus
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Distributed System Blueprints"
                  required
                  className="w-full border-none bg-transparent font-mono text-xs font-bold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                  COLLABORATOR ACCESS
                </span>
                <span className="paper-box paper-box--sm paper-box--tan px-2 py-0.5 font-mono text-[10.5px] font-bold">
                  {members.length} {members.length === 1 ? "member" : "members"}
                </span>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="paper-input-wrap min-w-0 flex-1 px-3 py-2">
                  <input
                    type="email"
                    value={newMemberEmail}
                    onChange={(e) => {
                      setNewMemberEmail(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddMember();
                      }
                    }}
                    placeholder="colleague@domain.com..."
                    className="w-full border-none bg-transparent font-mono text-xs font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="paper-box paper-box--white relative flex-1 py-2 pr-6 pl-2.5 sm:w-28 sm:flex-none">
                    <select
                      value={newMemberRole}
                      onChange={(e) => setNewMemberRole(e.target.value as Role)}
                      className="w-full cursor-pointer appearance-none border-none bg-transparent font-mono text-xs font-bold text-[var(--ink)] outline-none"
                    >
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                      <option value="owner">Admin</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-4 w-4 -translate-y-1/2 shrink-0 stroke-[2.4] text-[var(--ink)]" />
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddMember()}
                    className="paper-btn paper-btn--ink paper-btn--shadow h-9 shrink-0 px-3.5 text-xs uppercase"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {errorMessage && (
                <p className="paper-box paper-box--sm paper-box--danger px-3 py-1.5 font-mono text-xs font-bold">
                  {errorMessage}
                </p>
              )}

              <div className="mt-2 max-h-40 space-y-2 overflow-y-auto pr-1">
                {members.map((member) => (
                  <div
                    key={member.email}
                    className="paper-box paper-box--white flex w-full flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-[#111111] font-mono text-xs font-bold text-[#E9FFA3]">
                        {member.isOwner ? (
                          <Shield className="h-3.5 w-3.5 text-[#E9FFA3]" />
                        ) : (
                          (member.name || member.email)[0].toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-notebook-title truncate text-sm font-bold text-[var(--ink)]">
                          {member.name || member.email}
                        </div>
                        <div className="truncate font-mono text-[10px] text-[var(--ink-mute)]">
                          {member.email}
                        </div>
                      </div>
                    </div>

                    <div className="ml-2 flex shrink-0 items-center gap-1.5">
                      {member.isOwner ? (
                        <span className="paper-box paper-box--sm paper-box--lime px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider">
                          OWNER
                        </span>
                      ) : (
                        <>
                          <div className="paper-box paper-box--sm paper-box--cream px-1">
                            <select
                              value={member.role}
                              onChange={(e) =>
                                handleRoleChange(
                                  member.email,
                                  e.target.value as Role,
                                )
                              }
                              className="h-6 cursor-pointer bg-transparent px-1 font-mono text-[11px] font-bold text-[var(--ink)] outline-none"
                            >
                              <option value="editor">Editor</option>
                              <option value="viewer">Viewer</option>
                              <option value="owner">Admin</option>
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleMakeOwner(member.email)}
                            title="Make Owner"
                            className="paper-btn paper-btn--white flex h-6.5 w-6.5 items-center justify-center p-0"
                          >
                            <Crown className="h-3.5 w-3.5 stroke-[2.2]" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveMember(member.email)}
                            title="Remove access"
                            className="paper-btn paper-btn--white flex h-6.5 w-6.5 items-center justify-center p-0 text-[var(--danger-ink)]"
                          >
                            <Trash2 className="h-3.5 w-3.5 stroke-[2.2]" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-start gap-1.5 pt-1 font-mono text-[11px] text-[var(--ink-mute)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ink)]" />
                <span>
                  Owner and Editors possess write access. Viewers are restricted
                  to read-only mode.
                </span>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/30 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3.5">
              <button
                type="button"
                onClick={onClose}
                className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
              >
                <span>CANCEL</span>
              </button>

              <button
                type="submit"
                disabled={!name.trim()}
                className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
              >
                <FolderPlus className="h-4 w-4 stroke-[2.4]" />
                <span>CREATE PROJECT</span>
              </button>
            </div>
          </form>
        </RoughBox>
      </div>
    </div>
  );
}
