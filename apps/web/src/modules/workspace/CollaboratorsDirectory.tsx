"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { canWorkspace } from "@trace/shared";
import {
  AlertTriangle,
  Ban,
  Crown,
  Mail,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import {
  useRemoveMember,
  useRevokeInvite,
  useTransferWorkspace,
  useUpdateMemberRole,
} from "@/features/workspaces/queries/workspace.mutations";
import { workspaceQueries } from "@/features/workspaces/queries/workspace.options";
import type {
  InviteRole,
  WorkspaceInvite,
  WorkspaceRole,
} from "@/features/workspaces/types/workspace.types";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";
import { useAuth } from "@/modules/auth/AuthGuard";
import { useIsMobile } from "@/lib/use-is-mobile";
import { cn } from "@/lib/utils";

const ROLE_ORDER: Record<WorkspaceRole, number> = {
  owner: 0,
  admin: 1,
  member: 2,
};

const roleLabel = (role: "owner" | "admin" | "member") =>
  role === "owner" ? "Owner" : role === "admin" ? "Admin" : "Member";

const formatInviteDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export function CollaboratorsDirectory({
  workspaceId,
  workspaceName,
  workspaceRole,
  isDefaultWorkspace = false,
  onOpenInvite,
}: {
  workspaceId: string;
  workspaceName?: string;
  workspaceRole?: WorkspaceRole;
  isDefaultWorkspace?: boolean;
  onOpenInvite?: () => void;
}) {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [pendingRole, setPendingRole] = useState<{
    userId: string;
    role: InviteRole;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<{ userId: string; name: string } | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [transferTarget, setTransferTarget] = useState<{
    userId: string;
    name: string;
  } | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<WorkspaceInvite | null>(
    null,
  );
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const canManageInvites = workspaceRole
    ? canWorkspace(workspaceRole, "member:invite")
    : false;

  const {
    data: rawMembers = [],
    isPending,
    isError,
  } = useQuery(workspaceQueries.members(workspaceId));
  const members = useMemo(() => {
    return [...rawMembers].sort((a, b) => {
      const roleDiff = ROLE_ORDER[a.role] - ROLE_ORDER[b.role];
      if (roleDiff !== 0) return roleDiff;
      return (a.name || a.email).localeCompare(b.name || b.email);
    });
  }, [rawMembers]);
  const {
    data: invites = [],
    isPending: isInvitesPending,
    isError: isInvitesError,
    refetch: refetchInvites,
  } = useQuery({
    ...workspaceQueries.invites(workspaceId),
    enabled: Boolean(workspaceId) && canManageInvites,
  });
  const pendingInvites = invites.filter(
    (invite) => invite.status === "pending",
  );

  const updateMemberRole = useUpdateMemberRole(workspaceId);
  const removeMember = useRemoveMember(workspaceId);
  const revokeInvite = useRevokeInvite(workspaceId);
  const transferWorkspace = useTransferWorkspace(workspaceId);

  const changeRole = async (userId: string, role: InviteRole) => {
    setError(null);
    setPendingRole({ userId, role });
    try {
      await updateMemberRole.mutateAsync({ userId, role });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update role.");
    } finally {
      setPendingRole(null);
    }
  };

  const confirmAction = async () => {
    if (!action) return;
    setActionError(null);
    try {
      await removeMember.mutateAsync(action.userId);
      setAction(null);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Could not update workspace access.",
      );
    }
  };

  const actionPending = removeMember.isPending;

  useEffect(() => {
    if (!action && !transferTarget && !revokeTarget) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (action && !actionPending) {
        e.preventDefault();
        setAction(null);
      } else if (transferTarget && !transferWorkspace.isPending) {
        e.preventDefault();
        setTransferTarget(null);
      } else if (revokeTarget && !revokeInvite.isPending) {
        e.preventDefault();
        setRevokeTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    action,
    actionPending,
    transferTarget,
    transferWorkspace.isPending,
    revokeTarget,
    revokeInvite.isPending,
  ]);

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevokeError(null);
    try {
      await revokeInvite.mutateAsync(revokeTarget.id);
      setRevokeTarget(null);
    } catch (err: unknown) {
      setRevokeError(
        err instanceof Error ? err.message : "Could not revoke invitation.",
      );
    }
  };

  const confirmTransfer = async () => {
    if (!transferTarget) return;
    setTransferError(null);
    try {
      await transferWorkspace.mutateAsync({ userId: transferTarget.userId });
      setTransferTarget(null);
    } catch (err: unknown) {
      setTransferError(
        err instanceof Error ? err.message : "Could not transfer ownership.",
      );
    }
  };

  return (
    <>
      <div className="relative pt-2 pb-1">
        <RoughBox
          seed={19}
          fill="var(--paper-sheet)"
          amp={1.35}
          rings="none"
          tape="none"
          ruled={false}
          shadow="drop-shadow(3px 4px 0 rgba(21,20,15,0.12))"
          className="w-full"
        >
          <div className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h1 className="font-notebook-title truncate text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
                Collaborators
              </h1>
              <p className="mt-0.5 font-mono text-xs text-[var(--ink-mute)]">
                Everyone with access to {workspaceName || "this workspace"}
              </p>
            </div>
            {onOpenInvite && (
              <button
                type="button"
                aria-haspopup="dialog"
                title="Invite people (⇧+)"
                onClick={onOpenInvite}
                className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold flex h-9 shrink-0 items-center gap-2 self-start px-4 font-mono text-xs font-bold uppercase tracking-wider sm:self-center"
              >
                <UserPlus aria-hidden="true" className="h-4 w-4 stroke-[2.4]" />
                <span>Invite people</span>
              </button>
            )}
          </div>
        </RoughBox>
      </div>

      <div className="pt-2">
        <div className="flex items-center gap-2.5">
          <h2 className="font-notebook-title text-lg font-bold text-[var(--ink)]">
            Members
          </h2>
          <span className="font-mono text-xs text-[var(--ink-mute)] tabular-nums">
            ({members.length})
          </span>
          <div className="flex-1 border-t border-[var(--ink)]/15" />
        </div>
      </div>

      <RoughBox
        seed={23}
        fill="var(--paper-sheet)"
        rings={isMobile ? "none" : "full"}
        tape="none"
        ruled={false}
        marginRule={!isMobile}
        className="w-full"
      >
        <div className="relative mx-3 my-3 sm:my-[22px] sm:mr-[16px] sm:ml-[58px]">
          {error && (
            <p className="paper-box paper-box--sm paper-box--danger mt-2 px-4 py-2.5 font-mono text-xs font-bold">
              {error}
            </p>
          )}

          {isPending ? (
            <p className="px-4 py-12 text-center font-mono text-xs text-[var(--ink-mute)]">
              Loading collaborators…
            </p>
          ) : isError ? (
            <p className="px-4 py-12 text-center font-mono text-xs text-[var(--ink-mute)]">
              Could not load collaborators.
            </p>
          ) : members.length === 0 ? (
            <p className="px-4 py-12 text-center font-mono text-xs text-[var(--ink-mute)]">
              No collaborators yet.
            </p>
          ) : (
            members.map((member) => {
              const isCurrentUser = Boolean(
                user?.id && member.userId === user.id,
              );
              return (
                <div
                  key={member.userId}
                  className={cn(
                    "flex min-h-[64px] items-center justify-between gap-2 border-b border-dashed border-[var(--ink)]/20 px-2 py-3 transition-colors last:border-b-0 sm:min-h-[74px] sm:gap-3 sm:px-4",
                    isCurrentUser
                      ? "bg-[#e9ffa3]/28 dark:bg-[#e9ffa3]/10"
                      : "hover:bg-[#e9ffa3]/20 dark:hover:bg-white/[0.04]",
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-[#111111] font-mono text-[11px] font-bold text-[#E9FFA3] sm:h-10 sm:w-10 sm:text-xs">
                      {(member.name || member.email)[0]?.toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-notebook-title flex items-center gap-1.5 truncate text-sm leading-tight font-bold text-[var(--ink)] sm:text-base">
                        <span className="truncate">{member.name}</span>
                        {isCurrentUser && (
                          <span className="paper-box paper-box--sm paper-box--lime shrink-0 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider">
                            You
                          </span>
                        )}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[var(--ink-mute)] sm:text-xs">
                        {member.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    {workspaceRole === "owner" && member.role !== "owner" ? (
                      <div className="paper-box paper-box--sm paper-box--white px-1">
                        <select
                          aria-label={`Change ${member.name}'s role`}
                          value={
                            pendingRole?.userId === member.userId
                              ? pendingRole.role
                              : member.role
                          }
                          onChange={(event) =>
                            void changeRole(
                              member.userId,
                              event.target.value as InviteRole,
                            )
                          }
                          disabled={updateMemberRole.isPending}
                          className="h-7 cursor-pointer bg-transparent px-1 font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--ink)] outline-none disabled:cursor-wait disabled:opacity-60 sm:text-[11px]"
                        >
                          <option value="admin">Admin</option>
                          <option value="member">Member</option>
                        </select>
                      </div>
                    ) : (
                      <span
                        className={cn(
                          "paper-box paper-box--sm px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wide sm:px-2.5 sm:text-[11px]",
                          member.role === "owner"
                            ? "paper-box--lime"
                            : "paper-box--tan",
                        )}
                      >
                        {roleLabel(member.role)}
                      </span>
                    )}

                    {workspaceRole === "owner" && member.role !== "owner" && (
                      <>
                        {!isDefaultWorkspace && (
                          <button
                            type="button"
                            onClick={() => {
                              setTransferTarget({
                                userId: member.userId,
                                name: member.name || member.email,
                              });
                              setTransferError(null);
                            }}
                            className="paper-btn paper-btn--white paper-btn--shadow flex h-8 w-8 items-center justify-center p-0 sm:h-7.5 sm:w-7.5"
                            aria-label={`Transfer ownership to ${member.name}`}
                            title="Transfer ownership"
                          >
                            <Crown className="h-3.5 w-3.5 stroke-[2.2]" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAction({
                              userId: member.userId,
                              name: member.name || member.email,
                            });
                            setActionError(null);
                          }}
                          className="paper-btn paper-btn--white paper-btn--shadow flex h-8 w-8 items-center justify-center p-0 text-[var(--danger-ink)] sm:h-7.5 sm:w-7.5"
                          aria-label={`Remove ${member.name} from workspace`}
                          title="Remove collaborator"
                        >
                          <UserMinus className="h-3.5 w-3.5 stroke-[2.2]" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </RoughBox>

      {canManageInvites && (
        <>
          <div className="pt-2">
            <div className="flex items-center gap-2.5">
              <h2 className="font-notebook-title text-lg font-bold text-[var(--ink)]">
                Pending invitations
              </h2>
              <span className="font-mono text-xs text-[var(--ink-mute)] tabular-nums">
                ({pendingInvites.length})
              </span>
              <div className="flex-1 border-t border-[var(--ink)]/15" />
            </div>
          </div>

          <RoughBox
            seed={29}
            fill="var(--paper-sheet)"
            rings={isMobile ? "none" : "full"}
            tape="none"
            ruled={false}
            marginRule={!isMobile}
            className="w-full"
          >
            <div className="relative mx-3 my-3 sm:my-[22px] sm:mr-[16px] sm:ml-[58px]">
              {isInvitesPending ? (
                <p className="px-4 py-10 text-center font-mono text-xs text-[var(--ink-mute)]">
                  Loading invitations…
                </p>
              ) : isInvitesError ? (
                <p className="px-4 py-10 text-center font-mono text-xs text-[var(--ink-mute)]">
                  Could not load invitations.{" "}
                  <button
                    type="button"
                    onClick={() => void refetchInvites()}
                    className="cursor-pointer font-bold text-[var(--ink)] underline"
                  >
                    Retry
                  </button>
                </p>
              ) : pendingInvites.length === 0 ? (
                <p className="px-4 py-10 text-center font-mono text-xs text-[var(--ink-mute)]">
                  No pending invitations.
                </p>
              ) : (
                pendingInvites.map((invite) => {
                  const sentDate = formatInviteDate(invite.updatedAt);
                  const canRevoke =
                    workspaceRole === "owner" || invite.role !== "admin";
                  return (
                    <div
                      key={invite.id}
                      className="flex min-h-[64px] items-center justify-between gap-2 border-b border-dashed border-[var(--ink)]/20 px-2 py-3 transition-colors last:border-b-0 hover:bg-[#e9ffa3]/20 sm:min-h-[74px] sm:gap-3 sm:px-4 dark:hover:bg-white/[0.04]"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[var(--ink)]/50 bg-[var(--paper-notepad)] text-[var(--ink)] sm:h-10 sm:w-10">
                          <Mail
                            aria-hidden="true"
                            className="h-3.5 w-3.5 stroke-[2.2] sm:h-4 sm:w-4"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-notebook-title truncate text-sm leading-tight font-bold text-[var(--ink)] sm:text-base">
                            {invite.email}
                          </p>
                          <p className="truncate font-mono text-[11px] text-[var(--ink-mute)] sm:text-xs">
                            {sentDate ? `Sent ${sentDate}` : "Pending"}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                        <span className="paper-box paper-box--sm paper-box--tan px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wide sm:px-2.5 sm:text-[11px]">
                          {roleLabel(invite.role)}
                        </span>

                        {canRevoke && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevokeTarget(invite);
                              setRevokeError(null);
                            }}
                            className="paper-btn paper-btn--white paper-btn--shadow flex h-8 w-8 items-center justify-center p-0 font-mono text-[11px] font-bold uppercase tracking-wide text-[var(--danger-ink)] sm:w-auto sm:gap-1.5 sm:px-2.5"
                            aria-label={`Revoke invitation for ${invite.email}`}
                            title="Revoke invitation"
                          >
                            <Ban
                              aria-hidden="true"
                              className="h-3.5 w-3.5 stroke-[2.2]"
                            />
                            <span className="hidden sm:inline">Revoke</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </RoughBox>
        </>
      )}

      {action && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => !actionPending && setAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-access-action-title"
            className="relative w-full max-w-md pt-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
              <SpiralBinding seed={17} />
            </div>
            <RoughBox
              seed={21}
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
                onClick={() => setAction(null)}
                disabled={actionPending}
                aria-label="Close dialog"
                className="paper-btn paper-btn--white paper-btn--shadow absolute top-8 right-5 flex h-8 w-8 items-center justify-center p-0"
              >
                <X className="h-4 w-4 stroke-[2.4]" />
              </button>
              <div className="flex items-start gap-3">
                <div className="paper-box paper-box--danger paper-box--shadow flex h-11 w-11 shrink-0 items-center justify-center">
                  <AlertTriangle className="h-5 w-5 stroke-[2.2]" />
                </div>
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--danger-ink)]">
                    Confirm access change
                  </p>
                  <h2
                    id="workspace-access-action-title"
                    className="font-notebook-title mt-1 text-xl font-bold text-[var(--ink)]"
                  >
                    {`Remove ${action.name}?`}
                  </h2>
                </div>
              </div>
              <p className="mt-4 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                {`${action.name} will lose workspace access and any project-editor grants.`}
              </p>
              {actionError && (
                <p className="paper-box paper-box--sm paper-box--danger mt-4 p-2.5 font-mono text-xs font-bold">
                  {actionError}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3 border-t border-dashed border-[var(--ink)]/25 pt-4">
                <button
                  type="button"
                  onClick={() => setAction(null)}
                  disabled={actionPending}
                  className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmAction()}
                  disabled={actionPending}
                  className="paper-btn paper-btn--danger paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  <UserMinus className="h-4 w-4" />
                  {actionPending ? "Updating…" : "Remove collaborator"}
                </button>
              </div>
            </RoughBox>
          </div>
        </div>
      )}

      {transferTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() =>
            !transferWorkspace.isPending && setTransferTarget(null)
          }
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-transfer-title"
            className="relative w-full max-w-md pt-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
              <SpiralBinding seed={19} />
            </div>
            <RoughBox
              seed={25}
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
                onClick={() => setTransferTarget(null)}
                disabled={transferWorkspace.isPending}
                aria-label="Close dialog"
                className="paper-btn paper-btn--white paper-btn--shadow absolute top-8 right-5 flex h-8 w-8 items-center justify-center p-0"
              >
                <X className="h-4 w-4 stroke-[2.4]" />
              </button>
              <div className="flex items-start gap-3">
                <div className="paper-box paper-box--lime paper-box--shadow flex h-11 w-11 shrink-0 items-center justify-center">
                  <Crown className="h-5 w-5 stroke-[2.2]" />
                </div>
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--ink-mute)]">
                    Ownership change
                  </p>
                  <h2
                    id="workspace-transfer-title"
                    className="font-notebook-title mt-1 text-xl font-bold text-[var(--ink)]"
                  >
                    {`Make ${transferTarget.name} the owner?`}
                  </h2>
                </div>
              </div>
              <p className="mt-4 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                {`${transferTarget.name} will become the workspace owner. You will become an admin and can leave the workspace afterward.`}
              </p>
              {transferError && (
                <p className="paper-box paper-box--sm paper-box--danger mt-4 p-2.5 font-mono text-xs font-bold">
                  {transferError}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3 border-t border-dashed border-[var(--ink)]/25 pt-4">
                <button
                  type="button"
                  onClick={() => setTransferTarget(null)}
                  disabled={transferWorkspace.isPending}
                  className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmTransfer()}
                  disabled={transferWorkspace.isPending}
                  className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  <Crown className="h-4 w-4" />
                  {transferWorkspace.isPending
                    ? "Transferring…"
                    : "Transfer ownership"}
                </button>
              </div>
            </RoughBox>
          </div>
        </div>
      )}

      {revokeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => !revokeInvite.isPending && setRevokeTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-revoke-invite-title"
            className="relative w-full max-w-md pt-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
              <SpiralBinding seed={23} />
            </div>
            <RoughBox
              seed={27}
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
                onClick={() => setRevokeTarget(null)}
                disabled={revokeInvite.isPending}
                aria-label="Close dialog"
                className="paper-btn paper-btn--white paper-btn--shadow absolute top-8 right-5 flex h-8 w-8 items-center justify-center p-0"
              >
                <X className="h-4 w-4 stroke-[2.4]" />
              </button>
              <div className="flex items-start gap-3">
                <div className="paper-box paper-box--danger paper-box--shadow flex h-11 w-11 shrink-0 items-center justify-center">
                  <AlertTriangle className="h-5 w-5 stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--danger-ink)]">
                    Revoke invitation
                  </p>
                  <h2
                    id="workspace-revoke-invite-title"
                    className="font-notebook-title mt-1 break-all text-xl font-bold text-[var(--ink)]"
                  >
                    {`Revoke ${revokeTarget.email}?`}
                  </h2>
                </div>
              </div>
              <p className="mt-4 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
                This invitation link will stop working immediately. You can send
                a new invitation later if needed.
              </p>
              {revokeError && (
                <p className="paper-box paper-box--sm paper-box--danger mt-4 p-2.5 font-mono text-xs font-bold">
                  {revokeError}
                </p>
              )}
              <div className="mt-6 flex justify-end gap-3 border-t border-dashed border-[var(--ink)]/25 pt-4">
                <button
                  type="button"
                  onClick={() => setRevokeTarget(null)}
                  disabled={revokeInvite.isPending}
                  className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmRevoke()}
                  disabled={revokeInvite.isPending}
                  className="paper-btn paper-btn--danger paper-btn--shadow paper-btn--fold h-9 px-3.5 text-xs uppercase"
                >
                  <Ban className="h-4 w-4" />
                  {revokeInvite.isPending ? "Revoking…" : "Revoke invitation"}
                </button>
              </div>
            </RoughBox>
          </div>
        </div>
      )}
    </>
  );
}
