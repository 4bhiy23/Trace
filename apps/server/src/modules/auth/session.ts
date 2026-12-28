import { createHash, randomUUID } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";
import type { CookieOptions } from "express";
import { and, eq, gt } from "drizzle-orm";
import { env } from "../../config/env";
import { db } from "../../db/client";
import { account, session, user } from "../../db/schema";
import { HttpError } from "../../shared/http/errors";
import { createDefaultWorkspace } from "../workspaces/workspace.service";
import { generateRandomToken, type KaelProfile } from "./oidc";

export const SESSION_COOKIE_NAME = "trace_session";
export const OAUTH_STATE_COOKIE_NAME = "trace_oauth_state";

const isCrossOriginProduction =
  env.NODE_ENV === "production" &&
  new URL(env.WEB_URL).hostname !== new URL(env.API_URL).hostname;

export function getSessionCookieOptions(maxAgeMs?: number): CookieOptions {
  const sameSite: CookieOptions["sameSite"] = env.COOKIE_DOMAIN
    ? "lax"
    : isCrossOriginProduction
      ? "none"
      : "lax";
  const secure =
    env.NODE_ENV === "production" ||
    isCrossOriginProduction ||
    sameSite === "none";

  return {
    httpOnly: true,
    path: "/",
    sameSite,
    secure,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

export function getOAuthStateCookieOptions(maxAgeMs?: number): CookieOptions {
  return {
    httpOnly: true,
    path: "/api/auth",
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function readCookieHeader(
  headers: Headers | IncomingHttpHeaders,
  cookieName: string,
): string | undefined {
  const rawHeader =
    headers instanceof Headers ? headers.get("cookie") : headers.cookie;

  if (!rawHeader) return undefined;

  for (const part of rawHeader.split(";")) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = trimmed.slice(0, eqIndex).trim();
    if (name === cookieName) {
      return decodeURIComponent(trimmed.slice(eqIndex + 1).trim());
    }
  }
  return undefined;
}

export interface ActiveSession {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
  };
  session: {
    id: string;
    userId: string;
    expiresAt: Date;
  };
}

export async function createSession(
  userId: string,
  meta: { ipAddress?: string | null; userAgent?: string | null },
) {
  const rawToken = generateRandomToken(32);
  const tokenHash = hashSessionToken(rawToken);
  const ttlMs = env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);
  const sessionId = randomUUID();

  await db.insert(session).values({
    id: sessionId,
    token: tokenHash,
    userId,
    expiresAt,
    ipAddress: meta.ipAddress ?? null,
    userAgent: meta.userAgent ?? null,
    updatedAt: new Date(),
  });

  return { rawToken, sessionId, expiresAt, ttlMs };
}

export async function getSessionFromHeaders(
  headers: Headers | IncomingHttpHeaders,
): Promise<ActiveSession | null> {
  const rawToken = readCookieHeader(headers, SESSION_COOKIE_NAME);
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const [row] = await db
    .select({
      sessionId: session.id,
      sessionUserId: session.userId,
      sessionExpiresAt: session.expiresAt,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userEmailVerified: user.emailVerified,
      userImage: user.image,
    })
    .from(session)
    .innerJoin(user, eq(session.userId, user.id))
    .where(and(eq(session.token, tokenHash), gt(session.expiresAt, new Date())))
    .limit(1);

  if (!row) return null;

  return {
    user: {
      id: row.userId,
      name: row.userName,
      email: row.userEmail,
      emailVerified: row.userEmailVerified,
      image: row.userImage,
    },
    session: {
      id: row.sessionId,
      userId: row.sessionUserId,
      expiresAt: row.sessionExpiresAt,
    },
  };
}

export async function deleteSessionByRawToken(rawToken: string): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await db.delete(session).where(eq(session.token, tokenHash));
}

export async function deleteAllSessionsForUser(userId: string): Promise<void> {
  await db.delete(session).where(eq(session.userId, userId));
}

export async function findUserKaelAccount(userId: string) {
  const [row] = await db
    .select()
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, "kael")))
    .limit(1);
  return row ?? null;
}

export async function findUserIdByKaelSubject(
  subject: string,
): Promise<string | null> {
  const [row] = await db
    .select({ userId: account.userId })
    .from(account)
    .where(and(eq(account.providerId, "kael"), eq(account.accountId, subject)))
    .limit(1);
  return row?.userId ?? null;
}

export async function upsertKaelUser(profile: KaelProfile) {
  const normalizedEmail = profile.email.trim().toLowerCase();
  const displayName =
    profile.name.trim() || normalizedEmail.split("@")[0] || "User";

  const [existingAccount] = await db
    .select()
    .from(account)
    .where(
      and(
        eq(account.providerId, profile.provider),
        eq(account.accountId, profile.accountId),
      ),
    )
    .limit(1);

  if (existingAccount) {
    const [updatedUser] = await db
      .update(user)
      .set({
        name: displayName,
        image: profile.image,
        ...(profile.emailVerified ? { emailVerified: true } : {}),
        updatedAt: new Date(),
      })
      .where(eq(user.id, existingAccount.userId))
      .returning();

    await db
      .update(account)
      .set({
        accessToken: profile.accessToken,
        refreshToken: profile.refreshToken,
        idToken: profile.idToken,
        accessTokenExpiresAt: profile.accessTokenExpiresAt,
        scope: profile.scope,
        updatedAt: new Date(),
      })
      .where(eq(account.id, existingAccount.id));

    if (!updatedUser) {
      throw new HttpError(500, "INTERNAL_ERROR", "Linked user record missing");
    }

    await createDefaultWorkspace(updatedUser.id, updatedUser.name);
    return updatedUser;
  }

  const [existingByEmail] = await db
    .select()
    .from(user)
    .where(eq(user.email, normalizedEmail))
    .limit(1);

  let targetUser = existingByEmail;

  if (targetUser) {
    if (!profile.emailVerified) {
      throw new HttpError(
        403,
        "FORBIDDEN",
        "Verify your email address with this provider before linking to an existing account",
      );
    }

    const [updatedUser] = await db
      .update(user)
      .set({
        name: targetUser.name || displayName,
        image: targetUser.image ?? profile.image,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(user.id, targetUser.id))
      .returning();

    if (updatedUser) {
      targetUser = updatedUser;
    }
  } else {
    const [createdUser] = await db
      .insert(user)
      .values({
        id: randomUUID(),
        name: displayName,
        email: normalizedEmail,
        emailVerified: profile.emailVerified,
        image: profile.image,
      })
      .returning();

    if (!createdUser) {
      throw new HttpError(500, "INTERNAL_ERROR", "Failed to create user");
    }
    targetUser = createdUser;
  }

  await db.insert(account).values({
    id: randomUUID(),
    accountId: profile.accountId,
    providerId: profile.provider,
    userId: targetUser.id,
    accessToken: profile.accessToken,
    refreshToken: profile.refreshToken,
    idToken: profile.idToken,
    accessTokenExpiresAt: profile.accessTokenExpiresAt,
    scope: profile.scope,
    updatedAt: new Date(),
  });

  await createDefaultWorkspace(targetUser.id, targetUser.name);
  return targetUser;
}
