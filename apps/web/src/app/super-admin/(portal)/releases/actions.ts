"use server";

import { revalidatePath } from "next/cache";
import { ApiError, adminApi } from "@/lib/api";
import { revalidateReleaseDownload } from "@/lib/revalidate";

export interface SetReleaseArchivedState {
  error?: string;
}

/** Archiving/restoring can change which release is "current" (D2 — the
 * next-highest published, non-archived release is promoted automatically),
 * so this refreshes both this page and the public website's download
 * section rather than waiting out the website's own 60s revalidate
 * window. Authorization is enforced by adminApi.setReleaseArchived itself
 * (Super admin only) — this never checks the role before calling it, and
 * the client never decides whether the call is allowed either (W11: the
 * server enforces every rule regardless of what's rendered). */
export async function setReleaseArchivedAction(releaseId: string, archived: boolean): Promise<SetReleaseArchivedState> {
  try {
    await adminApi.setReleaseArchived(releaseId, archived);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }

  revalidatePath("/super-admin/releases");
  revalidatePath("/super-admin/recent-releases");
  revalidatePath("/super-admin/dashboard");
  revalidateReleaseDownload();

  return {};
}
