import assert from "node:assert/strict";
import test from "node:test";

process.env.RESEND_API_KEY ??= "test-key";
process.env.RESEND_FROM_EMAIL ??= "noreply@example.com";
process.env.DATABASE_URL ??= "postgres://trace:trace@localhost:55432/trace";
process.env.BETTER_AUTH_SECRET ??= "test-secret-that-is-at-least-32-characters";
process.env.BETTER_AUTH_URL ??= "http://localhost:4000";
process.env.WEB_URL ??= "http://localhost:3000";

test("workspace invitations require email configuration", async () => {
  const { env } = await import("../../config/env");
  const { assertEmailConfigured } = await import("./workspace.email");
  const apiKey = env.RESEND_API_KEY;
  const fromEmail = env.RESEND_FROM_EMAIL;

  try {
    env.RESEND_API_KEY = undefined;
    env.RESEND_FROM_EMAIL = undefined;
    assert.throws(assertEmailConfigured, { status: 503 });
  } finally {
    env.RESEND_API_KEY = apiKey;
    env.RESEND_FROM_EMAIL = fromEmail;
  }
});

test("workspace invitations time out and map delivery failures", async () => {
  const { sendWorkspaceInvite } = await import("./workspace.email");
  const originalFetch = globalThis.fetch;
  let hasTimeoutSignal = false;

  globalThis.fetch = async (_input, init) => {
    hasTimeoutSignal = init?.signal !== undefined;
    throw new Error("network error");
  };

  try {
    await assert.rejects(
      sendWorkspaceInvite("member@example.com", "Workspace", "token"),
      { status: 502, code: "EMAIL_DELIVERY_FAILED" },
    );
    assert.equal(hasTimeoutSignal, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("renderWorkspaceInviteEmail includes branded HTML, text, role stamp, and encoded link", async () => {
  const { renderWorkspaceInviteEmail } = await import("./workspace.email");

  const adminEmail = renderWorkspaceInviteEmail({
    email: "new.admin@example.com",
    workspaceName: "Core Platform",
    token: "abc+def/123=",
    webUrl: "https://trace.example.com/",
    role: "admin",
    inviterName: "Abhi",
    inviterEmail: "abhi@example.com",
  });

  assert.equal(adminEmail.subject, "Join Core Platform on Trace");
  assert.match(
    adminEmail.html,
    /https:\/\/trace\.example\.com\/trace_logo\.png/,
  );
  assert.match(
    adminEmail.html,
    /https:\/\/trace\.example\.com\/join\/workspace\?token=abc%2Bdef%2F123%3D/,
  );
  assert.match(adminEmail.html, /ADMIN/);
  assert.match(adminEmail.html, /#E9FFA3/);
  assert.match(adminEmail.html, /Abhi/);
  assert.match(adminEmail.html, /abhi@example\.com/);
  assert.match(adminEmail.html, /new\.admin@example\.com/);
  assert.match(adminEmail.text, /Role: ADMIN/);
  assert.match(
    adminEmail.text,
    /https:\/\/trace\.example\.com\/join\/workspace\?token=abc%2Bdef%2F123%3D/,
  );

  const memberEmail = renderWorkspaceInviteEmail({
    email: "viewer@example.com",
    workspaceName: "Design Docs",
    token: "tok-1",
    webUrl: "https://trace.example.com",
    role: "member",
  });

  assert.match(memberEmail.html, /MEMBER/);
  assert.match(memberEmail.html, /#ECE7E0/);
  assert.doesNotMatch(memberEmail.html, /Invited by/);
  assert.match(memberEmail.text, /Role: MEMBER/);
});

test("renderWorkspaceInviteEmail escapes HTML and strips subject newlines", async () => {
  const { renderWorkspaceInviteEmail } = await import("./workspace.email");

  const result = renderWorkspaceInviteEmail({
    email: "user+tag@example.com",
    workspaceName: 'Ops\r\n<script>alert("xss")</script>',
    token: "safe-token",
    webUrl: "https://trace.example.com",
    inviterName: `<img src=x onerror="alert(1)">`,
  });

  assert.equal(
    result.subject,
    'Join Ops <script>alert("xss")</script> on Trace',
  );
  assert.doesNotMatch(result.subject, /[\r\n]/);
  assert.doesNotMatch(result.html, /<script>/);
  assert.doesNotMatch(result.html, /<img src=x/);
  assert.match(
    result.html,
    /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt;/,
  );
  assert.match(result.html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
});

test("sendWorkspaceInvite posts subject, html, and text to Resend", async () => {
  const { sendWorkspaceInvite } = await import("./workspace.email");
  const originalFetch = globalThis.fetch;
  let capturedBody: Record<string, unknown> | undefined;

  globalThis.fetch = async (_input, init) => {
    capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(JSON.stringify({ id: "email-123" }), { status: 200 });
  };

  try {
    await sendWorkspaceInvite("member@example.com", "Trace Team", "tok-abc", {
      role: "admin",
      inviterName: "Abhi",
      inviterEmail: "abhi@example.com",
    });

    assert.equal(capturedBody?.subject, "Join Trace Team on Trace");
    assert.deepEqual(capturedBody?.to, ["member@example.com"]);
    assert.equal(typeof capturedBody?.html, "string");
    assert.equal(typeof capturedBody?.text, "string");
    assert.match(String(capturedBody?.html), /ADMIN/);
    assert.match(String(capturedBody?.html), /Abhi/);
    assert.match(String(capturedBody?.text), /token=tok-abc/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
