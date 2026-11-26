"use server";

import { redirect } from "next/navigation";
import {
  adminAcceptInviteInputSchema,
  adminForgotPasswordInputSchema,
  adminResetPasswordInputSchema,
  adminSignInInputSchema,
} from "@cue/shared";
import { ApiError, authApi } from "@/lib/api";

const DEFAULT_NEXT = "/super-admin/dashboard";

/** Only ever redirects within the portal — `next` round-trips through a
 * hidden form field that started life as a query string param a visitor's
 * own URL controls, so an unvalidated value here would be an open
 * redirect (e.g. `/super-admin/login?next=https://evil.example`). */
function safeNextPath(next: FormDataEntryValue | null): string {
  if (typeof next !== "string" || !next.startsWith("/super-admin/") || next.startsWith("//")) {
    return DEFAULT_NEXT;
  }
  return next;
}

export interface SignInState {
  error?: string;
}

export async function signInAction(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = adminSignInInputSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid email and password." };
  }

  try {
    // Real Supabase sets its own session cookies as a side effect of this
    // call (see SupabaseAdminBackend.signInWithPassword) — there is no
    // separate cookie for this Server Action to write afterward.
    await authApi.signInWithPassword(parsed.data.email, parsed.data.password, formData.get("remember") === "on");
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }

  redirect(safeNextPath(formData.get("next")));
}

export interface ForgotPasswordState {
  sent: boolean;
  error?: string;
}

export async function forgotPasswordAction(_prev: ForgotPasswordState, formData: FormData): Promise<ForgotPasswordState> {
  const parsed = adminForgotPasswordInputSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { sent: false, error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
  }
  // Always resolves regardless of whether the email exists (Section 7.1) —
  // authApi.resetPasswordForEmail's own contract, not a check made here.
  await authApi.resetPasswordForEmail(parsed.data.email);
  return { sent: true };
}

export interface VerifyRecoveryCodeState {
  error?: string;
}

/** Step 2 of "Forgot password" (2026-11-26): the 6-digit code from the
 * email. A correct code signs the request in for the reset, then the
 * existing reset-password page sets the new password. */
export async function verifyRecoveryCodeAction(_prev: VerifyRecoveryCodeState, formData: FormData): Promise<VerifyRecoveryCodeState> {
  const email = adminForgotPasswordInputSchema.safeParse({ email: formData.get("email") });
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  if (!email.success) return { error: "Enter your work email again." };
  if (!/^\d{6,10}$/.test(code)) return { error: "Enter the code from the email (numbers only)." };

  try {
    await authApi.verifyRecoveryCode(email.data.email, code);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  redirect("/super-admin/reset-password");
}

export interface ResetPasswordState {
  error?: string;
}

export async function resetPasswordAction(_prev: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const parsed = adminResetPasswordInputSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid password." };
  }

  try {
    // Phase 4 (A3): real Supabase acts on the current request's own
    // recovery session (its cookies), never a token this form carries —
    // see ResetPasswordForm's own comment. The first argument only still
    // exists to satisfy AuthApi's one shared interface (the mock keeps
    // using an actual token).
    await authApi.updatePasswordWithRecoveryToken("session", parsed.data.password);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  redirect("/super-admin/login?reset=success");
}

export interface AcceptInviteState {
  error?: string;
}

export async function acceptInviteAction(_prev: AcceptInviteState, formData: FormData): Promise<AcceptInviteState> {
  const parsed = adminAcceptInviteInputSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid password." };
  }

  try {
    await authApi.acceptInvite(parsed.data.token, parsed.data.password);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  redirect("/super-admin/login?invite=accepted");
}

/** Used by Task 40's authenticated shell (sign-out button in the sidebar).
 * Phase 4 (A3): authApi.signOut() clears real Supabase's own session
 * cookies itself — there is no separate cookie for this action to clear
 * afterward. */
export async function signOutAction(): Promise<void> {
  await authApi.signOut();
  redirect("/super-admin/login");
}
