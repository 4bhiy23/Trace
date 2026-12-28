import assert from "node:assert/strict";
import {
  createHash,
  generateKeyPairSync,
  sign,
  type KeyObject,
} from "node:crypto";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgres://trace:trace@localhost:55432/trace";
process.env.AUTH_SESSION_SECRET ??=
  "test-secret-that-is-at-least-32-characters";
process.env.API_URL ??= "http://localhost:4000";
process.env.WEB_URL ??= "http://localhost:3000";

function signRs256(
  privateKey: KeyObject,
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
) {
  const headerB64 = Buffer.from(JSON.stringify(header)).toString("base64url");
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = sign(
    "RSA-SHA256",
    Buffer.from(`${headerB64}.${payloadB64}`),
    privateKey,
  ).toString("base64url");
  return `${headerB64}.${payloadB64}.${signature}`;
}

test("PKCE pair generates valid S256 challenge", async () => {
  const { generatePkcePair } = await import("./oidc");
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const expected = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  assert.equal(codeChallenge, expected);
});

test("OAuth state cookie signing detects tampering and expiration", async () => {
  const { signStatePayload, verifyStatePayload } = await import("./oidc");
  const secret = "unit-test-secret-that-is-longer-than-32-bytes";
  const now = Date.now();
  const signed = signStatePayload(
    {
      state: "state-123",
      nonce: "nonce-456",
      codeVerifier: "verifier-789",
      callbackUrl: "/workspace",
      exp: now + 60_000,
    },
    secret,
  );

  const verified = verifyStatePayload(signed, secret, now);
  assert.equal(verified?.state, "state-123");

  assert.equal(verifyStatePayload(`${signed}tampered`, secret, now), null);
  assert.equal(verifyStatePayload(signed, secret, now + 120_000), null);
});

test("sanitizeCallbackUrl blocks open redirects and allows internal routes", async () => {
  const { sanitizeCallbackUrl } = await import("./oidc");
  assert.equal(sanitizeCallbackUrl("/workspace"), "/workspace");
  assert.equal(
    sanitizeCallbackUrl("/canvas/11111111-1111-4111-8111-111111111111"),
    "/canvas/11111111-1111-4111-8111-111111111111",
  );
  assert.equal(
    sanitizeCallbackUrl("/join/workspace?token=abc-123"),
    "/join/workspace?token=abc-123",
  );
  assert.equal(sanitizeCallbackUrl("https://evil.example/phish"), "/workspace");
  assert.equal(sanitizeCallbackUrl("//evil.example/phish"), "/workspace");
});

test("verifyRs256Jwt verifies Kael ID tokens and backchannel logout tokens", async () => {
  const { verifyRs256Jwt } = await import("./oidc");
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const jwk = {
    ...(publicKey.export({ format: "jwk" }) as {
      kty: string;
      n: string;
      e: string;
    }),
    kid: "key-1",
    alg: "RS256",
    use: "sig",
  };
  const jwks = { keys: [jwk] };
  const now = Math.floor(Date.now() / 1000);

  const idToken = signRs256(
    privateKey,
    { alg: "RS256", typ: "JWT", kid: "key-1" },
    {
      iss: "https://auth.devclub.in",
      sub: "user-uuid-1",
      aud: "trace-client",
      exp: now + 3600,
      iat: now,
      nonce: "nonce-xyz",
      email: "ada@example.com",
      email_verified: true,
    },
  );

  const claims = verifyRs256Jwt(idToken, jwks, {
    issuer: "https://auth.devclub.in",
    audience: "trace-client",
    nonce: "nonce-xyz",
    nowSeconds: now,
  });
  assert.equal(claims.sub, "user-uuid-1");
  assert.equal(claims.email, "ada@example.com");

  assert.throws(() =>
    verifyRs256Jwt(idToken, jwks, {
      issuer: "https://auth.devclub.in",
      audience: "trace-client",
      nonce: "wrong-nonce",
      nowSeconds: now,
    }),
  );

  const logoutToken = signRs256(
    privateKey,
    { alg: "RS256", typ: "logout+jwt", kid: "key-1" },
    {
      iss: "https://auth.devclub.in",
      sub: "user-uuid-1",
      aud: "trace-client",
      iat: now,
      jti: "jti-1",
      events: {
        "http://schemas.openid.net/event/backchannel-logout": {},
      },
    },
  );

  const logoutClaims = verifyRs256Jwt(logoutToken, jwks, {
    issuer: "https://auth.devclub.in",
    audience: "trace-client",
    requireBackchannelLogoutEvent: true,
    nowSeconds: now,
  });
  assert.equal(logoutClaims.sub, "user-uuid-1");

  const invalidLogoutWithNonce = signRs256(
    privateKey,
    { alg: "RS256", typ: "logout+jwt", kid: "key-1" },
    {
      iss: "https://auth.devclub.in",
      sub: "user-uuid-1",
      aud: "trace-client",
      iat: now,
      nonce: "must-not-exist",
      events: {
        "http://schemas.openid.net/event/backchannel-logout": {},
      },
    },
  );
  assert.throws(() =>
    verifyRs256Jwt(invalidLogoutWithNonce, jwks, {
      issuer: "https://auth.devclub.in",
      audience: "trace-client",
      requireBackchannelLogoutEvent: true,
      nowSeconds: now,
    }),
  );
});

test("readCookieHeader parses cookies from both Node and Web Headers", async () => {
  const { readCookieHeader } = await import("./session");
  assert.equal(
    readCookieHeader(
      { cookie: "a=1; trace_session=tok%2F123; b=2" },
      "trace_session",
    ),
    "tok/123",
  );
  assert.equal(
    readCookieHeader(
      new Headers({ cookie: "trace_session=abc" }),
      "trace_session",
    ),
    "abc",
  );
});
