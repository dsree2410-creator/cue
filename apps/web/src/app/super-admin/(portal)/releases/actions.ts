"use server";

import { revalidatePath } from "next/cache";
import { releaseCreateInputSchema } from "@cue/shared";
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

export interface CreateReleaseState {
  success?: boolean;
  error?: string;
}

/** §7.4 — the "Add new release" modal's whole workflow (create draft,
 * upload, publish) as one Server Action. Real production behavior would
 * upload the file directly from the browser to R2's presigned URL (never
 * through this server) — but adminApi is server-only by design (W1: no
 * screen ever holds a real credential), so the mock's simulated upload
 * can only run here too. The file rides along as part of this action's
 * own FormData (a File instance, same as any other field), which is why
 * next.config.ts raises the Server Action body size limit to cover a
 * 200MB APK. Not exercised end-to-end against a real R2 bucket (W1).
 *
 * Three RPC-equivalent calls in sequence, no rollback if a later one
 * fails: an upload or publish failure after createRelease succeeded
 * leaves a real draft row behind (visible and manageable from Release
 * management, but retrying this exact form again will hit createRelease's
 * own version_name/version_code uniqueness check). The mock's upload and
 * publish never actually fail in normal operation, so this is a
 * theoretical gap here, not a reproducible bug — noted in the Phase 3
 * report rather than built around. */
export async function createAndPublishReleaseAction(_prev: CreateReleaseState, formData: FormData): Promise<CreateReleaseState> {
  const file = formData.get("apk");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose an APK file to upload." };
  }

  const parsed = releaseCreateInputSchema.safeParse({
    versionName: formData.get("versionName"),
    versionCode: Number(formData.get("versionCode")),
    releaseNotes: formData.get("releaseNotes"),
    isMandatory: formData.get("isMandatory") === "on",
    apkFileName: file.name,
    apkSizeBytes: file.size,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the release details and try again." };
  }

  try {
    const { release, uploadUrl } = await adminApi.createRelease(parsed.data);
    await adminApi.uploadReleaseApk(uploadUrl, file);
    await adminApi.publishRelease(release.id);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }

  revalidatePath("/super-admin/releases");
  revalidatePath("/super-admin/recent-releases");
  revalidatePath("/super-admin/dashboard");
  revalidateReleaseDownload();

  return { success: true };
}
