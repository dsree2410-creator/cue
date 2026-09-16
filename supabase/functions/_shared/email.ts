// D6: Resend is the confirmed transactional email provider. This is the
// only place any function calls Resend's API — swapping providers later
// means changing this one file.

interface SendEmailArgs {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: SendEmailArgs): Promise<void> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_ADDRESS");
  if (!apiKey || !from) {
    // Never crash a request over email delivery in local/dev environments
    // that have not configured Resend yet; the caller decides whether that
    // is acceptable (invite creation still succeeds; the admin can Resend
    // once secrets are configured).
    console.warn("RESEND_API_KEY/RESEND_FROM_ADDRESS not set — skipping email send:", subject, "->", to);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to, subject, html }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error("Resend send failed", res.status, body);
    throw new Error("Failed to send email.");
  }
}

export function inviteEmailHtml(opts: { fullName: string; acceptUrl: string; expiresAt: string }): string {
  return `
    <p>Hi ${escapeHtml(opts.fullName)},</p>
    <p>You've been invited to the Cue admin portal. This invite expires on ${escapeHtml(opts.expiresAt)}.</p>
    <p><a href="${escapeHtml(opts.acceptUrl)}">Accept your invite</a></p>
  `.trim();
}

export function adminRecoveryEmailHtml(opts: { resetUrl: string }): string {
  return `
    <p>Reset your Cue admin portal password.</p>
    <p><a href="${escapeHtml(opts.resetUrl)}">Reset password</a> (expires in 30 minutes)</p>
  `.trim();
}

export function appRecoveryEmailHtml(opts: { code: string }): string {
  return `
    <p>Your Cue password reset code is:</p>
    <p style="font-size:28px;font-weight:bold;letter-spacing:4px;">${escapeHtml(opts.code)}</p>
    <p>This code expires in 30 minutes.</p>
  `.trim();
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
