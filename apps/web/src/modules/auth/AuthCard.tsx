"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { AuthProvidersResponse } from "@trace/shared";
import { fetchAuthProviders, getAuthLoginUrl } from "./auth-client";
import { RoughBox } from "../workspace/RoughBox";
import { SpiralBinding } from "../workspace/SpiralBinding";
import { cn } from "@/lib/utils";

interface AuthCardProps {
  initialMode?: "sign-in" | "sign-up";
  mode?: "sign-in" | "sign-up";
  onModeChange?: (mode: "sign-in" | "sign-up") => void;
}

export function AuthCard({
  initialMode = "sign-up",
  mode: controlledMode,
  onModeChange,
}: AuthCardProps) {
  const [internalMode, setInternalMode] = useState<"sign-in" | "sign-up">(
    initialMode,
  );
  const mode = controlledMode ?? internalMode;

  const [providers, setProviders] = useState<AuthProvidersResponse | null>(
    null,
  );
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(() => {
    if (typeof window === "undefined") return null;
    const errorParam = new URLSearchParams(window.location.search).get("error");
    return errorParam ? { type: "error", text: errorParam } : null;
  });

  useEffect(() => {
    let active = true;
    void fetchAuthProviders()
      .then((result) => {
        if (active) setProviders(result);
      })
      .catch(() => {
        if (active) {
          setStatusMessage(
            (prev) =>
              prev ?? {
                type: "error",
                text: "Could not connect to authentication service. Verify the server is running.",
              },
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function switchMode(nextMode: "sign-in" | "sign-up") {
    if (nextMode === mode) return;
    setStatusMessage(null);
    if (onModeChange) {
      onModeChange(nextMode);
    } else {
      setInternalMode(nextMode);
    }
  }

  function destination() {
    const callback =
      new URLSearchParams(window.location.search).get("callbackUrl") ?? "";
    if (
      /^\/canvas\/[0-9a-f-]{36}$/i.test(callback) ||
      /^\/workspace(?:\/[\w-]+)*$/i.test(callback) ||
      /^\/dashboard(?:\/[\w-]+)*$/i.test(callback) ||
      /^\/join(?:\/[\w-]+)*(?:\?[\w=&%-]+)?$/i.test(callback)
    ) {
      return callback;
    }
    return "/workspace";
  }

  function handleKaelLogin() {
    if (providers && !providers.kael) {
      setStatusMessage({
        type: "info",
        text: "Kael SSO is not configured on the server yet.",
      });
      return;
    }

    setStatusMessage(null);
    setIsRedirecting(true);
    window.location.href = getAuthLoginUrl(destination());
  }

  return (
    <div className="relative w-full max-w-[460px] pt-5">
      <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
        <SpiralBinding seed={11} />
      </div>

      <RoughBox
        seed={15}
        fill="var(--paper-notepad)"
        rings="none"
        tape="none"
        ruled={true}
        marginRule={false}
        className="w-full"
        bodyClassName="p-6 pt-10 sm:px-8 sm:pb-7 text-[var(--ink)]"
      >
        {/* Mode Switcher Tabs */}
        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mb-5 grid grid-cols-2 gap-2.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "sign-in"}
            onClick={() => switchMode("sign-in")}
            className={cn(
              "paper-btn h-9 text-xs uppercase tracking-wider",
              mode === "sign-in"
                ? "paper-btn--lime paper-btn--shadow"
                : "paper-btn--white",
            )}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "sign-up"}
            onClick={() => switchMode("sign-up")}
            className={cn(
              "paper-btn h-9 text-xs uppercase tracking-wider",
              mode === "sign-up"
                ? "paper-btn--lime paper-btn--shadow"
                : "paper-btn--white",
            )}
          >
            Create account
          </button>
        </div>

        <div className="mb-5">
          <h2 className="font-notebook-title text-2xl leading-tight font-bold tracking-tight text-[var(--ink)] sm:text-[27px]">
            {mode === "sign-up" ? "Create your notebook" : "Welcome back"}
          </h2>
          <p className="mt-1 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
            {mode === "sign-up"
              ? "Continue with Kael SSO to create your account and default workspace."
              : "Sign in with Kael SSO to access your projects and live rooms."}
          </p>
        </div>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "paper-box paper-box--sm mb-4 flex items-start gap-2 p-2.5 text-xs",
              statusMessage.type === "error"
                ? "paper-box--danger"
                : statusMessage.type === "success"
                  ? "paper-box--lime"
                  : "paper-box--white",
            )}
          >
            <span className="shrink-0 font-mono font-bold">
              {statusMessage.type === "error"
                ? "!"
                : statusMessage.type === "success"
                  ? "✓"
                  : "ℹ"}
            </span>
            <span className="font-mono text-xs leading-snug font-semibold">
              {statusMessage.text}
            </span>
          </div>
        )}

        {/* Primary Kael OIDC SSO Button */}
        <button
          type="button"
          disabled={isRedirecting}
          onClick={handleKaelLogin}
          className="paper-btn paper-btn--lime paper-btn--shadow flex h-12 w-full items-center justify-center gap-2.5 font-mono text-xs font-bold uppercase tracking-[0.06em]"
        >
          {isRedirecting ? (
            <>
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#111111] border-t-transparent" />
              <span>Redirecting to Kael…</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4 shrink-0 stroke-[2.3]" />
              <span>
                {mode === "sign-up"
                  ? "Get started with Kael"
                  : "Continue with Kael"}
              </span>
            </>
          )}
        </button>

        <div className="paper-box paper-box--sm paper-box--white mt-4 p-3 font-mono text-[11px] leading-relaxed text-[var(--ink-mute)]">
          Sign in with email &amp; password, Google, GitHub, or MFA directly
          through Kael (DevClub Auth).
        </div>

        <div className="mt-5 border-t border-dashed border-[var(--ink)]/20 pt-3.5 text-center font-mono text-xs text-[var(--ink-mute)]">
          <span>
            {mode === "sign-up"
              ? "Already have an account? "
              : "Need a workspace? "}
          </span>
          <button
            type="button"
            onClick={() =>
              switchMode(mode === "sign-up" ? "sign-in" : "sign-up")
            }
            className="cursor-pointer font-bold text-[var(--ink)] underline decoration-2 hover:bg-[#e9ffa3] hover:text-[#111111]"
          >
            {mode === "sign-up" ? "Sign in" : "Create account"}
          </button>
        </div>
      </RoughBox>
    </div>
  );
}
