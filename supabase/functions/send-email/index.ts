// Section 7.3 #8, D6. Supabase Auth "Send Email" hook: GoTrue POSTs here
// instead of sending its own built-in (test-only) email for every auth
// email event. Verifies the hook's signature (Standard Webhooks format —
// `webhook-id` / `webhook-timestamp` / `webhook-signature` headers, HMAC-
// SHA256 over "<id>.<timestamp>.<body>", secret base64-encoded after a
// "v1,whsec_" prefix) and renders the right template for the right
// audience: the app's 6-digit code vs. the portal's reset link, and a
// distinct invite email is sent separately by admin-invite, not this hook.
//
// NOT VERIFIED in this sandbox: there is no live Supabase project wired to
// call this hook, and no real Resend key. Signature verification logic is
// unit-tested against a hand-built payload/signature pair in
// supabase/functions/send-email/index.test.ts.
import { adminRecoveryEmailHtml, appRecoveryEmailHtml, appSignupEmailHtml, sendEmail } from "../_shared/email.ts";
import { errorResponse, HttpError, jsonResponse } from "../_shared/errors.ts";

interface HookPayload {
  user: { email: string; app_metadata?: { account_type?: string } };
  email_data: {
    token: string;
    token_hash: string;
    redirect_to: string;
    email_action_type: string;
    site_url: string;
  };
}

function base64UrlToUint8Array(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** How far a hook's webhook-timestamp may be from now, either way. */
const HOOK_TOLERANCE_SECONDS = 5 * 60;

export async function verifyHookSignature(
  body: string,
  headers: { id: string | null; timestamp: string | null; signature: string | null },
  secret: string,
): Promise<boolean> {
  if (!headers.id || !headers.timestamp || !headers.signature) return false;
  // Replay protection (Standard Webhooks; security audit 2026-11-26): a
  // captured request stops working after 5 minutes.
  const sentAt = Number(headers.timestamp);
  if (!Number.isFinite(sentAt) || Math.abs(Date.now() / 1000 - sentAt) > HOOK_TOLERANCE_SECONDS) return false;

  const secretKey = secret.startsWith("v1,whsec_")
    ? secret.slice("v1,whsec_".length)
    : secret.replace(/^whsec_/, "");
  const keyBytes = base64UrlToUint8Array(secretKey);

  const signedContent = `${headers.id}.${headers.timestamp}.${body}`;
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signedContent).buffer as ArrayBuffer);
  const expected = new Uint8Array(mac);

  return headers.signature
    .split(" ")
    .map((s) => s.split(",")[1])
    .filter(Boolean)
    .some((sig) => timingSafeEqual(base64UrlToUint8Array(sig), expected));
}

export function renderRecoveryEmail(payload: HookPayload): { to: string; subject: string; html: string } {
  const isAdmin = payload.user.app_metadata?.account_type === "admin";
  if (isAdmin) {
    const resetUrl = `${payload.email_data.redirect_to}?token_hash=${payload.email_data.token_hash}&type=recovery`;
    return {
      to: payload.user.email,
      subject: "Reset your Cue admin portal password",
      html: adminRecoveryEmailHtml({ resetUrl }),
    };
  }
  return {
    to: payload.user.email,
    subject: "Your Cue password reset code",
    html: appRecoveryEmailHtml({ code: payload.email_data.token }),
  };
}

/** Final submission: the sign-up code that proves a new account's email address is real (Supabase "Confirm email"). */
export function renderSignupEmail(payload: HookPayload): { to: string; subject: string; html: string } {
  return {
    to: payload.user.email,
    subject: "Your Cue sign-up code",
    html: appSignupEmailHtml({ code: payload.email_data.token }),
  };
}

export async function handler(req: Request): Promise<Response> {
  try {
    if (req.method !== "POST") {
      throw new HttpError(405, "method_not_allowed", "Use POST.");
    }

    const secret = Deno.env.get("SEND_EMAIL_HOOK_SECRET");
    if (!secret) {
      throw new HttpError(500, "misconfigured", "SEND_EMAIL_HOOK_SECRET is not set.");
    }

    const rawBody = await req.text();
    const verified = await verifyHookSignature(
      rawBody,
      {
        id: req.headers.get("webhook-id"),
        timestamp: req.headers.get("webhook-timestamp"),
        signature: req.headers.get("webhook-signature"),
      },
      secret,
    );
    if (!verified) {
      throw new HttpError(401, "invalid_signature", "Could not verify the hook signature.");
    }

    const payload = JSON.parse(rawBody) as HookPayload;

    const action = payload.email_data.email_action_type;
    if (action === "signup") {
      await sendEmail(renderSignupEmail(payload));
      return jsonResponse({}, 200);
    }
    if (action !== "recovery") {
      // Email-change confirmation uses Supabase's default template for now.
      return jsonResponse({}, 200);
    }

    const email = renderRecoveryEmail(payload);
    await sendEmail(email);

    return jsonResponse({}, 200);
  } catch (err) {
    return errorResponse(err);
  }
}

if (import.meta.main) Deno.serve(handler);
