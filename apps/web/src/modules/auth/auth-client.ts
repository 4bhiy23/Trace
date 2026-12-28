"use client";

import { useEffect, useState } from "react";
import {
  apiRoutes,
  type AuthProvidersResponse,
  type AuthSessionResponse,
} from "@trace/shared";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_BETTER_AUTH_URL ??
  "http://localhost:4000"
).replace(/\/$/, "");

export interface AuthSessionError {
  status?: number;
  message: string;
}

export interface UseSessionResult {
  data: AuthSessionResponse;
  isPending: boolean;
  error: AuthSessionError | null;
}

export function getAuthLoginUrl(callbackUrl = "/workspace"): string {
  const url = new URL(`${API_BASE_URL}${apiRoutes.authLogin}`);
  if (callbackUrl) {
    url.searchParams.set("callbackUrl", callbackUrl);
  }
  return url.toString();
}

export async function fetchAuthProviders(): Promise<AuthProvidersResponse> {
  const response = await fetch(`${API_BASE_URL}${apiRoutes.authProviders}`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch auth providers (${response.status})`);
  }
  return (await response.json()) as AuthProvidersResponse;
}

export async function fetchSession(): Promise<AuthSessionResponse> {
  const response = await fetch(`${API_BASE_URL}${apiRoutes.authGetSession}`, {
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const err = new Error(
      `Session request failed (${response.status})`,
    ) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }
  return (await response.json()) as AuthSessionResponse;
}

export function useSession(): UseSessionResult {
  const [data, setData] = useState<AuthSessionResponse>(null);
  const [isPending, setIsPending] = useState(true);
  const [error, setError] = useState<AuthSessionError | null>(null);

  useEffect(() => {
    let active = true;
    void fetchSession()
      .then((session) => {
        if (!active) return;
        setData(session);
        setError(null);
        setIsPending(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const status =
          typeof err === "object" &&
          err !== null &&
          "status" in err &&
          typeof (err as { status?: unknown }).status === "number"
            ? (err as { status: number }).status
            : undefined;
        setData(null);
        setError({
          status,
          message:
            err instanceof Error ? err.message : "Failed to verify session",
        });
        setIsPending(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { data, isPending, error };
}

export async function signOut(): Promise<{
  ok: boolean;
  logoutUrl?: string | null;
}> {
  const response = await fetch(`${API_BASE_URL}${apiRoutes.authSignOut}`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    return { ok: false, logoutUrl: null };
  }
  return (await response.json()) as { ok: boolean; logoutUrl?: string | null };
}

export const authClient = {
  useSession,
  signOut,
  getLoginUrl: getAuthLoginUrl,
  fetchProviders: fetchAuthProviders,
};

export async function signOutWithOfflineCleanup(
  userId: string | undefined,
): Promise<string | null> {
  try {
    const result = await signOut();
    return result.logoutUrl ?? null;
  } finally {
    if (userId) {
      const { clearOfflineAccount } = await import("../canvas/offline-drafts");
      await clearOfflineAccount(userId).catch(() => {});
    }
  }
}
