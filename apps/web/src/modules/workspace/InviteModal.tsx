"use client";

import { useRef, useState, type FormEvent } from "react";
import { Search, Shield, UserPlus, Users, ChevronDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { inviteRoleSchema, type InviteRole } from "@trace/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { workspaceQueries } from "@/features/workspaces/queries/workspace.options";
import {
  useInviteMember,
  useUpdateMemberRole,
} from "@/features/workspaces/queries/workspace.mutations";

interface InviteModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceId?: string;
  workspaceName?: string;
  currentUserId?: string;
  canChangeMemberRoles?: boolean;
  canInviteMembers?: boolean;
}

const roleDescription = {
  admin: "Can manage members and edit every project in this workspace.",
  member:
    "Can view every project and edit projects where they have editor access.",
};

export function InviteModal({
  isOpen,
  onClose,
  workspaceId = "",
  workspaceName,
  currentUserId,
  canChangeMemberRoles = false,
  canInviteMembers = canChangeMemberRoles,
}: InviteModalProps) {
  const [search, setSearch] = useState("");
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<InviteRole>("member");
  const [roleChange, setRoleChange] = useState<{
    userId: string;
    role: InviteRole;
  } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const roleButton = useRef<HTMLButtonElement>(null);

  const membersQuery = useQuery({
    ...workspaceQueries.members(workspaceId),
    enabled: isOpen && Boolean(workspaceId),
  });
  const inviteMutation = useInviteMember(workspaceId);
  const roleMutation = useUpdateMemberRole(workspaceId);

  const members = membersQuery.data ?? [];
  const term = search.trim().toLowerCase();
  const visibleMembers = members.filter((member) =>
    [member.name, member.email, member.role].some((value) =>
      value.toLowerCase().includes(term),
    ),
  );
  const selectedInviteRole = canChangeMemberRoles ? inviteRole : "member";

  function handleClose() {
    setSearch("");
    setEmail("");
    setInviteRole("member");
    setRoleChange(null);
    inviteMutation.reset();
    roleMutation.reset();
    onClose();
  }

  function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (
      !canInviteMembers ||
      !workspaceId ||
      !address ||
      inviteMutation.isPending
    )
      return;

    inviteMutation.mutate(
      { email: address, role: selectedInviteRole },
      { onSuccess: () => setEmail("") },
    );
  }

  function closeRoleChange() {
    (roleButton.current ?? title.current)?.focus();
    setRoleChange(null);
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent initialFocus={title} className="sm:max-w-xl">
        <header className="flex items-start gap-3.5 border-b border-dashed border-[var(--ink)]/35 pr-10 pb-4">
          <div className="paper-box paper-box--lime paper-box--shadow flex h-11 w-11 shrink-0 items-center justify-center">
            <Users className="h-5 w-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
              DIRECTORY &amp; INVITES
            </p>
            <DialogTitle
              ref={title}
              tabIndex={-1}
              className="font-notebook-title text-2xl leading-tight font-bold outline-none"
            >
              Workspace people
            </DialogTitle>
            <DialogDescription className="mt-0.5 wrap-anywhere">
              {workspaceName || "Workspace"}
            </DialogDescription>
          </div>
        </header>

        <div className="max-h-[calc(100dvh-14rem)] min-h-0 space-y-5 overflow-y-auto overscroll-contain pr-1">
          <section aria-labelledby="workspace-members-heading">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3
                id="workspace-members-heading"
                className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
              >
                Members{" "}
                {membersQuery.data && (
                  <span className="ml-1 tabular-nums opacity-70">
                    ({members.length})
                  </span>
                )}
              </h3>
              {!canChangeMemberRoles && (
                <p className="font-mono text-[11px] text-[var(--ink-mute)]">
                  The workspace owner can change roles.
                </p>
              )}
            </div>

            {membersQuery.isPending ? (
              <p role="status" className="py-4 font-mono text-xs">
                Loading members…
              </p>
            ) : membersQuery.isError && !membersQuery.data ? (
              <div className="flex flex-wrap items-center gap-3 py-2">
                <p role="alert" className="font-mono text-xs">
                  Could not load workspace members.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void membersQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            ) : members.length === 0 ? (
              <p className="py-4 font-mono text-xs">
                There are no members to show.
              </p>
            ) : (
              <>
                <div className="relative mb-3">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2 opacity-70"
                  />
                  <Input
                    type="search"
                    aria-label="Search members"
                    placeholder="Search by name, email, or role"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="h-9.5 pl-9"
                  />
                </div>
                {visibleMembers.length === 0 ? (
                  <p role="status" className="py-4 font-mono text-xs">
                    No members match your search.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {visibleMembers.map((member) => {
                      const name = member.name || member.email;
                      const canEditRole =
                        canChangeMemberRoles && member.role !== "owner";
                      const isReviewing =
                        canEditRole && roleChange?.userId === member.userId;
                      return (
                        <li
                          key={member.userId}
                          className="paper-box paper-box--white px-3.5 py-2.5"
                        >
                          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:flex">
                            <div
                              className={`flex min-w-0 flex-1 items-center gap-2.5 ${canEditRole ? "row-span-2" : ""}`}
                            >
                              <span
                                aria-hidden="true"
                                className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-[#111111] bg-[#111111] font-mono text-xs font-bold text-[#e9ffa3]"
                              >
                                {name.slice(0, 2).toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <p className="font-notebook-title wrap-anywhere text-sm font-bold">
                                  {name}{" "}
                                  {member.userId === currentUserId && (
                                    <span className="font-mono text-[11px] font-normal opacity-75">
                                      (you)
                                    </span>
                                  )}
                                </p>
                                {member.name && (
                                  <p className="wrap-anywhere font-mono text-[11px] text-[var(--ink-mute)]">
                                    {member.email}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span
                              className={`paper-box paper-box--sm justify-self-end px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase ${
                                member.role === "owner"
                                  ? "paper-box--lime"
                                  : "paper-box--tan"
                              }`}
                            >
                              {member.role}
                            </span>
                            {canEditRole && (
                              <Button
                                ref={isReviewing ? roleButton : undefined}
                                type="button"
                                variant="ghost"
                                size="xs"
                                aria-label={`Change role for ${name}`}
                                aria-expanded={isReviewing}
                                aria-disabled={roleMutation.isPending}
                                onClick={() => {
                                  if (roleMutation.isPending) return;
                                  roleMutation.reset();
                                  setRoleChange(
                                    isReviewing
                                      ? null
                                      : {
                                          userId: member.userId,
                                          role:
                                            member.role === "admin"
                                              ? "member"
                                              : "admin",
                                        },
                                  );
                                }}
                                className="justify-self-end"
                              >
                                Change role
                              </Button>
                            )}
                          </div>
                          {isReviewing && (
                            <div className="paper-box paper-box--cream mt-3 p-3">
                              <p className="font-notebook-title text-sm font-bold">
                                {roleChange.role === "admin"
                                  ? "Make admin"
                                  : "Make member"}
                              </p>
                              <p className="mt-1 font-mono text-xs text-[var(--ink-mute)]">
                                {roleDescription[roleChange.role]}
                              </p>
                              {roleMutation.isError && (
                                <p
                                  role="alert"
                                  className="paper-box paper-box--sm paper-box--danger mt-2 px-2.5 py-1.5 font-mono text-xs font-bold"
                                >
                                  {roleMutation.error.message}
                                </p>
                              )}
                              <div className="mt-3 flex flex-wrap justify-end gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={roleMutation.isPending}
                                  onClick={() => {
                                    roleMutation.reset();
                                    closeRoleChange();
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={roleMutation.isPending}
                                  onClick={() =>
                                    roleMutation.mutate(roleChange, {
                                      onSuccess: closeRoleChange,
                                    })
                                  }
                                >
                                  {roleMutation.isPending
                                    ? "Saving…"
                                    : "Save role"}
                                </Button>
                              </div>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}

            {roleMutation.isSuccess && (
              <p role="status" className="mt-2 font-mono text-xs font-bold">
                {roleMutation.data.name || roleMutation.data.email} is now{" "}
                {roleMutation.data.role === "admin" ? "an admin" : "a member"}.
              </p>
            )}
          </section>

          {canInviteMembers && (
            <section
              aria-labelledby="invite-member-heading"
              className="border-t border-dashed border-[var(--ink)]/30 pt-4"
            >
              <h3
                id="invite-member-heading"
                className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider"
              >
                <UserPlus aria-hidden="true" className="size-4" />
                Invite by email
              </h3>
              <form onSubmit={handleInvite} className="mt-3">
                <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <label className="grid min-w-0 gap-1.5 font-mono text-xs font-bold uppercase tracking-wider">
                    Email address
                    <Input
                      type="email"
                      placeholder="name@example.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      disabled={inviteMutation.isPending}
                      required
                      className="h-9.5"
                    />
                  </label>
                  {canChangeMemberRoles && (
                    <label className="grid gap-1.5 font-mono text-xs font-bold uppercase tracking-wider">
                      Workspace role
                      <div className="paper-box paper-box--white relative flex h-9.5 items-center pr-7 pl-3">
                        <select
                          value={selectedInviteRole}
                          disabled={inviteMutation.isPending}
                          onChange={(event) =>
                            setInviteRole(
                              inviteRoleSchema.parse(event.target.value),
                            )
                          }
                          aria-describedby="invite-role-description"
                          className="w-full cursor-pointer appearance-none bg-transparent font-mono text-xs font-bold text-[var(--ink)] outline-none"
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 stroke-[2.4]" />
                      </div>
                    </label>
                  )}
                  <Button
                    type="submit"
                    disabled={
                      inviteMutation.isPending || !email.trim() || !workspaceId
                    }
                    className="h-9.5"
                  >
                    {inviteMutation.isPending ? "Sending…" : "Send invite"}
                  </Button>
                </div>
                <p
                  id="invite-role-description"
                  className="mt-2.5 flex items-start gap-1.5 font-mono text-[11px] text-[var(--ink-mute)]"
                >
                  <Shield aria-hidden="true" className="size-3.5 shrink-0" />
                  {selectedInviteRole === "admin" ? "Admin" : "Member"} ·{" "}
                  {roleDescription[selectedInviteRole]}
                </p>
                {inviteMutation.isError && (
                  <p
                    role="alert"
                    className="paper-box paper-box--sm paper-box--danger mt-2.5 px-3 py-2 font-mono text-xs font-bold"
                  >
                    {inviteMutation.error.message}
                  </p>
                )}
                {inviteMutation.isSuccess && (
                  <p
                    role="status"
                    className="paper-box paper-box--sm paper-box--lime mt-2.5 px-3 py-2 font-mono text-xs font-bold"
                  >
                    Invitation sent to {inviteMutation.variables.email}.
                  </p>
                )}
              </form>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
