import {
  createHash,
  createHmac,
  createPublicKey,
  randomBytes,
  timingSafeEqual,
  verify as cryptoVerify,
  type JsonWebKey,
} from "node:crypto";
import { apiRoutes, type AuthProvidersResponse } from "@trace/shared";
import { env } from "../../config/env";
import { HttpError } from "../../shared/http/errors";

export interface OAuthStatePayload {
  state: string;
  nonce: string;
  codeVerifier: string;
  callbackUrl: string;
  exp: number;
}

export interface KaelProfile {
  provider: "kael";
  accountId: string;
  email: string;
  emailVerified: boolean;
  name: string;
  image: string | null;
  accessToken: string;
  refreshToken: string | null;
  idToken: string;
  accessTokenExpiresAt: Date | null;
  scope: string | null;
}

export interface OidcDiscoveryDocument {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  end_session_endpoint?: string;
  jwks_uri: string;
}

export interface JwkKey extends JsonWebKey {
  kid?: string;
  kty: string;
  alg?: string;
  use?: string;
}

export interface JwksDocument {
  keys: JwkKey[];
}

export interface JwtClaims {
  iss?: string;
  sub?: string;
  aud?: string | string[];
  exp?: number;
  nbf?: number;
  iat?: number;
  nonce?: string;
  sid?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  events?: Record<string, unknown>;
  [key: string]: unknown;
}

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const DISCOVERY_CACHE_TTL_MS = 10 * 60 * 1000;
const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;
const BACKCHANNEL_LOGOUT_EVENT =
  "http://schemas.openid.net/event/backchannel-logout";

let discoveryCache: { value: OidcDiscoveryDocument; expiresAt: number } | null =
  null;
let jwksCache: { value: JwksDocument; expiresAt: number } | null = null;

export function isKaelConfigured(): boolean {
  return Boolean(
    env.KAEL_ISSUER_URL && env.KAEL_CLIENT_ID && env.KAEL_CLIENT_SECRET,
  );
}

export function getConfiguredProviders(): AuthProvidersResponse {
  return { kael: isKaelConfigured() };
}

export function sanitizeCallbackUrl(raw: unknown): string {
  if (typeof raw !== "string") return "/workspace";
  const value = raw.trim();
  if (
    /^\/canvas\/[0-9a-f-]{36}$/i.test(value) ||
    /^\/workspace(?:\/[\w-]+)*$/i.test(value) ||
    /^\/dashboard(?:\/[\w-]+)*$/i.test(value) ||
    /^\/join(?:\/[\w-]+)*(?:\?[\w=&%-]+)?$/i.test(value)
  ) {
    return value;
  }
  return "/workspace";
}

export function generateRandomToken(byteLength = 32): string {
  return randomBytes(byteLength).toString("base64url");
}

