import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { publicSupabaseClient } from "@/lib/supabase/public";
import type { AdminApi } from "../adminApi";
import type { AuthApi, AuthIdentity } from "../authApi";
import type { DownloadResolution, PublicApi, PublicRelease } from "../publicApi";
import {
  ApiError,
  type AdminRole,
  type AdminSession,
  type AppUserRow,
  type CreateReleaseInput,
  type CreateReleaseResult,
  type DashboardMetrics,
  type DownloadSource,
  type InviteInput,
  type InviteRecord,
  type MemberUpdateAction,
  type PagedResult,
  type ReleaseListRow,
  type ReleaseRecord,
  type TeamListResponse,
  type VersionDistributionRow,
} from "../contracts";
import { mapFunctionError, mapPostgrestError } from "./errors";

/** The real backend (Phase 4, A3) — every method mirrors the mock's own
 * comment on the interface it implements, but calls the actual Phase 1
 * RPC or Edge Function instead of in-memory state. Deliberately holds NO
 * instance state of its own (unlike MockAdminBackend's
 * `currentAuthUserId`): every method creates its own per-request Supabase
 * client via createSupabaseServerClient(), which reads THIS request's own
 * cookies — so a single shared module-level instance of this class (see
 * ../index.ts) is still safe under concurrent requests from different
 * users, closing the exact gap the mock's module-level singleton left
 * open (docs/phase-3-report.md, "Remaining Issues"). */
export class SupabaseAdminBackend implements AdminApi, AuthApi, PublicApi {
  // ── AuthApi ──────────────────────────────────────────────────────────

