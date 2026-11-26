// The mock adapter (W1 — no real backend credentials in this phase).
// Implements both AdminApi and AuthApi against an in-memory store seeded
// from mock/fixtures.ts, replicating the exact authorization and state-
// machine logic Phase 1's RPCs and Edge Functions enforce in SQL — see the
// migration each method's comment cites — so the portal's authorization
// gate and role-aware UI are genuinely exercised now, not stubbed to
// always-allow. Swapping in a real Supabase-backed implementation later
// only ever means writing a new class against the same two interfaces.
import "server-only";
import { apkFileNameFor, apkObjectKeyFor } from "@cue/shared";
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
import {
  MOCK_PASSWORD,
  buildActivityDays,
  buildAdmins,
  buildAppUsers,
  buildAuditLog,
  buildDownloads,
  buildInvites,
  buildReleases,
  type MockAdminRecord,
  type MockAppUserRecord,
  type MockAuditRow,
  type MockInviteRecord,
  type MockReleaseRecord,
} from "./fixtures";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 10000) / 10000;
}

function toReleaseRecord(r: MockReleaseRecord): ReleaseRecord {
  return {
    id: r.id,
    version_name: r.versionName,
    version_code: r.versionCode,
    release_notes: r.releaseNotes,
    is_mandatory: r.isMandatory,
    apk_object_key: r.apkObjectKey,
    apk_file_name: r.apkFileName,
    apk_size_bytes: r.apkSizeBytes,
    apk_sha256: r.apkSha256,
    state: r.state,
    published_at: r.publishedAt,
    archived_at: r.archivedAt,
    created_at: r.createdAt,
  };
}

