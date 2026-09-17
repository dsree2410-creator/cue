"use server";

import { redirect } from "next/navigation";
import {
  adminAcceptInviteInputSchema,
  adminForgotPasswordInputSchema,
  adminResetPasswordInputSchema,
  adminSignInInputSchema,
} from "@cue/shared";
import { ApiError, authApi } from "@/lib/api";
import { clearSessionCookie, createSessionCookie } from "@/lib/session";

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

  let userId: string;
  try {
    const identity = await authApi.signInWithPassword(parsed.data.email, parsed.data.password);
    userId = identity.userId;
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }

  await createSessionCookie(userId, formData.get("remember") === "on");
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

export interface ResetPasswordState {
  error?: string;
}

export async function resetPasswordAction(_prev: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const token = formData.get("token");
  const parsed = adminResetPasswordInputSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid password." };
  }
  if (typeof token !== "string" || !token) {
    return { error: "This reset link is invalid or has expired." };
  }

  try {
    await authApi.updatePasswordWithRecoveryToken(token, parsed.data.password);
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

/** Used by Task 40's authenticated shell (sign-out button in the sidebar). */
export async function signOutAction(): Promise<void> {
  await authApi.signOut();
  await clearSessionCookie();
  redirect("/super-admin/login");
}