  async signInWithPassword(email: string, password: string, persistent = true): Promise<AuthIdentity> {
    // "Keep me signed in" (W14): real Supabase's own session/refresh-token
    // cookies are set as a side effect of this call, so `persistent` has
    // to shape the client BEFORE calling it, not by writing a separate
    // cookie afterward the way Phase 3's mock-era design did.
    const client = await createSupabaseServerClient({ persistent });
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw new ApiError(401, "invalid_credentials", "Incorrect email or password.");
    }
    return { userId: data.user.id, email: data.user.email ?? email };
  }

  async signOut(): Promise<void> {
    const client = await createSupabaseServerClient();
    await client.auth.signOut();
  }

  async getUser(): Promise<AuthIdentity | null> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) return null;
    return { userId: data.user.id, email: data.user.email ?? "" };
  }

  async resetPasswordForEmail(email: string): Promise<void> {
    const client = await createSupabaseServerClient();
    // Supabase's own resetPasswordForEmail already never reveals whether
    // the address exists (Section 7.1) — errors here are transport/config
    // problems, not "no such account", so they're safe to surface.
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${env("ADMIN_PORTAL_URL")}/reset-password/confirm`,
    });
    if (error) throw new ApiError(500, "internal_error", "Could not send the reset email right now.");
  }

  async updatePasswordWithRecoveryToken(recoveryToken: string, newPassword: string): Promise<void> {
    // The recovery token arrives as Supabase's own PKCE `code` query param
    // (the reset-password page's own loader exchanges it for a session
    // before this is ever called — see the resetPasswordAction Server
    // Action) — by the time this runs, `recoveryToken` is unused for a
    // real backend because the session this client reads from cookies IS
    // already the recovery session. Kept as a parameter to satisfy the one
    // shared AuthApi interface both the mock and this implementation
    // honor; validated non-empty only as a defensive guard against a
    // caller skipping the exchange step.
    if (!recoveryToken) {
      throw new ApiError(400, "invalid_token", "This reset link is invalid or has expired.");
    }
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) {
      // 2026-11-26: say what's actually wrong. Supabase's password rule is
      // a project setting, so its own wording of the rule is shown.
      if (error.code === "weak_password") {
        throw new ApiError(400, "weak_password", `This password isn't strong enough. ${error.message}`);
      }
      if (error.code === "same_password") {
        throw new ApiError(400, "same_password", "Choose a password that's different from your current one.");
      }
      throw new ApiError(400, "invalid_token", "This reset link or code is invalid or has expired. Start again from Forgot password.");
    }
  }

  async verifyRecoveryCode(email: string, code: string): Promise<void> {
    // Supabase's built-in reset email carries a 6-digit code (the same one
    // the app uses). Verifying it sets this request's session cookies, so
    // the reset-password page that follows sees a signed-in identity.
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (error) throw new ApiError(400, "invalid_code", "That code is incorrect or has expired.");
  }

  async acceptInvite(token: string, password: string): Promise<void> {
    // Public, token-based (Section 7.3 #6) — no signed-in session exists
    // yet, so this calls the Edge Function directly rather than through a
    // cookie-bearing client.
    const client = await createSupabaseServerClient();
    const { error } = await client.functions.invoke("admin-accept-invite", { body: { token, password } });
    if (error) throw await mapFunctionError(error);
  }

  async restoreSession(userId: string): Promise<AuthIdentity | null> {
    // Real Supabase's own session cookies (managed by createSupabaseServerClient)
    // ARE the session — there is nothing separate to "restore" from a
    // userId the way Phase 3's mock cookie needed (see git history on
    // src/lib/session.ts, removed in this phase). requirePortalSession()
    // no longer calls this for the real backend; kept only so this class
    // still satisfies the shared AuthApi interface, implemented as a
    // defensive check that the current request's own session really does
    // belong to the userId the caller expects.
    const identity = await this.getUser();
    return identity && identity.userId === userId ? identity : null;
  }

  // ── PublicApi ────────────────────────────────────────────────────────
  // Both methods use publicSupabaseClient() (no cookies), not
  // createSupabaseServerClient() — see that module's own comment on why:
  // calling next/headers's cookies() here would silently force the
  // homepage out of its deliberate ISR (Task 41). Neither call needs a
  // signed-in identity; both RPCs/functions are anon-callable by design.

  async getLatestRelease(): Promise<PublicRelease | null> {
    const client = publicSupabaseClient();
    const { data, error } = await client.rpc("get_latest_release_public");
    if (error) throw mapPostgrestError(error);
    return data as PublicRelease | null;
  }

  async getDownloadUrl(version: "latest" | number, source: DownloadSource): Promise<DownloadResolution | null> {
    const url = new URL(`${env("SUPABASE_URL")}/functions/v1/release-download`);
    url.searchParams.set("version", String(version));
    url.searchParams.set("source", source);

    const headers: Record<string, string> = { apikey: env("SUPABASE_ANON_KEY") };

    // Deliberately NOT client.functions.invoke() — that expects a JSON/text
    // body and a 2xx status, but release-download's success response is a
    // bodyless 302 (Section 7.3 #4). A plain fetch with redirect: "manual"
    // lets this read the Location header without ever following it (the
    // browser is the one that should follow it, from the /android/[file]
    // route's own 302 — this only resolves what that redirect target is).
    const res = await fetch(url, { headers, redirect: "manual" });

    if (res.status === 404 || res.status === 410) return null;
    if (res.status !== 302) {
      throw new ApiError(502, "internal_error", "Could not resolve a download link right now.");
    }

    const location = res.headers.get("Location");
    const versionName = res.headers.get("X-Cue-Version-Name");
    const versionCode = res.headers.get("X-Cue-Version-Code");
    const apkFileName = res.headers.get("X-Cue-Apk-File-Name");
    if (!location || !versionName || !versionCode || !apkFileName) {
      throw new ApiError(502, "internal_error", "Could not resolve a download link right now.");
    }

    return { version_name: versionName, version_code: Number(versionCode), apk_file_name: apkFileName, url: location };
  }

  // ── AdminApi ─────────────────────────────────────────────────────────

  async adminMe(): Promise<AdminSession | null> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.rpc("admin_me");
    if (error) throw mapPostgrestError(error);
    if (!data) return null;
    const row = data as { user_id: string; full_name: string; email: string; role: AdminRole; status: "active" | "suspended" };
    return { userId: row.user_id, fullName: row.full_name, email: row.email, role: row.role, status: row.status };
  }

  async touch(): Promise<void> {
    const client = await createSupabaseServerClient();
    const { error } = await client.rpc("admin_touch");
    if (error) throw mapPostgrestError(error);
  }

  async dashboardMetrics(): Promise<DashboardMetrics> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.rpc("admin_dashboard_metrics");
    if (error) throw mapPostgrestError(error);
    return data as DashboardMetrics;
  }

  async versionDistribution(): Promise<VersionDistributionRow[]> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.rpc("admin_version_distribution");
    if (error) throw mapPostgrestError(error);
    return (data ?? []) as VersionDistributionRow[];
  }

  async listReleases(limit = 20, offset = 0): Promise<PagedResult<ReleaseListRow>> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.rpc("admin_list_releases", { p_limit: limit, p_offset: offset });
    if (error) throw mapPostgrestError(error);
    const rows = (data ?? []) as (ReleaseListRow & { total_count: number })[];
    return { rows, totalCount: rows[0]?.total_count ?? 0 };
  }

  async listAppUsers(search?: string, limit = 20, offset = 0): Promise<PagedResult<AppUserRow>> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.rpc("admin_list_app_users", {
      p_search: search ?? null,
      p_limit: limit,
      p_offset: offset,
    });
    if (error) throw mapPostgrestError(error);
    const rows = (data ?? []) as (AppUserRow & { total_count: number })[];
    return { rows, totalCount: rows[0]?.total_count ?? 0 };
  }

  async exportAppUsers(): Promise<AppUserRow[]> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.rpc("admin_export_app_users");
    if (error) throw mapPostgrestError(error);
    return (data ?? []) as AppUserRow[];
  }

  async listTeam(): Promise<TeamListResponse> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.rpc("admin_list_team");
    if (error) throw mapPostgrestError(error);
    return data as TeamListResponse;
  }

  async createRelease(input: CreateReleaseInput): Promise<CreateReleaseResult> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.functions.invoke("admin-release-create", {
      body: {
        versionName: input.versionName,
        versionCode: input.versionCode,
        releaseNotes: input.releaseNotes,
        isMandatory: input.isMandatory,
        apkFileName: input.apkFileName,
        apkSizeBytes: input.apkSizeBytes,
      },
    });
    if (error) throw await mapFunctionError(error);
    return data as CreateReleaseResult;
  }

  /** A4: real production behavior is the BROWSER uploading directly to
   * this presigned URL (see AddReleaseModal / uploadApkDirectly, not this
   * server-only method) — a Next.js server has no reason to proxy a
   * 200MB file through itself. This still implements a real presigned PUT
   * for the interface's sake (a Server Action could legitimately need it,
   * e.g. a hypothetical retry-from-server path), but cannot offer XHR-grade
   * upload progress the way a real browser client can — fetch's request
   * body has no standard progress event, so onProgress only ever fires at
   * 0% and 100% here, never in between. */
  async uploadReleaseApk(uploadUrl: string, file: Blob, onProgress?: (sentBytes: number, totalBytes: number) => void, signal?: AbortSignal): Promise<void> {
    const total = file.size;
    onProgress?.(0, total);
    const res = await fetch(uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "content-length": String(total) },
      signal,
    });
    if (!res.ok) {
      throw new ApiError(502, "upload_failed", "The upload did not complete. Try again.");
    }
    onProgress?.(total, total);
  }

  async publishRelease(releaseId: string): Promise<ReleaseRecord> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.functions.invoke("admin-release-publish", { body: { releaseId } });
    if (error) throw await mapFunctionError(error);
    return (data as { release: ReleaseRecord }).release;
  }

  async setReleaseArchived(releaseId: string, archived: boolean): Promise<ReleaseRecord> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.functions.invoke("admin-release-set-archived", { body: { releaseId, archived } });
    if (error) throw await mapFunctionError(error);
    return (data as { release: ReleaseRecord }).release;
  }

  /** A2: re-issues a fresh presigned upload URL for a still-draft release
   * whose upload previously failed — same object key, same version
   * identity, no version_code burned. Not part of the shared AdminApi
   * interface (Phase 3 never anticipated this gap), so screens call it via
   * `adminApi.reissueUploadUrl?.(...)` — see AddReleaseModal (A4). */
  async reissueUploadUrl(releaseId: string, apkSizeBytes: number): Promise<{ release: { id: string; apk_object_key: string }; uploadUrl: string }> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.functions.invoke("admin-release-reissue-upload", { body: { releaseId, apkSizeBytes } });
    if (error) throw await mapFunctionError(error);
    return data as { release: { id: string; apk_object_key: string }; uploadUrl: string };
  }

  /** A2: discards a still-draft release outright, freeing its version_code
   * for reuse. Same "not in the original shared interface" note as
   * reissueUploadUrl above. */
  async discardDraft(releaseId: string): Promise<void> {
    const client = await createSupabaseServerClient();
    const { error } = await client.rpc("admin_release_discard_draft", { p_release_id: releaseId });
    if (error) throw mapPostgrestError(error);
  }

  async createInvite(input: InviteInput): Promise<InviteRecord> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.functions.invoke("admin-invite", {
      body: { action: "create", fullName: input.fullName, email: input.email, role: input.role, sendInviteNow: input.sendInviteNow },
    });
    if (error) throw await mapFunctionError(error);
    const invite = (data as { invite: Record<string, unknown> }).invite;
    return {
      id: invite.id as string,
      email: invite.email as string,
      full_name: invite.full_name as string,
      role: invite.role as AdminRole,
      expires_at: invite.expires_at as string,
      last_sent_at: invite.last_sent_at as string | null,
    };
  }

  async resendInvite(inviteId: string): Promise<void> {
    const client = await createSupabaseServerClient();
    const { error } = await client.functions.invoke("admin-invite", { body: { action: "resend", inviteId } });
    if (error) throw await mapFunctionError(error);
  }

  async revokeInvite(inviteId: string): Promise<void> {
    const client = await createSupabaseServerClient();
    const { error } = await client.functions.invoke("admin-invite", { body: { action: "revoke", inviteId } });
    if (error) throw await mapFunctionError(error);
  }

  async updateMember(targetUserId: string, action: MemberUpdateAction, newRole?: AdminRole): Promise<TeamListResponse["members"][number]> {
    const client = await createSupabaseServerClient();
    const { data, error } = await client.functions.invoke("admin-member-update", {
      body: { targetUserId, action, newRole },
    });
    if (error) throw await mapFunctionError(error);
    const member = (data as { member: Record<string, unknown> }).member;
    // admin_member_update returns the raw admin_members row (no email
    // column there — see 20260101000003) plus this client already knows
    // the email it just acted on isn't needed by any caller of this
    // method today (every screen re-fetches listTeam() after a mutation,
    // per the same revalidatePath pattern the Server Actions already use)
    // — email is intentionally omitted rather than guessed.
    return {
      user_id: member.user_id as string,
      full_name: member.full_name as string,
      email: "",
      role: member.role as AdminRole,
      status: member.status as "active" | "suspended",
      last_active_at: member.last_active_at as string | null,
    };
  }
}

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}
