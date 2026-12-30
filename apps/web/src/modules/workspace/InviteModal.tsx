"use client";

import { useRef, useState, type FormEvent } from "react";
import { ChevronDown, Shield, UserPlus } from "lucide-react";
import { inviteRoleSchema, type InviteRole } from "@trace/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useInviteMember } from "@/features/workspaces/queries/workspace.mutations";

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
  canChangeMemberRoles = false,
  canInviteMembers = canChangeMemberRoles,
}: InviteModalProps) {
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<InviteRole>("member");
  const title = useRef<HTMLHeadingElement>(null);

  const inviteMutation = useInviteMember(workspaceId);
  const selectedInviteRole = canChangeMemberRoles ? inviteRole : "member";

  function handleClose() {
    setEmail("");
    setInviteRole("member");
    inviteMutation.reset();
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

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent initialFocus={title} className="sm:max-w-lg">
        <header className="flex items-start gap-3.5 border-b border-dashed border-[var(--ink)]/35 pr-10 pb-4">
          <div className="paper-box paper-box--lime paper-box--shadow flex h-11 w-11 shrink-0 items-center justify-center">
            <UserPlus className="h-5 w-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
              WORKSPACE INVITE
            </p>
            <DialogTitle
              ref={title}
              tabIndex={-1}
              className="font-notebook-title text-2xl leading-tight font-bold outline-none"
            >
              Invite people
            </DialogTitle>
            <DialogDescription className="mt-0.5 wrap-anywhere">
              {workspaceName || "Workspace"}
            </DialogDescription>
          </div>
        </header>

        {canInviteMembers ? (
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-3">
              <label className="grid min-w-0 gap-1.5 font-mono text-xs font-bold uppercase tracking-wider">
                Email address
                <Input
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={inviteMutation.isPending}
                  required
                  className="h-10 text-base sm:text-xs"
                />
              </label>

              {canChangeMemberRoles && (
                <label className="grid gap-1.5 font-mono text-xs font-bold uppercase tracking-wider">
                  Workspace role
                  <div className="paper-box paper-box--white relative flex h-10 items-center pr-8 pl-3">
                    <select
                      value={selectedInviteRole}
                      disabled={inviteMutation.isPending}
                      onChange={(event) =>
                        setInviteRole(
                          inviteRoleSchema.parse(event.target.value),
                        )
                      }
                      aria-describedby="invite-role-description"
                      className="w-full cursor-pointer appearance-none bg-transparent font-mono text-base font-bold text-[var(--ink)] outline-none sm:text-xs"
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 stroke-[2.4]" />
                  </div>
                </label>
              )}

              <p
                id="invite-role-description"
                className="flex items-start gap-1.5 font-mono text-[11px] leading-relaxed text-[var(--ink-mute)]"
              >
                <Shield
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0"
                />
                <span>
                  {selectedInviteRole === "admin" ? "Admin" : "Member"} ·{" "}
                  {roleDescription[selectedInviteRole]}
                </span>
              </p>
            </div>

            {inviteMutation.isError && (
              <p
                role="alert"
                className="paper-box paper-box--sm paper-box--danger px-3 py-2 font-mono text-xs font-bold"
              >
                {inviteMutation.error.message}
              </p>
            )}
            {inviteMutation.isSuccess && (
              <p
                role="status"
                className="paper-box paper-box--sm paper-box--lime px-3 py-2 font-mono text-xs font-bold"
              >
                Invitation sent to {inviteMutation.variables.email}.
              </p>
            )}

            <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/30 pt-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={inviteMutation.isPending}
                className="h-9.5"
              >
                Cancel
              </Button>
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
          </form>
        ) : (
          <p className="font-mono text-xs text-[var(--ink-mute)]">
            Only workspace owners and admins can invite new members.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
