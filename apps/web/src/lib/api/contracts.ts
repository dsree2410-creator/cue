// Every type here mirrors a Phase 1 RPC or Edge Function's real JSON shape
// exactly (field names, nullability) — see supabase/migrations/
// 20260101000008_rpcs.sql, 20260101000009_admin_member_update.sql,
// 20260101000010_admin_release_rpcs.sql, and supabase/functions/admin-*.
// The admin portal's UI code is written against these types regardless of
// which adapter (mock, for now — see index.ts) actually backs them, so
// swapping in a real Supabase-backed implementation later never touches a
// screen.

export type AdminRole = "admin" | "super_admin";
export type AdminStatus = "active" | "suspended";
export type ReleaseState = "draft" | "published" | "archived";
export type ReleaseDisplayStatus = "draft" | "live" | "superseded" | "archived";
export type DownloadSource = "website" | "in_app" | "admin_link";

/** The one error shape every Edge Function returns (_shared/errors.ts) —
 * `{ error: { code, message } }` — flattened here with the HTTP status for
 * convenience. Never carries a stack trace or DB error text (Section 8). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// ── admin_dashboard_metrics ────────────────────────────────────────────

export interface CurrentReleaseSummary {
  version_name: string;
  version_code: number;
  release_notes: string;
  published_at: string;
}

export interface ActiveUsersWindow {
  current: number;
  previous: number;
  percent_change: number | null;
}

export interface DashboardMetrics {
  current_release: CurrentReleaseSummary | null;
  active_users: {
    daily: ActiveUsersWindow;
    weekly: ActiveUsersWindow;
    monthly: ActiveUsersWindow;
  };
  downloads: { total: number; today: number; month_to_date: number };
  computed_at: string;
}

// ── admin_version_distribution ─────────────────────────────────────────

export interface VersionDistributionRow {
  version_code: number;
  version_name: string;
  user_count: number;
  percent_of_monthly_active: number | null;
}

// ── admin_list_releases ────────────────────────────────────────────────

export interface ReleaseListRow {
  id: string;
  version_name: string;
  version_code: number;
  release_notes: string;
  is_mandatory: boolean;
  apk_file_name: string | null;
  apk_size_bytes: number | null;
  state: ReleaseState;
  display_status: ReleaseDisplayStatus;
  published_at: string | null;
  archived_at: string | null;
  download_count: number;
  total_count: number;
}

export interface PagedResult<T> {
  rows: T[];
  totalCount: number;
}

// ── admin_list_app_users / admin_export_app_users ──────────────────────

export interface AppUserRow {
  user_id: string;
  full_name: string;
  email: string;
  last_app_version_name: string | null;
  joined_at: string;
  last_active_at: string | null;
}

// ── admin_list_team ─────────────────────────────────────────────────────

export interface TeamMember {
  user_id: string;
  full_name: string;
  email: string;
  role: AdminRole;
  status: AdminStatus;
  last_active_at: string | null;
}

export interface OpenInvite {
  id: string;
  full_name: string;
  email: string;
  role: AdminRole;
  expires_at: string;
  last_sent_at: string | null;
}

export interface TeamListResponse {
  members: TeamMember[];
  open_invites: OpenInvite[];
  counts: { super_admins: number; admins: number; pending_invites: number };
}

// ── admin-release-create / -publish / -set-archived ────────────────────

export interface CreateReleaseInput {
  versionName: string;
  versionCode: number;
  releaseNotes: string;
  isMandatory: boolean;
  apkFileName: string;
  apkSizeBytes: number;
}

export interface ReleaseRecord {
  id: string;
  version_name: string;
  version_code: number;
  release_notes: string;
  is_mandatory: boolean;
  apk_object_key: string | null;
  apk_file_name: string | null;
  apk_size_bytes: number | null;
  apk_sha256: string | null;
  state: ReleaseState;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
}

export interface CreateReleaseResult {
  release: Pick<ReleaseRecord, "id" | "version_name" | "version_code"> & { apk_object_key: string };
  /** A presigned PUT URL in the real backend. The mock never touches R2 —
   * see mock/adminApi.ts's uploadToPresignedUrl for what it does instead. */
  uploadUrl: string;
}

// ── admin-invite ────────────────────────────────────────────────────────

export interface InviteInput {
  fullName: string;
  email: string;
  role: AdminRole;
  sendInviteNow: boolean;
}

export interface InviteRecord {
  id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  expires_at: string;
  last_sent_at: string | null;
}

// ── admin-member-update ─────────────────────────────────────────────────

export type MemberUpdateAction = "suspend" | "restore" | "change_role";

// ── admin_me() (mock-first — see AdminApi.adminMe()'s own comment) ─────

export interface AdminSession {
  userId: string;
  fullName: string;
  email: string;
  role: AdminRole;
  status: AdminStatus;
}
