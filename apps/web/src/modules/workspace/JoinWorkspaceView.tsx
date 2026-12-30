"use client";

import React, { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  UserPlus,
  Shield,
  Check,
  AlertCircle,
  LogIn,
  LogOut,
  X,
} from "lucide-react";
import {
  authClient,
  signOutWithOfflineCleanup,
} from "@/modules/auth/auth-client";
import { useAcceptInvite } from "@/features/workspaces/queries/workspace.mutations";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";

export function JoinWorkspaceView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const { data: sessionData, isPending: isSessionPending } =
    authClient.useSession();
  const acceptInviteMutation = useAcceptInvite();

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const currentUser = sessionData?.user;

  const currentUrl =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "/join/workspace";

  const handleAccept = async () => {
    if (!token) {
      setErrorMessage("Missing invitation token in the link.");
      return;
    }

    setErrorMessage(null);
    try {
      await acceptInviteMutation.mutateAsync(token);
      setIsSuccess(true);
      setTimeout(() => {
        router.push("/workspace");
      }, 1200);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to accept invitation.";
      setErrorMessage(msg);
    }
  };

  const handleSignOutAndSwitch = async () => {
    try {
      await signOutWithOfflineCleanup(currentUser?.id);
    } catch {
      // Ignore errors on sign out
    } finally {
      window.location.href = `/login?callbackUrl=${encodeURIComponent(currentUrl)}`;
    }
  };

  const isEmailMismatch =
    errorMessage?.toLowerCase().includes("another email") ||
    errorMessage?.toLowerCase().includes("belongs to another");

  const initials = currentUser
    ? (currentUser.name || currentUser.email).slice(0, 2).toUpperCase()
    : "";

  return (
    <div className="grid-paper relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4 select-none">
      <div className="relative my-6 w-full max-w-140 pt-5 select-none animate-in zoom-in-95 duration-200">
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
                <UserPlus className="h-6 w-6 stroke-[2.2]" />
              </div>

              <div className="min-w-0">
                <div className="mb-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
                  WORKSPACE INVITATION
                </div>
                <div className="flex items-center">
                  <h2 className="font-notebook-title text-2xl leading-none font-bold tracking-tight text-[var(--ink)]">
                    Join Workspace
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
                  Accept invitation to collaborate in real-time.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => router.push("/workspace")}
              aria-label="Close"
              className="paper-btn paper-btn--white paper-btn--shadow mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center p-0"
            >
              <X className="h-5 w-5 stroke-[2.6]" />
            </button>
          </div>

          <div className="my-4 w-full border-b border-dashed border-[var(--ink)]/35" />

          {isSessionPending ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-[var(--ink)] border-t-transparent" />
              <p className="font-mono text-xs text-[var(--ink-mute)]">
                Checking your session...
              </p>
            </div>
          ) : !currentUser ? (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                    AUTHENTICATION
                  </span>
                  <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--danger-ink)]">
                    REQUIRED
                  </span>
                </div>
                <div className="paper-box paper-box--white flex w-full flex-col items-start gap-1 px-3.5 py-3">
                  <div className="font-notebook-title text-sm font-bold text-[var(--ink)]">
                    Sign in required to accept invitation
                  </div>
                  <div className="font-mono text-[11px] leading-relaxed text-[var(--ink-mute)]">
                    Please log in with the email address where you received the
                    invite.
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/30 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3.5">
                <a
                  href={`/signup?callbackUrl=${encodeURIComponent(currentUrl)}`}
                  className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
                >
                  <span>CREATE ACCOUNT</span>
                </a>

                <a
                  href={`/login?callbackUrl=${encodeURIComponent(currentUrl)}`}
                  className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
                >
                  <LogIn className="h-4 w-4 stroke-[2.4]" />
                  <span>SIGN IN</span>
                </a>
              </div>
            </div>
          ) : !token ? (
            <div className="space-y-4">
              <div className="paper-box paper-box--danger flex w-full flex-col items-start gap-1 px-3.5 py-3">
                <div className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>Missing Invitation Token</span>
                </div>
                <div className="font-mono text-[11px] leading-relaxed text-[var(--ink)]">
                  The invitation link appears incomplete or missing the security
                  token. Please open the link sent directly to your email.
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-dashed border-[var(--ink)]/30 pt-4">
                <button
                  type="button"
                  onClick={() => router.push("/workspace")}
                  className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
                >
                  <span>GO TO WORKSPACE</span>
                </button>
              </div>
            </div>
          ) : isSuccess ? (
            <div className="space-y-3 py-8 text-center">
              <div className="paper-box paper-box--lime paper-box--shadow mx-auto flex h-12 w-12 items-center justify-center">
                <Check className="h-7 w-7 stroke-[2.8]" />
              </div>
              <h3 className="font-notebook-title text-xl font-bold text-[var(--ink)]">
                Invitation Accepted!
              </h3>
              <p className="font-mono text-xs text-[var(--ink-mute)]">
                Redirecting to your workspace...
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                    SIGNED IN ACCOUNT
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOutAndSwitch}
                    className="flex cursor-pointer items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--ink-mute)] transition-colors hover:text-[var(--ink)]"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>SWITCH ACCOUNT</span>
                  </button>
                </div>

                <div className="paper-box paper-box--white flex w-full items-center justify-between px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#111111] bg-[#111111] font-mono text-xs font-bold text-[#E9FFA3]">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="font-notebook-title truncate text-sm font-bold text-[var(--ink)]">
                        {currentUser.name || currentUser.email.split("@")[0]}
                      </div>
                      <div className="truncate font-mono text-[10px] text-[var(--ink-mute)]">
                        {currentUser.email}
                      </div>
                    </div>
                  </div>

                  <div className="ml-2 flex shrink-0 items-center gap-1.5">
                    <span className="paper-box paper-box--sm paper-box--lime flex items-center gap-1 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider">
                      <Shield className="h-3 w-3 stroke-[2.2]" />
                      <span>ACTIVE</span>
                    </span>
                  </div>
                </div>
              </div>

              {errorMessage && (
                <div className="paper-box paper-box--danger flex w-full flex-col items-start gap-1 px-3.5 py-3">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Unable to Accept</span>
                  </div>
                  <div className="font-mono text-[11px] leading-relaxed text-[var(--ink)]">
                    {errorMessage}
                  </div>
                  {isEmailMismatch && (
                    <div className="mt-0.5 font-mono text-[10px] text-[var(--ink-mute)]">
                      You are currently signed in as{" "}
                      <span className="font-bold text-[var(--ink)]">
                        {currentUser.email}
                      </span>
                      . Please switch accounts to the email that received this
                      invite.
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1.5 px-1 font-mono text-[11px] text-[var(--ink-mute)]">
                <div className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-[var(--ink)] text-[10px] font-bold">
                  i
                </div>
                <span>
                  Click below to join this workspace and access its projects.
                </span>
              </div>

              <div className="flex flex-col-reverse gap-2.5 border-t border-dashed border-[var(--ink)]/30 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => router.push("/workspace")}
                  className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
                >
                  <span>CANCEL</span>
                </button>

                <button
                  type="button"
                  onClick={handleAccept}
                  disabled={acceptInviteMutation.isPending}
                  className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
                >
                  <Check className="h-4 w-4 stroke-[2.4]" />
                  <span>
                    {acceptInviteMutation.isPending
                      ? "JOINING..."
                      : "ACCEPT INVITATION"}
                  </span>
                </button>
              </div>
            </div>
          )}
        </RoughBox>
      </div>
    </div>
  );
}
