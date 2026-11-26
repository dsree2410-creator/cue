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

export interface CreateDraftState {
  error?: string;
  release?: { id: string; version_name: string; version_code: number; apk_object_key: string };
  uploadUrl?: string;
}

/** §7.4 step 1/3 — Phase 4 (A4): creates the draft and returns a presigned
 * upload URL for the BROWSER to PUT the APK to directly — this server
 * never sees the file's bytes (see uploadApkDirectly.ts, called from
 * AddReleaseModal). Task 44's version of this ran create+upload+publish
 * as one Server Action receiving the file as FormData, a mock-era
 * workaround that pushed up to 200MB through this server; that must not
 * ship (real hosts cap request bodies far below that), so
 * next.config.ts's raised body-size limit is reverted along with it. */
export async function createReleaseDraftAction(input: {
  versionName: string;
  versionCode: number;
  releaseNotes: string;
  isMandatory: boolean;
  apkFileName: string;
  apkSizeBytes: number;
}): Promise<CreateDraftState> {
  const parsed = releaseCreateInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the release details and try again." };
  }

  try {
    const { release, uploadUrl } = await adminApi.createRelease(parsed.data);
    return { release, uploadUrl };
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
}

export interface PublishReleaseState {
  success?: boolean;
  error?: string;
}

/** §7.4 step 3/3 — called once uploadApkDirectly() resolves. */
export async function publishReleaseAction(releaseId: string): Promise<PublishReleaseState> {
  try {
    await adminApi.publishRelease(releaseId);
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

export interface ReissueUploadUrlState {
  error?: string;
  uploadUrl?: string;
}

/** Phase 4 (A2) — the browser upload failed partway through; re-presign
 * the SAME draft's object key rather than making the admin start over
 * (and burn a version_code doing it). Only the admin who created the
 * draft may call this (adminApi.reissueUploadUrl's own enforcement). */
export async function reissueUploadUrlAction(releaseId: string, apkSizeBytes: number): Promise<ReissueUploadUrlState> {
  try {
    const { uploadUrl } = await adminApi.reissueUploadUrl(releaseId, apkSizeBytes);
    return { uploadUrl };
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
}

export interface DiscardDraftState {
  error?: string;
  success?: boolean;
}

/** Phase 4 (A2) — gives up on a stuck draft instead of leaving its
 * version_code stranded forever. */
export async function discardDraftAction(releaseId: string): Promise<DiscardDraftState> {
  try {
    await adminApi.discardDraft(releaseId);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath("/super-admin/releases");
  return { success: true };
}
