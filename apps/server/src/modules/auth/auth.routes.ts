import express, { type Express } from "express";
import { apiPaths } from "@trace/shared";
import { env } from "../../config/env";
import { HttpError } from "../../shared/http/errors";
import {
  buildKaelAuthorizationUrl,
  buildKaelLogoutUrl,
  createOAuthState,
  exchangeKaelCodeForProfile,
  getConfiguredProviders,
  isKaelConfigured,
  revokeKaelToken,
  sanitizeCallbackUrl,
  verifyKaelBackchannelLogoutToken,
  verifyStatePayload,
} from "./oidc";
import {
  createSession,
  deleteAllSessionsForUser,
  deleteSessionByRawToken,
  findUserIdByKaelSubject,
  findUserKaelAccount,
  getOAuthStateCookieOptions,
  getSessionCookieOptions,
  getSessionFromHeaders,
  OAUTH_STATE_COOKIE_NAME,
  readCookieHeader,
  SESSION_COOKIE_NAME,
  upsertKaelUser,
} from "./session";

const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000;

function redirectToLoginError(message: string) {
  const url = new URL("/login", env.WEB_URL);
  url.searchParams.set("error", message);
  return url.toString();
}

/**
 * Registers Kael OIDC login, callback, session, sign-out, and back-channel logout routes.
 */
export function registerAuthRoutes(app: Express) {
  app.get(apiPaths.authProviders, (_request, response) => {
    response.json(getConfiguredProviders());
  });

  app.get(apiPaths.authLogin, async (request, response) => {
    if (!isKaelConfigured()) {
      response.redirect(
        302,
        redirectToLoginError("Kael SSO is not configured on the server"),
      );
      return;
    }

    const callbackUrl = sanitizeCallbackUrl(request.query.callbackUrl);
    const { payload, codeChallenge, signedCookie } =
      createOAuthState(callbackUrl);

    const authorizeUrl = await buildKaelAuthorizationUrl({
      state: payload.state,
      nonce: payload.nonce,
      codeChallenge,
    });

    response.cookie(
      OAUTH_STATE_COOKIE_NAME,
      signedCookie,
      getOAuthStateCookieOptions(OAUTH_STATE_MAX_AGE_MS),
    );
    response.redirect(302, authorizeUrl);
  });

  app.get(apiPaths.authCallback, async (request, response) => {
    response.clearCookie(OAUTH_STATE_COOKIE_NAME, getOAuthStateCookieOptions());

    const oauthError =
      typeof request.query.error === "string" ? request.query.error : null;
    if (oauthError) {
      const desc =
        typeof request.query.error_description === "string"
          ? request.query.error_description
          : oauthError;
      response.redirect(302, redirectToLoginError(desc));
      return;
    }

    const code =
      typeof request.query.code === "string" ? request.query.code : "";
    const state =
      typeof request.query.state === "string" ? request.query.state : "";
    const stateCookie = readCookieHeader(
      request.headers,
      OAUTH_STATE_COOKIE_NAME,
    );

    if (!code || !state || !stateCookie) {
      response.redirect(
        302,
        redirectToLoginError(
          "Authentication session expired. Please try again.",
        ),
      );
      return;
    }

    const parsedState = verifyStatePayload(stateCookie);
    if (!parsedState || parsedState.state !== state) {
      response.redirect(
        302,
        redirectToLoginError("Invalid authentication state. Please try again."),
      );
      return;
    }

    try {
      const profile = await exchangeKaelCodeForProfile({
        code,
        codeVerifier: parsedState.codeVerifier,
        nonce: parsedState.nonce,
      });

      const localUser = await upsertKaelUser(profile);
      const created = await createSession(localUser.id, {
        ipAddress: request.ip ?? null,
        userAgent: request.get("user-agent") ?? null,
      });

      response.cookie(
        SESSION_COOKIE_NAME,
        created.rawToken,
        getSessionCookieOptions(created.ttlMs),
      );
      response.redirect(
        302,
        `${env.WEB_URL}${sanitizeCallbackUrl(parsedState.callbackUrl)}`,
      );
    } catch (error) {
      const message =
        error instanceof HttpError
          ? error.message
          : "Authentication failed. Please try again.";
      response.redirect(302, redirectToLoginError(message));
    }
  });

  app.get(apiPaths.authGetSession, async (request, response) => {
    const active = await getSessionFromHeaders(request.headers);
    if (!active) {
      response.json(null);
      return;
    }
    response.json({
      user: active.user,
      session: {
        id: active.session.id,
        userId: active.session.userId,
        expiresAt: active.session.expiresAt.toISOString(),
      },
    });
  });

  app.post(apiPaths.authSignOut, async (request, response) => {
    const rawToken = readCookieHeader(request.headers, SESSION_COOKIE_NAME);
    const active = await getSessionFromHeaders(request.headers);

    if (rawToken) {
      await deleteSessionByRawToken(rawToken);
    }

    response.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions());

    let logoutUrl: string | null = null;
    if (active) {
      const kaelAccount = await findUserKaelAccount(active.user.id);
      if (kaelAccount?.accessToken) {
        await revokeKaelToken(kaelAccount.accessToken);
        logoutUrl = await buildKaelLogoutUrl(kaelAccount.idToken);
      }
    }

    response.json({ ok: true, logoutUrl });
  });

  app.post(
    apiPaths.authBackchannelLogout,
    express.urlencoded({ extended: false }),
    async (request, response) => {
      const logoutToken =
        typeof request.body?.logout_token === "string"
          ? request.body.logout_token
          : "";
      if (!logoutToken) {
        throw new HttpError(400, "BAD_REQUEST", "logout_token is required");
      }

      const { sub } = await verifyKaelBackchannelLogoutToken(logoutToken);
      const userId = await findUserIdByKaelSubject(sub);
      if (userId) {
        await deleteAllSessionsForUser(userId);
      }

      response.setHeader("Cache-Control", "no-store");
      response.status(200).json({ ok: true });
    },
  );
}
