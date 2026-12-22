"use client";

import { useId, useState } from "react";
import type { FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { authClient } from "./auth-client";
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

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<
    "google" | "github" | null
  >(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success" | "info";
    text: string;
  } | null>(null);

  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();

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
      /^\/join(?:\/[\w-]+)*(?:\?[\w=&%-]+)?$/i.test(callback)
    ) {
      return callback;
    }
    return "/workspace";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatusMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === "sign-up") {
        const { error } = await authClient.signUp.email({
          email,
          password,
          name: name.trim() || email.split("@")[0] || "User",
        });

        if (error) {
          setStatusMessage({
            type: "error",
            text:
              error.message ||
              "Failed to create account. Please verify your credentials.",
          });
        } else {
          setStatusMessage({
            type: "success",
            text: "Account created. Opening workspace…",
          });
          setTimeout(() => {
            window.location.href = destination();
          }, 600);
        }
      } else {
        const { error } = await authClient.signIn.email({
          email,
          password,
        });

        if (error) {
          setStatusMessage({
            type: "error",
            text:
              error.message || "Invalid email or password. Please try again.",
          });
        } else {
          setStatusMessage({
            type: "success",
            text: "Signed in. Opening workspace…",
          });
          setTimeout(() => {
            window.location.href = destination();
          }, 600);
        }
      }
    } catch {
      setStatusMessage({
        type: "error",
        text: "Could not connect to authentication service. Verify the server is running.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSocialSignIn(provider: "google" | "github") {
    setStatusMessage(null);
    setSocialLoading(provider);

    try {
      const { error } = await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}${destination()}`,
      });

      if (error) {
        setStatusMessage({
          type: "error",
          text: error.message || `Failed to sign in with ${provider}.`,
        });
      }
    } catch {
      setStatusMessage({
        type: "info",
        text: `${provider.charAt(0).toUpperCase() + provider.slice(1)} authentication requires OAuth secrets on the server.`,
      });
    } finally {
      setSocialLoading(null);
    }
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

        <div className="mb-4">
          <h2 className="font-notebook-title text-2xl leading-tight font-bold tracking-tight text-[var(--ink)] sm:text-[27px]">
            {mode === "sign-up" ? "Create your notebook" : "Welcome back"}
          </h2>
          <p className="mt-1 font-mono text-xs leading-relaxed text-[var(--ink-mute)]">
            {mode === "sign-up"
              ? "Set up your account and default workspace."
              : "Sign in to access your projects and live rooms."}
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "sign-up" && (
            <div>
              <label
                htmlFor={nameId}
                className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]"
              >
                Name
              </label>
              <div className="paper-input-wrap w-full">
                <input
                  id={nameId}
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10.5 w-full border-0 bg-transparent px-3.5 font-mono text-sm font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor={emailId}
              className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]"
            >
              Email
            </label>
            <div className="paper-input-wrap w-full">
              <input
                id={emailId}
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10.5 w-full border-0 bg-transparent px-3.5 font-mono text-sm font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor={passwordId}
              className="mb-1.5 block font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink)]"
            >
              Password
            </label>
            <div className="paper-input-wrap relative w-full">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete={
                  mode === "sign-up" ? "new-password" : "current-password"
                }
                placeholder={
                  mode === "sign-up"
                    ? "At least 8 characters"
                    : "Enter your password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10.5 w-full border-0 bg-transparent pr-11 pl-3.5 font-mono text-sm font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer p-1 text-[var(--ink-mute)] transition-colors hover:text-[var(--ink)] focus:outline-none"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={2} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={2} />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="paper-btn paper-btn--lime paper-btn--shadow mt-1 flex h-11 w-full items-center justify-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.06em]"
          >
            {isSubmitting ? (
              <>
                <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#111111] border-t-transparent" />
                <span>
                  {mode === "sign-up" ? "Creating account…" : "Signing in…"}
                </span>
              </>
            ) : (
              <span>{mode === "sign-up" ? "Create account" : "Sign in"}</span>
            )}
          </button>
        </form>

        <div className="relative my-5 flex items-center justify-center">
          <div className="w-full border-t border-dashed border-[var(--ink)]/25" />
          <span className="paper-box paper-box--sm paper-box--tan absolute px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider">
            or continue with
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isSubmitting || socialLoading !== null}
            onClick={() => handleSocialSignIn("google")}
            className="paper-btn paper-btn--white paper-btn--shadow flex h-10.5 w-full items-center justify-center gap-2 text-xs font-bold"
          >
            {socialLoading === "google" ? (
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--ink)] border-t-transparent" />
            ) : (
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            )}
            <span>Google</span>
          </button>

          <button
            type="button"
            disabled={isSubmitting || socialLoading !== null}
            onClick={() => handleSocialSignIn("github")}
            className="paper-btn paper-btn--white paper-btn--shadow flex h-10.5 w-full items-center justify-center gap-2 text-xs font-bold"
          >
            {socialLoading === "github" ? (
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-[var(--ink)] border-t-transparent" />
            ) : (
              <svg
                className="h-4 w-4 shrink-0 fill-current"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                />
              </svg>
            )}
            <span>GitHub</span>
          </button>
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
