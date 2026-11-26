"use server";

import { revalidatePath } from "next/cache";
import { adminInviteInputSchema } from "@cue/shared";
import { ApiError, adminApi, type AdminRole, type MemberUpdateAction } from "@/lib/api";

export interface InviteAdminState {
  success?: boolean;
  error?: string;
}

export async function createInviteAction(_prev: InviteAdminState, formData: FormData): Promise<InviteAdminState> {
  const role = formData.get("role");
  const parsed = adminInviteInputSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    role: role === "super_admin" ? "super_admin" : "admin",
    sendInviteNow: formData.get("sendInviteNow") === "on",
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the invite details and try again." };
  }

  try {
    await adminApi.createInvite(parsed.data);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }

  revalidatePath("/super-admin/admins");
  return { success: true };
}

export interface ResendInviteState {
  error?: string;
}

export async function resendInviteAction(inviteId: string): Promise<ResendInviteState> {
  try {
    await adminApi.resendInvite(inviteId);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath("/super-admin/admins");
  return {};
}

export interface UpdateMemberState {
  error?: string;
}

/** W13: suspending requires confirmation naming the person (enforced by
 * the client before this is ever called — see TeamAccessTable). Restore
 * needs none. D4: the server itself rejects a super admin acting on their
 * own row (suspend/change_role) and rejects removing the last active
 * super admin — this never re-checks either rule client-side first, so
 * both are still real constraints even if the UI somehow let the call
 * through. */
export async function updateMemberAction(targetUserId: string, action: MemberUpdateAction, newRole?: AdminRole): Promise<UpdateMemberState> {
  try {
    await adminApi.updateMember(targetUserId, action, newRole);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath("/super-admin/admins");
  return {};
}
