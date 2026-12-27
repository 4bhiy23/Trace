import type { InviteRole } from "@trace/shared";
import { env } from "../../config/env";
import { HttpError } from "../../shared/http/errors";

export interface WorkspaceInviteEmailOptions {
  role?: InviteRole;
  inviterName?: string;
  inviterEmail?: string;
}

const ROLE_COPY: Record<
  InviteRole,
  { badge: string; fill: string; description: string }
> = {
  admin: {
    badge: "ADMIN",
    fill: "#E9FFA3",
    description: "Manage projects, canvases, and members",
  },
  member: {
    badge: "MEMBER",
    fill: "#ECE7E0",
    description: "View workspace projects and collaborate on assigned canvases",
  },
};

const FONT_SERIF = "Georgia, 'Times New Roman', Times, serif";
const FONT_SANS =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_MONO =
  "'Roboto Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function renderWorkspaceInviteEmail(
  params: {
    email: string;
    workspaceName: string;
    token: string;
    webUrl: string;
  } & WorkspaceInviteEmailOptions,
): { subject: string; html: string; text: string } {
  const { email, workspaceName, token, webUrl, inviterName, inviterEmail } =
    params;
  const role: InviteRole = params.role ?? "member";
  const roleInfo = ROLE_COPY[role];

  const baseUrl = webUrl.replace(/\/+$/, "");
  const acceptUrl = `${baseUrl}/join/workspace?token=${encodeURIComponent(token)}`;
  const logoUrl = `${baseUrl}/trace_logo.png`;

  const subjectWorkspace = sanitizeHeaderValue(workspaceName);
  const subject = `Join ${subjectWorkspace} on Trace`;

  const trimmedInviterName = inviterName?.trim();
  const trimmedInviterEmail = inviterEmail?.trim();
  const inviterPrimary = trimmedInviterName || trimmedInviterEmail || "";
  const showInviterEmailInParens = Boolean(
    trimmedInviterName &&
    trimmedInviterEmail &&
    trimmedInviterName.toLowerCase() !== trimmedInviterEmail.toLowerCase(),
  );

  const safeWorkspace = escapeHtml(workspaceName);
  const safeEmail = escapeHtml(email);
  const safeAcceptUrl = escapeHtml(acceptUrl);
  const safeLogoUrl = escapeHtml(logoUrl);
  const safeInviterPrimary = escapeHtml(inviterPrimary);
  const safeInviterEmail = trimmedInviterEmail
    ? escapeHtml(trimmedInviterEmail)
    : "";

  const preheader = inviterPrimary
    ? `${inviterPrimary} invited you to join ${subjectWorkspace} as ${roleInfo.badge} on Trace.`
    : `You're invited to join ${subjectWorkspace} as ${roleInfo.badge} on Trace.`;

  const introHtml = inviterPrimary
    ? `<strong style="color:#111111;">${safeInviterPrimary}</strong> invited you to collaborate in <strong style="color:#111111;">${safeWorkspace}</strong> on Trace &mdash; one workspace for Markdown docs, UML, Flow, Architecture, and DBML diagrams.`
    : `You've been invited to collaborate in <strong style="color:#111111;">${safeWorkspace}</strong> on Trace &mdash; one workspace for Markdown docs, UML, Flow, Architecture, and DBML diagrams.`;

  const invitedByRowHtml = inviterPrimary
    ? `<tr>
        <td style="padding:12px 16px;border-bottom:1px dashed #E4DCCF;vertical-align:top;width:128px;">
          <span style="font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:0.08em;color:#78736A;text-transform:uppercase;">Invited by</span>
        </td>
        <td style="padding:12px 16px;border-bottom:1px dashed #E4DCCF;vertical-align:top;font-family:${FONT_SANS};font-size:14px;color:#111111;line-height:1.4;">
          <strong>${safeInviterPrimary}</strong>${showInviterEmailInParens ? ` <span style="color:#524F46;font-size:13px;">(${safeInviterEmail})</span>` : ""}
        </td>
      </tr>`
    : "";

  const bindingHolesHtml = Array.from({ length: 8 })
    .map(
      () =>
        `<td align="center" style="padding:0 6px;">
          <div style="width:9px;height:9px;border-radius:999px;background-color:#FAF7F2;border:1.5px solid #111111;font-size:0;line-height:0;">&nbsp;</div>
        </td>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FAF7F2;color:#111111;-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FAF7F2;margin:0;padding:0;width:100%;">
      <tr>
        <td align="center" style="padding:36px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;margin:0 auto;">
            <tr>
              <td style="padding:0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#FAF5EC;border:2px solid #111111;border-radius:2px;">
                  <!-- Punched binding header strip -->
                  <tr>
                    <td style="background-color:#F4EEE2;border-bottom:3px double #E4DCCF;padding:10px 24px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
                        <tr>
                          ${bindingHolesHtml}
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Main notepad sheet body -->
                  <tr>
                    <td style="padding:28px 28px 30px 28px;">
                      <!-- Brand header -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-bottom:1px dashed #BFB8AC;padding-bottom:18px;">
                        <tr>
                          <td align="left" valign="middle" style="padding-bottom:18px;">
                            <img src="${safeLogoUrl}" alt="Trace" height="26" style="display:block;height:26px;width:auto;border:0;font-family:${FONT_SERIF};font-size:20px;font-weight:700;color:#111111;" />
                          </td>
                          <td align="right" valign="middle" style="padding-bottom:18px;">
                            <span style="display:inline-block;background-color:#ECE7E0;border:1.5px solid #111111;padding:3px 9px;font-family:${FONT_MONO};font-size:10px;font-weight:700;letter-spacing:0.1em;color:#524F46;text-transform:uppercase;white-space:nowrap;">Workspace Invitation</span>
                          </td>
                        </tr>
                      </table>

                      <!-- Editorial heading -->
                      <h1 style="margin:24px 0 12px 0;font-family:${FONT_SERIF};font-size:26px;line-height:1.25;font-weight:700;color:#111111;letter-spacing:-0.01em;">
                        You&#39;re invited to ${safeWorkspace}
                      </h1>

                      <p style="margin:0 0 22px 0;font-family:${FONT_SANS};font-size:15px;line-height:1.6;color:#36342E;">
                        ${introHtml}
                      </p>

                      <!-- Ruled notebook details slip -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#FFFFFF;border:1.5px solid #111111;border-left:3px double #D14B3A;border-radius:2px;margin:0 0 26px 0;">
                        <tr>
                          <td style="padding:12px 16px;border-bottom:1px dashed #E4DCCF;vertical-align:top;width:128px;">
                            <span style="font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:0.08em;color:#78736A;text-transform:uppercase;">Workspace</span>
                          </td>
                          <td style="padding:12px 16px;border-bottom:1px dashed #E4DCCF;vertical-align:top;font-family:${FONT_SERIF};font-size:16px;font-weight:700;color:#111111;line-height:1.35;">
                            ${safeWorkspace}
                          </td>
                        </tr>
                        ${invitedByRowHtml}
                        <tr>
                          <td style="padding:12px 16px;border-bottom:1px dashed #E4DCCF;vertical-align:top;width:128px;">
                            <span style="font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:0.08em;color:#78736A;text-transform:uppercase;">Role</span>
                          </td>
                          <td style="padding:12px 16px;border-bottom:1px dashed #E4DCCF;vertical-align:top;">
                            <span style="display:inline-block;background-color:${roleInfo.fill};border:1.5px solid #111111;padding:2px 8px;font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:0.06em;color:#111111;text-transform:uppercase;">${roleInfo.badge}</span>
                            <div style="margin-top:6px;font-family:${FONT_SANS};font-size:13px;line-height:1.45;color:#524F46;">
                              ${escapeHtml(roleInfo.description)}
                            </div>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:12px 16px;vertical-align:top;width:128px;">
                            <span style="font-family:${FONT_MONO};font-size:11px;font-weight:700;letter-spacing:0.08em;color:#78736A;text-transform:uppercase;">Invited email</span>
                          </td>
                          <td style="padding:12px 16px;vertical-align:top;font-family:${FONT_MONO};font-size:13px;color:#111111;word-break:break-word;">
                            ${safeEmail}
                          </td>
                        </tr>
                      </table>

                      <!-- Bulletproof primary CTA button -->
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px 0;">
                        <tr>
                          <td align="center" bgcolor="#E9FFA3" style="background-color:#E9FFA3;border:2px solid #111111;border-radius:2px;box-shadow:3px 3px 0 #111111;">
                            <a href="${safeAcceptUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 24px;font-family:${FONT_MONO};font-size:13px;font-weight:700;letter-spacing:0.08em;color:#111111;text-decoration:none;text-transform:uppercase;">Accept Invitation &rarr;</a>
                          </td>
                        </tr>
                      </table>

                      <p style="margin:0 0 20px 0;font-family:${FONT_SANS};font-size:13px;line-height:1.55;color:#524F46;">
                        Sign in or create a Trace account using <strong style="color:#111111;">${safeEmail}</strong> to accept this invitation.
                      </p>

                      <!-- Fallback link -->
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-top:1px dashed #BFB8AC;">
                        <tr>
                          <td style="padding-top:16px;font-family:${FONT_SANS};font-size:12px;line-height:1.5;color:#78736A;">
                            Or copy and paste this link into your browser:
                          </td>
                        </tr>
                        <tr>
                          <td style="padding-top:6px;">
                            <a href="${safeAcceptUrl}" target="_blank" rel="noopener noreferrer" style="font-family:${FONT_MONO};font-size:12px;line-height:1.5;color:#524F46;text-decoration:underline;word-break:break-all;">${safeAcceptUrl}</a>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>

                <!-- Stacked cardstock under-sheet strip -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
                  <tr>
                    <td style="padding:0 8px;">
                      <div style="height:6px;background-color:#E6D6A2;border-left:2px solid #111111;border-right:2px solid #111111;border-bottom:2px solid #111111;font-size:0;line-height:0;">&nbsp;</div>
                    </td>
                  </tr>
                </table>

                <!-- Footer -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
                  <tr>
                    <td align="center" style="padding:20px 12px 0 12px;font-family:${FONT_SANS};font-size:12px;line-height:1.6;color:#78736A;">
                      <div style="font-family:${FONT_MONO};font-size:11px;color:#524F46;margin-bottom:4px;">
                        Trace &middot; Docs and software diagrams in one collaborative workspace.
                      </div>
                      <div>If you weren&#39;t expecting this invitation, you can safely ignore this email.</div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const invitedByLine = inviterPrimary
    ? `${inviterPrimary}${showInviterEmailInParens ? ` (${trimmedInviterEmail})` : ""} invited you to collaborate in "${workspaceName}" on Trace.`
    : `You've been invited to collaborate in "${workspaceName}" on Trace.`;

  const textLines = [
    `You're invited to ${workspaceName} on Trace`,
    "",
    invitedByLine,
    "Trace brings Markdown docs, UML, Flow, Architecture, and DBML diagrams into one collaborative workspace.",
    "",
    `Workspace: ${workspaceName}`,
    ...(inviterPrimary
      ? [
          `Invited by: ${inviterPrimary}${showInviterEmailInParens ? ` (${trimmedInviterEmail})` : ""}`,
        ]
      : []),
    `Role: ${roleInfo.badge} — ${roleInfo.description}`,
    `Invited email: ${email}`,
    "",
    `Accept your invitation: ${acceptUrl}`,
    "",
    `Sign in or create a Trace account using ${email} to accept this invitation.`,
    "",
    "---",
    "Trace · Docs and software diagrams in one collaborative workspace.",
    "If you weren't expecting this invitation, you can safely ignore this email.",
  ];

  return {
    subject,
    html,
    text: textLines.join("\n"),
  };
}

export function assertEmailConfigured() {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    throw new HttpError(
      503,
      "EMAIL_DELIVERY_FAILED",
      "Workspace invitation email is not configured",
    );
  }
}

/**
 * Sends an invitation email through Resend with the token encoded in the acceptance URL.
 * Throws 503 when email delivery is unconfigured and 502 when Resend rejects the request.
 */
export async function sendWorkspaceInvite(
  email: string,
  workspaceName: string,
  token: string,
  options?: WorkspaceInviteEmailOptions,
) {
  assertEmailConfigured();

  const { subject, html, text } = renderWorkspaceInviteEmail({
    email,
    workspaceName,
    token,
    webUrl: env.WEB_URL,
    ...options,
  });

  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [email],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new HttpError(
      502,
      "EMAIL_DELIVERY_FAILED",
      "Invitation created, but the email could not be sent",
    );
  }

  if (!response.ok) {
    throw new HttpError(
      502,
      "EMAIL_DELIVERY_FAILED",
      "Invitation created, but the email could not be sent",
    );
  }
}