function fakeSha256(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export class MockAdminBackend implements AdminApi, AuthApi, PublicApi {
  private admins: MockAdminRecord[] = [];
  private invites: MockInviteRecord[] = [];
  private releases: MockReleaseRecord[] = [];
  private appUsers: MockAppUserRecord[] = [];
  private activityDays = buildActivityDays();
  private downloads = buildDownloads();
  private auditLog: MockAuditRow[] = [];
  private uploadedObjectKeys = new Set<string>();
  private currentAuthUserId: string | null = null;

  constructor() {
    this.__reset();
  }

  /** Test-only: rebuilds every table from fresh fixtures and signs out. */
  __reset(): void {
    this.admins = buildAdmins();
    this.invites = buildInvites();
    this.releases = buildReleases();
    this.appUsers = buildAppUsers();
    this.activityDays = buildActivityDays();
    this.downloads = buildDownloads();
    this.auditLog = buildAuditLog();
    this.uploadedObjectKeys = new Set(this.releases.filter((r) => r.state !== "draft").map((r) => r.apkObjectKey!));
    this.currentAuthUserId = null;
  }

  /** Test-only: signs a session in directly, bypassing signInWithPassword's
   * password check — for tests that need to start already-authenticated. */
  __signInAs(userId: string): void {
    this.currentAuthUserId = userId;
  }

  /** Test-only: the real invite token, since the real system emails it and
   * never returns it from createInvite (matching admin-invite's own
   * `{...invite, token_hash: undefined}` response shape). */
  __getInviteToken(inviteId: string): string | null {
    return this.invites.find((i) => i.id === inviteId)?.token ?? null;
  }

  /** Test-only: a read-only copy of the audit log, to assert a mutating
   * call actually wrote one (W16: "the export is audited"). */
  __getAuditLog(): readonly MockAuditRow[] {
    return this.auditLog;
  }

  // ── auth (mirrors Supabase Auth itself — no admin_members knowledge) ──

  async signInWithPassword(email: string, password: string, _persistent = true): Promise<AuthIdentity> {
    const normalized = email.trim().toLowerCase();
    const admin = this.admins.find((a) => a.email.toLowerCase() === normalized);
    const appUser = this.appUsers.find((u) => u.email.toLowerCase() === normalized);
    const account = admin ?? (appUser ? { userId: appUser.userId, email: appUser.email } : null);
    if (!account || password !== MOCK_PASSWORD) {
      throw new ApiError(400, "invalid_credentials", "Incorrect email or password.");
    }
    this.currentAuthUserId = account.userId;
    return { userId: account.userId, email: account.email };
  }

  async signOut(): Promise<void> {
    this.currentAuthUserId = null;
  }

  async restoreSession(userId: string): Promise<AuthIdentity | null> {
    const admin = this.admins.find((a) => a.userId === userId);
    const appUser = this.appUsers.find((u) => u.userId === userId);
    const account = admin ?? appUser;
    if (!account) return null;
    this.currentAuthUserId = account.userId;
    return { userId: account.userId, email: account.email };
  }

  async getUser(): Promise<AuthIdentity | null> {
    if (!this.currentAuthUserId) return null;
    const admin = this.admins.find((a) => a.userId === this.currentAuthUserId);
    if (admin) return { userId: admin.userId, email: admin.email };
    const appUser = this.appUsers.find((u) => u.userId === this.currentAuthUserId);
    if (appUser) return { userId: appUser.userId, email: appUser.email };
    return null;
  }

  async resetPasswordForEmail(_email: string): Promise<void> {
    // Always resolves regardless of whether the email exists — the caller
    // shows the same "Reset link sent" confirmation either way (Section 7.1).
  }

  async verifyRecoveryCode(_email: string, code: string): Promise<void> {
    // Mock: "123456" is the one code that works, so both outcomes can be exercised.
    if (code !== "123456") throw new ApiError(400, "invalid_code", "That code is incorrect or has expired.");
  }

  async updatePasswordWithRecoveryToken(recoveryToken: string, _newPassword: string): Promise<void> {
    // Mock limitation: no real recovery-token issuance/verification exists
    // here (that's GoTrue's job) — any non-empty token is accepted so the
    // reset-password screen's happy path can be exercised. Not verified
    // against real GoTrue token semantics (docs/decisions.md, W1).
    if (!recoveryToken) {
      throw new ApiError(400, "invalid_token", "This reset link is invalid or has expired.");
    }
  }

  async acceptInvite(token: string, _password: string): Promise<void> {
    const invite = this.invites.find((i) => i.token === token && !i.acceptedAt && !i.revokedAt && new Date(i.expiresAt) > new Date());
    if (!invite) {
      throw new ApiError(400, "invalid_invite", "This invite link is invalid or has expired.");
    }
    const userId = `admin-${crypto.randomUUID()}`;
    this.admins.push({
      userId,
      fullName: invite.fullName,
      email: invite.email,
      role: invite.role,
      status: "active",
      lastActiveAt: null,
      invitedBy: invite.invitedBy,
      createdAt: new Date().toISOString(),
    });
    invite.acceptedAt = new Date().toISOString();
  }

  // ── get_latest_release_public (anon + authenticated — website) ────────

  async getLatestRelease(): Promise<PublicRelease | null> {
    const current = this.currentRelease();
    if (!current) return null;
    return {
      version_name: current.versionName,
      version_code: current.versionCode,
      release_notes: current.releaseNotes,
      apk_size_bytes: current.apkSizeBytes!,
      published_at: current.publishedAt!,
    };
  }

  // ── release-download (Section 7.3 #4 — public, W18) ────────────────────

  async getDownloadUrl(version: "latest" | number, source: DownloadSource): Promise<DownloadResolution | null> {
    const published = this.releases.filter((r) => r.state === "published");
    const release =
      version === "latest"
        ? [...published].sort((a, b) => b.versionCode - a.versionCode)[0]
        : published.find((r) => r.versionCode === version);
    if (!release || !release.apkObjectKey || !release.apkFileName) return null;

    this.downloads.push({ releaseId: release.id, source, createdAt: new Date().toISOString() });

    return {
      version_name: release.versionName,
      version_code: release.versionCode,
      apk_file_name: release.apkFileName,
      // Real backend: a short-lived presigned R2 GET (release-download's
      // presignDownload) — never exercised here (W1: no R2 credentials).
      // This points at this app's own mock asset route instead, so the
      // full redirect chain is still genuinely exercisable end to end.
      url: `/android/mock-asset/${release.apkFileName}`,
    };
  }

  // ── admin_me() (mock-first — see AdminApi.adminMe()'s own comment) ────

  async adminMe(): Promise<AdminSession | null> {
    if (!this.currentAuthUserId) return null;
    const admin = this.admins.find((a) => a.userId === this.currentAuthUserId);
    if (!admin) return null;
    return { userId: admin.userId, fullName: admin.fullName, email: admin.email, role: admin.role, status: admin.status };
  }

  private requireActiveAdmin(): MockAdminRecord {
    const admin = this.admins.find((a) => a.userId === this.currentAuthUserId);
    if (!admin || admin.status !== "active") {
      throw new ApiError(403, "forbidden", "An active admin session is required.");
    }
    return admin;
  }

  private requireActiveSuperAdmin(): MockAdminRecord {
    const admin = this.requireActiveAdmin();
    if (admin.role !== "super_admin") {
      throw new ApiError(403, "forbidden", "A super admin session is required.");
    }
    return admin;
  }

  private writeAudit(actorUserId: string, action: string, targetType: string, targetId: string | null, metadata: Record<string, unknown> = {}): void {
    this.auditLog.push({ actorUserId, action, targetType, targetId, metadata, createdAt: new Date().toISOString() });
  }

  // ── admin_touch (20260101000008_rpcs.sql) ──────────────────────────────

  async touch(): Promise<void> {
    const admin = this.requireActiveAdmin();
    const stale = !admin.lastActiveAt || Date.now() - new Date(admin.lastActiveAt).getTime() > 5 * 60_000;
    if (stale) admin.lastActiveAt = new Date().toISOString();
  }

  // ── admin_dashboard_metrics ─────────────────────────────────────────────

  async dashboardMetrics(): Promise<DashboardMetrics> {
    this.requireActiveAdmin();
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const dayMs = 86_400_000;

    const distinctUsersInRange = (fromDaysAgo: number, toDaysAgo: number): number => {
      // fromDaysAgo is always >= toDaysAgo, so `earliest` (further back) is
      // the smaller ISO date string and `latest` the larger one.
      const earliest = new Date(today.getTime() - fromDaysAgo * dayMs).toISOString().slice(0, 10);
      const latest = new Date(today.getTime() - toDaysAgo * dayMs).toISOString().slice(0, 10);
      const ids = new Set(this.activityDays.filter((a) => a.activityDate >= earliest && a.activityDate <= latest).map((a) => a.userId));
      return ids.size;
    };

    const daily = { current: distinctUsersInRange(0, 0), previous: distinctUsersInRange(1, 1) };
    const weekly = { current: distinctUsersInRange(6, 0), previous: distinctUsersInRange(13, 7) };
    const monthly = { current: distinctUsersInRange(29, 0), previous: distinctUsersInRange(59, 30) };

    const downloadsTotal = this.downloads.length;
    const downloadsToday = this.downloads.filter((d) => d.createdAt.slice(0, 10) === todayStr).length;
    const monthStart = todayStr.slice(0, 7) + "-01";
    const downloadsMtd = this.downloads.filter((d) => d.createdAt.slice(0, 10) >= monthStart).length;

    const current = this.currentRelease();

    return {
      current_release: current
        ? { version_name: current.versionName, version_code: current.versionCode, release_notes: current.releaseNotes, published_at: current.publishedAt! }
        : null,
      active_users: {
        daily: { ...daily, percent_change: percentChange(daily.current, daily.previous) },
        weekly: { ...weekly, percent_change: percentChange(weekly.current, weekly.previous) },
        monthly: { ...monthly, percent_change: percentChange(monthly.current, monthly.previous) },
      },
      downloads: { total: downloadsTotal, today: downloadsToday, month_to_date: downloadsMtd },
      computed_at: new Date().toISOString(),
    };
  }

  private currentRelease(): MockReleaseRecord | null {
    const published = this.releases.filter((r) => r.state === "published").sort((a, b) => b.versionCode - a.versionCode);
    return published[0] ?? null;
  }

  // ── admin_version_distribution ─────────────────────────────────────────

  async versionDistribution(): Promise<VersionDistributionRow[]> {
    this.requireActiveAdmin();
    const today = new Date().toISOString().slice(0, 10);
    const from = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);

    const latestPerUser = new Map<string, { code: number; name: string; date: string }>();
    for (const a of this.activityDays) {
      if (a.activityDate < from || a.activityDate > today) continue;
      const existing = latestPerUser.get(a.userId);
      if (!existing || a.activityDate > existing.date) {
        latestPerUser.set(a.userId, { code: a.appVersionCode, name: a.appVersionName, date: a.activityDate });
      }
    }

    const counts = new Map<string, { version_code: number; version_name: string; user_count: number }>();
    for (const v of latestPerUser.values()) {
      const key = `${v.code}`;
      const row = counts.get(key) ?? { version_code: v.code, version_name: v.name, user_count: 0 };
      row.user_count += 1;
      counts.set(key, row);
    }

    const total = latestPerUser.size;
    return Array.from(counts.values())
      .sort((a, b) => b.version_code - a.version_code)
      .map((row) => ({ ...row, percent_of_monthly_active: total === 0 ? null : Math.round((row.user_count / total) * 1000) / 10 }));
  }

  // ── admin_list_releases ─────────────────────────────────────────────────

  async listReleases(limit = 20, offset = 0): Promise<PagedResult<ReleaseListRow>> {
    this.requireActiveAdmin();
    const clampedLimit = !limit || limit <= 0 || limit > 200 ? 20 : limit;
    const clampedOffset = !offset || offset < 0 ? 0 : offset;

    const maxPublishedCode = Math.max(0, ...this.releases.filter((r) => r.state === "published").map((r) => r.versionCode));
    const sorted = [...this.releases].sort((a, b) => b.versionCode - a.versionCode);
    const totalCount = sorted.length;
    const page = sorted.slice(clampedOffset, clampedOffset + clampedLimit);

    const rows: ReleaseListRow[] = page.map((r) => {
      const displayStatus = r.state === "draft" ? "draft" : r.state === "archived" ? "archived" : r.versionCode === maxPublishedCode ? "live" : "superseded";
      const downloadCount = this.downloads.filter((d) => d.releaseId === r.id).length;
      return {
        id: r.id,
        version_name: r.versionName,
        version_code: r.versionCode,
        release_notes: r.releaseNotes,
        is_mandatory: r.isMandatory,
        apk_file_name: r.apkFileName,
        apk_size_bytes: r.apkSizeBytes,
        state: r.state,
        display_status: displayStatus,
        published_at: r.publishedAt,
        archived_at: r.archivedAt,
        download_count: downloadCount,
        total_count: totalCount,
      };
    });
    return { rows, totalCount };
  }

  // ── admin_list_app_users ────────────────────────────────────────────────

  async listAppUsers(search?: string, limit = 20, offset = 0): Promise<PagedResult<AppUserRow>> {
    this.requireActiveAdmin();
    const clampedLimit = !limit || limit <= 0 || limit > 200 ? 20 : limit;
    const clampedOffset = !offset || offset < 0 ? 0 : offset;
    const term = search?.trim().toLowerCase();

    const matched = this.appUsers
      .filter((u) => !term || u.fullName.toLowerCase().includes(term) || u.email.toLowerCase().includes(term))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    const totalCount = matched.length;
    const page = matched.slice(clampedOffset, clampedOffset + clampedLimit);
    return {
      rows: page.map((u) => this.toAppUserRow(u)),
      totalCount,
    };
  }

  private toAppUserRow(u: MockAppUserRecord): AppUserRow {
    return { user_id: u.userId, full_name: u.fullName, email: u.email, last_app_version_name: u.lastAppVersionName, joined_at: u.createdAt, last_active_at: u.lastActiveAt };
  }

  // ── admin_export_app_users — Super admin only, audited ─────────────────

  async exportAppUsers(): Promise<AppUserRow[]> {
    const admin = this.requireActiveSuperAdmin();
    this.writeAudit(admin.userId, "users.exported", "app_users", null, { exported_at: new Date().toISOString() });
    return [...this.appUsers].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((u) => this.toAppUserRow(u));
  }

  // ── admin_list_team ──────────────────────────────────────────────────────

  async listTeam(): Promise<TeamListResponse> {
    this.requireActiveAdmin();
    const now = new Date();
    const openInvites = this.invites.filter((i) => !i.acceptedAt && !i.revokedAt && new Date(i.expiresAt) > now);
    return {
      members: this.admins.map((a) => ({ user_id: a.userId, full_name: a.fullName, email: a.email, role: a.role, status: a.status, last_active_at: a.lastActiveAt })),
      open_invites: openInvites.map((i) => ({ id: i.id, full_name: i.fullName, email: i.email, role: i.role, expires_at: i.expiresAt, last_sent_at: i.lastSentAt })),
      counts: {
        super_admins: this.admins.filter((a) => a.role === "super_admin" && a.status === "active").length,
        admins: this.admins.filter((a) => a.role === "admin" && a.status === "active").length,
        pending_invites: openInvites.length,
      },
    };
  }

  // ── admin_release_create_draft / admin-release-create ──────────────────

  async createRelease(input: CreateReleaseInput): Promise<CreateReleaseResult> {
    const admin = this.requireActiveAdmin();
    if (!/\.apk$/i.test(input.apkFileName)) {
      throw new ApiError(400, "invalid_input", "apk_file_name must end in .apk");
    }
    const maxCode = Math.max(0, ...this.releases.map((r) => r.versionCode));
    if (input.versionCode <= maxCode) {
      throw new ApiError(400, "invalid_input", `version_code ${input.versionCode} must be greater than every existing release version_code`);
    }
    if (this.releases.some((r) => r.versionName === input.versionName)) {
      throw new ApiError(400, "invalid_input", `version_name ${input.versionName} already exists`);
    }

    const id = crypto.randomUUID();
    const objectKey = apkObjectKeyFor(input.versionName, input.versionCode);
    const record: MockReleaseRecord = {
      id,
      versionName: input.versionName,
      versionCode: input.versionCode,
      releaseNotes: input.releaseNotes,
      isMandatory: input.isMandatory,
      state: "draft",
      createdBy: admin.userId,
      apkObjectKey: objectKey,
      apkFileName: apkFileNameFor(input.versionName, input.versionCode),
      apkSizeBytes: input.apkSizeBytes,
      apkSha256: null,
      publishedBy: null,
      publishedAt: null,
      archivedBy: null,
      archivedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.releases.push(record);
    this.writeAudit(admin.userId, "release.created", "release", id, { version_name: input.versionName, version_code: input.versionCode });

    return {
      release: { id, version_name: record.versionName, version_code: record.versionCode, apk_object_key: objectKey },
      // Never a real R2 presigned URL — see uploadReleaseApk's own comment.
      uploadUrl: `mock://r2-upload/${encodeURIComponent(objectKey)}`,
    };
  }

  // ── the direct-to-storage upload step (real backend: signed PUT to R2) ─

  async uploadReleaseApk(uploadUrl: string, file: Blob, onProgress?: (sentBytes: number, totalBytes: number) => void, signal?: AbortSignal): Promise<void> {
    if (!uploadUrl.startsWith("mock://r2-upload/")) {
      throw new ApiError(500, "internal_error", "This mock adapter only understands its own mock upload URLs.");
    }
    const objectKey = decodeURIComponent(uploadUrl.slice("mock://r2-upload/".length));
    const total = file.size;
    const chunks = 10;
    for (let i = 1; i <= chunks; i++) {
      if (signal?.aborted) throw new ApiError(499, "cancelled", "Upload cancelled.");
      await new Promise((resolve) => setTimeout(resolve, 10));
      onProgress?.(Math.round((total * i) / chunks), total);
    }
    this.uploadedObjectKeys.add(objectKey);
  }

  // ── admin_release_reissue_upload (Phase 4, A2) ──────────────────────────

  async reissueUploadUrl(releaseId: string, apkSizeBytes: number): Promise<{ release: Pick<ReleaseRecord, "id" | "apk_object_key">; uploadUrl: string }> {
    const admin = this.requireActiveAdmin();
    const release = this.releases.find((r) => r.id === releaseId);
    if (!release) throw new ApiError(404, "not_found", "Release not found.");
    if (release.state !== "draft") {
      throw new ApiError(409, "invalid_state", "This release is not a draft.");
    }
    if (!release.apkObjectKey) {
      throw new ApiError(409, "invalid_state", "This release has no upload object key.");
    }
    if (release.createdBy !== admin.userId) {
      throw new ApiError(403, "forbidden", "Only the admin who created this draft can re-issue its upload URL.");
    }

    void apkSizeBytes; // the mock's uploadReleaseApk never checks a declared size against the real one
    return {
      release: { id: release.id, apk_object_key: release.apkObjectKey },
      uploadUrl: `mock://r2-upload/${encodeURIComponent(release.apkObjectKey)}`,
    };
  }

  // ── admin_release_discard_draft (Phase 4, A2) ───────────────────────────

  async discardDraft(releaseId: string): Promise<void> {
    const admin = this.requireActiveAdmin();
    const index = this.releases.findIndex((r) => r.id === releaseId);
    if (index === -1) throw new ApiError(404, "not_found", `release ${releaseId} does not exist`);
    const release = this.releases[index];
    if (release.state !== "draft") {
      throw new ApiError(404, "not_found", `release ${releaseId} is not a draft (already published or archived)`);
    }
    if (release.createdBy !== admin.userId && admin.role !== "super_admin") {
      throw new ApiError(403, "forbidden", "only the admin who created this draft, or a super admin, may discard it");
    }

    this.releases.splice(index, 1);
    this.writeAudit(admin.userId, "release.discarded", "release", releaseId, { version_name: release.versionName, version_code: release.versionCode });
  }

  // ── admin_release_publish / admin-release-publish ───────────────────────

  async publishRelease(releaseId: string): Promise<ReleaseRecord> {
    const admin = this.requireActiveAdmin();
    const release = this.releases.find((r) => r.id === releaseId);
    if (!release) throw new ApiError(404, "not_found", "Release not found.");
    if (release.state !== "draft") {
      throw new ApiError(409, "invalid_state", "This release is not a draft.");
    }
    if (!release.apkObjectKey) {
      throw new ApiError(409, "invalid_state", "This release has no upload object key.");
    }
    if (!this.uploadedObjectKeys.has(release.apkObjectKey)) {
      throw new ApiError(422, "upload_missing", "The APK has not finished uploading to R2 yet.");
    }

    release.state = "published";
    release.apkSha256 = fakeSha256(); // mock limitation — not a real hash of file bytes
    release.publishedAt = new Date().toISOString();
    release.publishedBy = admin.userId;
    this.writeAudit(admin.userId, "release.published", "release", releaseId, { version_name: release.versionName, version_code: release.versionCode });
    return toReleaseRecord(release);
  }

  // ── admin_release_set_archived / admin-release-set-archived ─────────────

  async setReleaseArchived(releaseId: string, archived: boolean): Promise<ReleaseRecord> {
    const admin = this.requireActiveSuperAdmin();
    const release = this.releases.find((r) => r.id === releaseId);
    if (!release) throw new ApiError(404, "not_found", "Release not found.");

    if (archived) {
      if (release.state !== "published") {
        throw new ApiError(409, "invalid_state", `release ${releaseId} is not currently published`);
      }
      release.state = "archived";
      release.archivedBy = admin.userId;
      release.archivedAt = new Date().toISOString();
      this.writeAudit(admin.userId, "release.archived", "release", releaseId);
    } else {
      if (release.state !== "archived") {
        throw new ApiError(409, "invalid_state", `release ${releaseId} is not currently archived`);
      }
      release.state = "published";
      release.archivedBy = null;
      release.archivedAt = null;
      this.writeAudit(admin.userId, "release.restored", "release", releaseId);
    }
    return toReleaseRecord(release);
  }

  // ── admin-invite (create/resend/revoke — all Super admin only) ─────────

  async createInvite(input: InviteInput): Promise<InviteRecord> {
    const admin = this.requireActiveSuperAdmin();
    const normalized = input.email.trim().toLowerCase();

    const existingAppUser = this.appUsers.find((u) => u.email.toLowerCase() === normalized);
    if (existingAppUser) {
      throw new ApiError(409, "email_in_use", "This email already belongs to a Cue app account.");
    }
    const openInvite = this.invites.find((i) => i.email.toLowerCase() === normalized && !i.acceptedAt && !i.revokedAt && new Date(i.expiresAt) > new Date());
    if (openInvite) {
      throw new ApiError(409, "invite_already_open", "There is already an open invite for this email.");
    }

    const invite: MockInviteRecord = {
      id: crypto.randomUUID(),
      email: input.email,
      fullName: input.fullName,
      role: input.role,
      token: crypto.randomUUID() + crypto.randomUUID(),
      expiresAt: new Date(Date.now() + INVITE_TTL_MS).toISOString(),
      lastSentAt: input.sendInviteNow ? new Date().toISOString() : null,
      invitedBy: admin.userId,
      createdAt: new Date().toISOString(),
      acceptedAt: null,
      revokedAt: null,
    };
    this.invites.push(invite);
    this.writeAudit(admin.userId, "admin.invited", "admin_invite", invite.id, { email: input.email, role: input.role });
    // Real system: sendEmail(...) via Resend when sendInviteNow — the mock
    // has nothing to send to (W1); nothing else observes this either way.

    return { id: invite.id, email: invite.email, full_name: invite.fullName, role: invite.role, expires_at: invite.expiresAt, last_sent_at: invite.lastSentAt };
  }

  async resendInvite(inviteId: string): Promise<void> {
    const admin = this.requireActiveSuperAdmin();
    const invite = this.invites.find((i) => i.id === inviteId && !i.acceptedAt && !i.revokedAt);
    if (!invite) throw new ApiError(404, "not_found", "No open invite found with that id.");

    invite.token = crypto.randomUUID() + crypto.randomUUID();
    invite.expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
    invite.lastSentAt = new Date().toISOString();
    this.writeAudit(admin.userId, "admin.invite_resent", "admin_invite", invite.id, { email: invite.email });
  }

  async revokeInvite(inviteId: string): Promise<void> {
    const admin = this.requireActiveSuperAdmin();
    const invite = this.invites.find((i) => i.id === inviteId && !i.acceptedAt && !i.revokedAt);
    if (!invite) throw new ApiError(404, "not_found", "No open invite found with that id.");

    invite.revokedAt = new Date().toISOString();
    this.writeAudit(admin.userId, "admin.invite_revoked", "admin_invite", invite.id, { email: invite.email });
  }

  // ── admin_member_update / admin-member-update ──────────────────────────

  async updateMember(targetUserId: string, action: MemberUpdateAction, newRole?: AdminRole): Promise<TeamListResponse["members"][number]> {
    const admin = this.requireActiveSuperAdmin();
    const target = this.admins.find((a) => a.userId === targetUserId);
    if (!target) {
      throw new ApiError(404, "not_found", "target is not an existing admin member — invited users cannot be suspended, restored, or have their role changed (resend or revoke the invite instead)");
    }
    if (targetUserId === admin.userId && (action === "suspend" || action === "change_role")) {
      throw new ApiError(403, "forbidden", `a super admin cannot ${action} themselves`);
    }

    const wouldRemoveLastActiveSuperAdmin = (userId: string): boolean => {
      const isActiveSuperAdmin = this.admins.some((a) => a.userId === userId && a.role === "super_admin" && a.status === "active");
      const hasOtherActiveSuperAdmin = this.admins.some((a) => a.userId !== userId && a.role === "super_admin" && a.status === "active");
      return isActiveSuperAdmin && !hasOtherActiveSuperAdmin;
    };

    if (action === "suspend") {
      if (wouldRemoveLastActiveSuperAdmin(targetUserId)) {
        throw new ApiError(403, "forbidden", "cannot suspend the last active super admin");
      }
      target.status = "suspended";
      this.writeAudit(admin.userId, "admin.suspended", "admin_member", targetUserId);
    } else if (action === "restore") {
      target.status = "active";
      this.writeAudit(admin.userId, "admin.restored", "admin_member", targetUserId);
    } else {
      if (!newRole) throw new ApiError(400, "invalid_input", "p_new_role is required for the change_role action");
      if (newRole === "admin" && wouldRemoveLastActiveSuperAdmin(targetUserId)) {
        throw new ApiError(403, "forbidden", "cannot demote the last active super admin");
      }
      const previousRole = target.role;
      target.role = newRole;
      this.writeAudit(admin.userId, "admin.role_changed", "admin_member", targetUserId, { previous_role: previousRole, new_role: newRole });
    }

    return { user_id: target.userId, full_name: target.fullName, email: target.email, role: target.role, status: target.status, last_active_at: target.lastActiveAt };
  }
}