export function generatePkcePair() {
  const codeVerifier = generateRandomToken(32);
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function signStatePayload(
  payload: OAuthStatePayload,
  secret = env.AUTH_SESSION_SECRET,
): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyStatePayload(
  raw: string,
  secret = env.AUTH_SESSION_SECRET,
  nowMs = Date.now(),
): OAuthStatePayload | null {
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = createHmac("sha256", secret)
    .update(body)
    .digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as OAuthStatePayload;
    if (
      !parsed ||
      typeof parsed.exp !== "number" ||
      parsed.exp < nowMs ||
      typeof parsed.state !== "string" ||
      typeof parsed.codeVerifier !== "string" ||
      typeof parsed.callbackUrl !== "string"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createOAuthState(callbackUrl: string): {
  payload: OAuthStatePayload;
  codeChallenge: string;
  signedCookie: string;
} {
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const payload: OAuthStatePayload = {
    state: generateRandomToken(24),
    nonce: generateRandomToken(24),
    codeVerifier,
    callbackUrl: sanitizeCallbackUrl(callbackUrl),
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  };
  return {
    payload,
    codeChallenge,
    signedCookie: signStatePayload(payload),
  };
}

function decodeBase64UrlJson<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;
}

export function verifyRs256Jwt(
  token: string,
  jwks: JwksDocument,
  options: {
    issuer: string;
    audience: string;
    nonce?: string;
    requireBackchannelLogoutEvent?: boolean;
    nowSeconds?: number;
  },
): JwtClaims {
  const segments = token.split(".");
  if (segments.length !== 3) {
    throw new HttpError(401, "UNAUTHORIZED", "Malformed JWT token");
  }
  const [headerSeg, payloadSeg, sigSeg] = segments as [string, string, string];

  let header: { alg?: string; kid?: string; typ?: string };
  let claims: JwtClaims;
  try {
    header = decodeBase64UrlJson(headerSeg);
    claims = decodeBase64UrlJson(payloadSeg);
  } catch {
    throw new HttpError(401, "UNAUTHORIZED", "Invalid JWT encoding");
  }

  if (header.alg !== "RS256") {
    throw new HttpError(401, "UNAUTHORIZED", "Unsupported JWT algorithm");
  }

  const candidateKeys = jwks.keys.filter(
    (key) => key.kty === "RSA" && (!header.kid || key.kid === header.kid),
  );
  if (candidateKeys.length === 0) {
    throw new HttpError(401, "UNAUTHORIZED", "Signing key not found in JWKS");
  }

  const signingInput = Buffer.from(`${headerSeg}.${payloadSeg}`, "utf8");
  const signature = Buffer.from(sigSeg, "base64url");

  const signatureValid = candidateKeys.some((jwk) => {
    try {
      const publicKey = createPublicKey({ key: jwk, format: "jwk" });
      return cryptoVerify("RSA-SHA256", signingInput, publicKey, signature);
    } catch {
      return false;
    }
  });

  if (!signatureValid) {
    throw new HttpError(401, "UNAUTHORIZED", "Invalid JWT signature");
  }

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const clockSkew = 60;

  if (claims.iss !== options.issuer) {
    throw new HttpError(401, "UNAUTHORIZED", "JWT issuer mismatch");
  }

  const audList = Array.isArray(claims.aud)
    ? claims.aud
    : typeof claims.aud === "string"
      ? [claims.aud]
      : [];
  if (!audList.includes(options.audience)) {
    throw new HttpError(401, "UNAUTHORIZED", "JWT audience mismatch");
  }

  if (typeof claims.exp === "number" && claims.exp + clockSkew < now) {
    throw new HttpError(401, "UNAUTHORIZED", "JWT has expired");
  }

  if (typeof claims.nbf === "number" && claims.nbf - clockSkew > now) {
    throw new HttpError(401, "UNAUTHORIZED", "JWT is not active yet");
  }

  if (!claims.sub || typeof claims.sub !== "string") {
    throw new HttpError(401, "UNAUTHORIZED", "JWT is missing subject claim");
  }

  if (options.nonce !== undefined && claims.nonce !== options.nonce) {
    throw new HttpError(401, "UNAUTHORIZED", "OIDC nonce mismatch");
  }

  if (options.requireBackchannelLogoutEvent) {
    if (claims.nonce !== undefined) {
      throw new HttpError(
        400,
        "BAD_REQUEST",
        "Back-channel logout token must not contain a nonce",
      );
    }
    if (
      !claims.events ||
      typeof claims.events !== "object" ||
      !(BACKCHANNEL_LOGOUT_EVENT in claims.events)
    ) {
      throw new HttpError(
        400,
        "BAD_REQUEST",
        "Missing back-channel logout event claim",
      );
    }
  }

  return claims;
}

export async function getKaelDiscovery(): Promise<OidcDiscoveryDocument> {
  if (!env.KAEL_ISSUER_URL) {
    throw new HttpError(
      503,
      "BAD_REQUEST",
      "Kael OIDC is not configured on this server",
    );
  }
  const now = Date.now();
  if (discoveryCache && discoveryCache.expiresAt > now) {
    return discoveryCache.value;
  }

  const discoveryUrl = `${env.KAEL_ISSUER_URL}/.well-known/openid-configuration`;
  const response = await fetch(discoveryUrl, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new HttpError(
      502,
      "INTERNAL_ERROR",
      `Failed to fetch Kael OIDC discovery (${response.status})`,
    );
  }

  const doc = (await response.json()) as OidcDiscoveryDocument;
  discoveryCache = {
    value: doc,
    expiresAt: now + DISCOVERY_CACHE_TTL_MS,
  };
  return doc;
}

export async function getKaelJwks(forceRefresh = false): Promise<JwksDocument> {
  const now = Date.now();
  if (!forceRefresh && jwksCache && jwksCache.expiresAt > now) {
    return jwksCache.value;
  }

  const discovery = await getKaelDiscovery();
  const response = await fetch(discovery.jwks_uri, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new HttpError(
      502,
      "INTERNAL_ERROR",
      `Failed to fetch Kael JWKS (${response.status})`,
    );
  }

  const doc = (await response.json()) as JwksDocument;
  jwksCache = {
    value: doc,
    expiresAt: now + JWKS_CACHE_TTL_MS,
  };
  return doc;
}

async function verifyKaelJwtWithRotationRetry(
  token: string,
  options: {
    nonce?: string;
    requireBackchannelLogoutEvent?: boolean;
  },
): Promise<JwtClaims> {
  if (!env.KAEL_CLIENT_ID) {
    throw new HttpError(503, "BAD_REQUEST", "Kael OIDC is not configured");
  }
  const discovery = await getKaelDiscovery();
  const jwks = await getKaelJwks(false);
  try {
    return verifyRs256Jwt(token, jwks, {
      issuer: discovery.issuer,
      audience: env.KAEL_CLIENT_ID,
      ...options,
    });
  } catch (error) {
    if (
      error instanceof HttpError &&
      error.message === "Signing key not found in JWKS"
    ) {
      const refreshedJwks = await getKaelJwks(true);
      return verifyRs256Jwt(token, refreshedJwks, {
        issuer: discovery.issuer,
        audience: env.KAEL_CLIENT_ID,
        ...options,
      });
    }
    throw error;
  }
}

export function getKaelRedirectUri(): string {
  return `${env.API_URL}${apiRoutes.authCallback}`;
}

export async function buildKaelAuthorizationUrl(params: {
  state: string;
  nonce: string;
  codeChallenge: string;
}): Promise<string> {
  if (!env.KAEL_CLIENT_ID || !env.KAEL_CLIENT_SECRET) {
    throw new HttpError(
      503,
      "BAD_REQUEST",
      "Kael OIDC is not configured on this server",
    );
  }
  const discovery = await getKaelDiscovery();
  const url = new URL(discovery.authorization_endpoint);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", env.KAEL_CLIENT_ID);
  url.searchParams.set("redirect_uri", getKaelRedirectUri());
  url.searchParams.set("scope", "openid profile email");
  url.searchParams.set("state", params.state);
  url.searchParams.set("nonce", params.nonce);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export async function exchangeKaelCodeForProfile(params: {
  code: string;
  codeVerifier: string;
  nonce: string;
}): Promise<KaelProfile> {
  if (!env.KAEL_CLIENT_ID || !env.KAEL_CLIENT_SECRET) {
    throw new HttpError(503, "BAD_REQUEST", "Kael OIDC is not configured");
  }
  const discovery = await getKaelDiscovery();
  const basicAuth = Buffer.from(
    `${env.KAEL_CLIENT_ID}:${env.KAEL_CLIENT_SECRET}`,
  ).toString("base64");

  const tokenRes = await fetch(discovery.token_endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basicAuth}`,
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: params.code,
      redirect_uri: getKaelRedirectUri(),
      code_verifier: params.codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    throw new HttpError(
      401,
      "UNAUTHORIZED",
      "Failed to exchange Kael authorization code",
    );
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    id_token?: string;
    expires_in?: number;
    scope?: string;
  };

  if (!tokenData.access_token || !tokenData.id_token) {
    throw new HttpError(
      401,
      "UNAUTHORIZED",
      "Kael token response missing required tokens",
    );
  }

  const idClaims = await verifyKaelJwtWithRotationRetry(tokenData.id_token, {
    nonce: params.nonce,
  });

  let userInfo: {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  } = {};

  const userInfoRes = await fetch(discovery.userinfo_endpoint, {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/json",
    },
  });
  if (userInfoRes.ok) {
    userInfo = (await userInfoRes.json()) as typeof userInfo;
  }

  const sub = userInfo.sub ?? idClaims.sub!;
  const email = (userInfo.email ?? idClaims.email ?? "").trim().toLowerCase();
  if (!email) {
    throw new HttpError(
      400,
      "BAD_REQUEST",
      "Kael account did not provide an email address",
    );
  }
  const emailVerified = Boolean(
    userInfo.email_verified ?? idClaims.email_verified ?? false,
  );
  const name = (
    userInfo.name ??
    idClaims.name ??
    email.split("@")[0] ??
    "User"
  ).trim();
  const image = userInfo.picture ?? idClaims.picture ?? null;

  return {
    provider: "kael",
    accountId: sub,
    email,
    emailVerified,
    name,
    image,
    accessToken: tokenData.access_token,
    refreshToken: tokenData.refresh_token ?? null,
    idToken: tokenData.id_token,
    accessTokenExpiresAt: tokenData.expires_in
      ? new Date(Date.now() + tokenData.expires_in * 1000)
      : null,
    scope: tokenData.scope ?? "openid profile email",
  };
}

export async function revokeKaelToken(accessToken: string): Promise<void> {
  if (!env.KAEL_ISSUER_URL) return;
  try {
    const discovery = await getKaelDiscovery();
    await fetch(`${discovery.issuer}/oidc/logout`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
  } catch {
    // Best-effort revocation; local session is already cleared.
  }
}

export async function buildKaelLogoutUrl(
  idTokenHint?: string | null,
): Promise<string | null> {
  if (!env.KAEL_ISSUER_URL || !env.KAEL_CLIENT_ID) return null;
  try {
    const discovery = await getKaelDiscovery();
    const endpoint =
      discovery.end_session_endpoint ?? `${discovery.issuer}/oidc/logout`;
    const url = new URL(endpoint);
    url.searchParams.set("client_id", env.KAEL_CLIENT_ID);
    url.searchParams.set("post_logout_redirect_uri", `${env.WEB_URL}/login`);
    if (idTokenHint) {
      url.searchParams.set("id_token_hint", idTokenHint);
    }
    return url.toString();
  } catch {
    return null;
  }
}

export async function verifyKaelBackchannelLogoutToken(
  logoutToken: string,
): Promise<{ sub: string; sid?: string }> {
  const claims = await verifyKaelJwtWithRotationRetry(logoutToken, {
    requireBackchannelLogoutEvent: true,
  });
  return {
    sub: claims.sub!,
    sid: typeof claims.sid === "string" ? claims.sid : undefined,
  };
}
