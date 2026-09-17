// The exact same sample dataset as supabase/seed.sql (Section 1, "LOCAL
// DEVELOPMENT ONLY") — same names, emails, release history — so a portal
// screen looks identical whether it's driven by this mock or, once real
// credentials exist, a dev Supabase project reset with that seed file. The
// shared dev password is the same too: "cue-dev-password-only".
import type { AdminRole, AdminStatus, DownloadSource, ReleaseState } from "../contracts";

export const MOCK_PASSWORD = "cue-dev-password-only";

export interface MockAdminRecord {
  userId: string;
  fullName: string;
  email: string;
  role: AdminRole;
  status: AdminStatus;
  lastActiveAt: string | null;
  invitedBy: string | null;
  createdAt: string;
}

export interface MockInviteRecord {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  token: string;
  expiresAt: string;
  lastSentAt: string | null;
  invitedBy: string;
  createdAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
}

export interface MockReleaseRecord {
  id: string;
  versionName: string;
  versionCode: number;
  releaseNotes: string;
  isMandatory: boolean;
  state: ReleaseState;
  createdBy: string;
  apkObjectKey: string | null;
  apkFileName: string | null;
  apkSizeBytes: number | null;
  apkSha256: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  archivedBy: string | null;
  archivedAt: string | null;
  createdAt: string;
}

export interface MockAppUserRecord {
  userId: string;
  fullName: string;
  email: string;
  createdAt: string;
  lastActiveAt: string | null;
  lastAppVersionCode: number | null;
  lastAppVersionName: string | null;
}

export interface MockActivityDay {
  userId: string;
  activityDate: string; // YYYY-MM-DD
  appVersionCode: number;
  appVersionName: string;
}

export interface MockDownloadRow {
  releaseId: string;
  source: DownloadSource;
  createdAt: string;
}

export interface MockAuditRow {
  actorUserId: string;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3_600_000).toISOString();
}
function daysAgo(d: number): string {
  return new Date(Date.now() - d * 86_400_000).toISOString();
}
function minutesFromNow(m: number): string {
  return new Date(Date.now() + m * 60_000).toISOString();
}
function isoDateDaysAgo(d: number): string {
  return new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10);
}

const AMARA = "admin-amara";
const RAVIN = "admin-ravin";
const SHANI = "admin-shani";
const DILAN = "admin-dilan";
const HASINI = "admin-hasini";

const U1 = "user-tharindu";
const U2 = "user-ishara";
const U3 = "user-menaka";
const U4 = "user-sanjaya";
const U5 = "user-nethmi";
const U6 = "user-kasun";
const U7 = "user-dulmini";
const U8 = "user-pasindu";

const R201 = "release-201";
const R210 = "release-210";
const R220 = "release-220";
const R230 = "release-230";
const R231 = "release-231";
const R240 = "release-240";

export function buildAdmins(): MockAdminRecord[] {
  return [
    { userId: AMARA, fullName: "Amara Dias", email: "amara@cue.app", role: "super_admin", status: "active", lastActiveAt: hoursAgo(2), invitedBy: null, createdAt: daysAgo(400) },
    { userId: RAVIN, fullName: "Ravin Fernando", email: "ravin@cue.app", role: "super_admin", status: "active", lastActiveAt: daysAgo(1), invitedBy: AMARA, createdAt: daysAgo(380) },
    { userId: SHANI, fullName: "Shani Peiris", email: "shani@cue.app", role: "admin", status: "active", lastActiveAt: daysAgo(4), invitedBy: AMARA, createdAt: daysAgo(90) },
    { userId: DILAN, fullName: "Dilan Rathnayake", email: "dilan@cue.app", role: "admin", status: "active", lastActiveAt: daysAgo(8), invitedBy: AMARA, createdAt: daysAgo(60) },
    { userId: HASINI, fullName: "Hasini Silva", email: "hasini@cue.app", role: "admin", status: "suspended", lastActiveAt: daysAgo(18), invitedBy: RAVIN, createdAt: daysAgo(45) },
  ];
}

export function buildInvites(): MockInviteRecord[] {
  return [
    {
      id: "invite-nadia",
      email: "nadia@cue.app",
      fullName: "Nadia Perera",
      role: "admin",
      // >=32 chars to match supabase/seed.sql (adminAcceptInviteInputSchema
      // requires that of a real token — a shorter seed value couldn't be
      // used through the real accept-invite flow at all).
      token: "seed-invite-not-a-real-token-do-not-use",
      expiresAt: minutesFromNow(7 * 24 * 60),
      lastSentAt: daysAgo(1),
      invitedBy: AMARA,
      createdAt: daysAgo(1),
      acceptedAt: null,
      revokedAt: null,
    },
  ];
}

export function buildReleases(): MockReleaseRecord[] {
  return [
    {
      id: R201,
      versionName: "2.0.1",
      versionCode: 201,
      releaseNotes: "Crash fix on Android 12 devices.",
      isMandatory: true,
      state: "archived",
      createdBy: AMARA,
      apkObjectKey: "android/releases/201/cue-2.0.1-201.apk",
      apkFileName: "cue-2.0.1-201.apk",
      apkSizeBytes: 36808704,
      apkSha256: "a".repeat(64),
      publishedBy: AMARA,
      publishedAt: "2026-06-14T08:30:00.000Z",
      archivedBy: RAVIN,
      archivedAt: "2026-08-01T00:00:00.000Z",
      createdAt: "2026-06-14T08:00:00.000Z",
    },
    {
      id: R210,
      versionName: "2.1.0",
      versionCode: 210,
      releaseNotes: "Battery use reduced during continuous guiding.",
      isMandatory: false,
      state: "archived",
      createdBy: AMARA,
      apkObjectKey: "android/releases/210/cue-2.1.0-210.apk",
      apkFileName: "cue-2.1.0-210.apk",
      apkSizeBytes: 37539020,
      apkSha256: "b".repeat(64),
      publishedBy: AMARA,
      publishedAt: "2026-06-30T11:50:00.000Z",
      archivedBy: RAVIN,
      archivedAt: "2026-08-15T00:00:00.000Z",
      createdAt: "2026-06-30T11:30:00.000Z",
    },
    {
      id: R220,
      versionName: "2.2.0",
      versionCode: 220,
      releaseNotes: "Saved places and route history.",
      isMandatory: false,
      state: "published",
      createdBy: RAVIN,
      apkObjectKey: "android/releases/220/cue-2.2.0-220.apk",
      apkFileName: "cue-2.2.0-220.apk",
      apkSizeBytes: 37958451,
      apkSha256: "c".repeat(64),
      publishedBy: RAVIN,
      publishedAt: "2026-07-21T09:15:00.000Z",
      archivedBy: null,
      archivedAt: null,
      createdAt: "2026-07-21T09:00:00.000Z",
    },
    {
      id: R230,
      versionName: "2.3.0",
      versionCode: 230,
      releaseNotes: "Adds currency recognition for 100 and 500 notes.",
      isMandatory: false,
      state: "published",
      createdBy: AMARA,
      apkObjectKey: "android/releases/230/cue-2.3.0-230.apk",
      apkFileName: "cue-2.3.0-230.apk",
      apkSizeBytes: 39430963,
      apkSha256: "d".repeat(64),
      publishedBy: AMARA,
      publishedAt: "2026-08-09T16:42:00.000Z",
      archivedBy: null,
      archivedAt: null,
      createdAt: "2026-08-09T16:20:00.000Z",
    },
    {
      id: R231,
      versionName: "2.3.1",
      versionCode: 231,
      releaseNotes: "Fixes repeated alerts when standing still.",
      isMandatory: true,
      state: "published",
      createdBy: AMARA,
      apkObjectKey: "android/releases/231/cue-2.3.1-231.apk",
      apkFileName: "cue-2.3.1-231.apk",
      apkSizeBytes: 39745536,
      apkSha256: "e".repeat(64),
      publishedBy: AMARA,
      publishedAt: "2026-08-28T10:05:00.000Z",
      archivedBy: null,
      archivedAt: null,
      createdAt: "2026-08-28T09:45:00.000Z",
    },
    {
      // Live (D1: exactly one release is ever really "live" — derived from
      // the highest version_code among published rows, never a stored flag).
      id: R240,
      versionName: "2.4.0",
      versionCode: 240,
      releaseNotes: "Faster obstacle detection and clearer voice alerts.",
      isMandatory: false,
      state: "published",
      createdBy: RAVIN,
      apkObjectKey: "android/releases/240/cue-2.4.0-240.apk",
      apkFileName: "cue-2.4.0-240.apk",
      apkSizeBytes: 40265318,
      apkSha256: "f".repeat(64),
      publishedBy: RAVIN,
      publishedAt: "2026-09-12T14:20:00.000Z",
      archivedBy: null,
      archivedAt: null,
      createdAt: "2026-09-12T14:00:00.000Z",
    },
  ];
}

export function buildAppUsers(): MockAppUserRecord[] {
  return [
    { userId: U1, fullName: "Tharindu Jayasuriya", email: "tharindu.j@gmail.com", createdAt: isoDateDaysAgo(15) + "T00:00:00.000Z", lastActiveAt: hoursAgo(0), lastAppVersionCode: 240, lastAppVersionName: "2.4.0" },
    { userId: U2, fullName: "Ishara Weerasinghe", email: "ishara.w@gmail.com", createdAt: isoDateDaysAgo(20) + "T00:00:00.000Z", lastActiveAt: hoursAgo(1.5), lastAppVersionCode: 240, lastAppVersionName: "2.4.0" },
    { userId: U3, fullName: "Menaka Gunawardena", email: "menaka.g@outlook.com", createdAt: isoDateDaysAgo(27) + "T00:00:00.000Z", lastActiveAt: daysAgo(1), lastAppVersionCode: 240, lastAppVersionName: "2.4.0" },
    { userId: U4, fullName: "Sanjaya Herath", email: "sanjaya.herath@gmail.com", createdAt: isoDateDaysAgo(34) + "T00:00:00.000Z", lastActiveAt: daysAgo(1), lastAppVersionCode: 231, lastAppVersionName: "2.3.1" },
    { userId: U5, fullName: "Nethmi Wickramasinghe", email: "nethmi.w@gmail.com", createdAt: isoDateDaysAgo(39) + "T00:00:00.000Z", lastActiveAt: daysAgo(3), lastAppVersionCode: 231, lastAppVersionName: "2.3.1" },
    { userId: U6, fullName: "Kasun Bandara", email: "kasun.bandara@yahoo.com", createdAt: isoDateDaysAgo(48) + "T00:00:00.000Z", lastActiveAt: daysAgo(4), lastAppVersionCode: 240, lastAppVersionName: "2.4.0" },
    { userId: U7, fullName: "Dulmini Rajapaksa", email: "dulmini.r@gmail.com", createdAt: isoDateDaysAgo(56) + "T00:00:00.000Z", lastActiveAt: daysAgo(6), lastAppVersionCode: 230, lastAppVersionName: "2.3.0" },
    { userId: U8, fullName: "Pasindu Alwis", email: "pasindu.alwis@gmail.com", createdAt: isoDateDaysAgo(61) + "T00:00:00.000Z", lastActiveAt: daysAgo(12), lastAppVersionCode: 220, lastAppVersionName: "2.2.0" },
  ];
}

/** Mirrors seed.sql's `generate_series(current_date - 6, current_date)` —
 * 7 days of activity per user, so admin_dashboard_metrics' daily/weekly/
 * monthly windows and admin_version_distribution's 30-day window both have
 * something non-trivial to compute over. */
export function buildActivityDays(): MockActivityDay[] {
  const users: Array<[string, number, string]> = [
    [U1, 240, "2.4.0"],
    [U2, 240, "2.4.0"],
    [U3, 240, "2.4.0"],
    [U4, 231, "2.3.1"],
    [U5, 231, "2.3.1"],
    [U6, 240, "2.4.0"],
    [U7, 230, "2.3.0"],
    [U8, 220, "2.2.0"],
  ];
  const rows: MockActivityDay[] = [];
  for (const [userId, code, name] of users) {
    for (let d = 0; d <= 6; d++) {
      rows.push({ userId, activityDate: isoDateDaysAgo(d), appVersionCode: code, appVersionName: name });
    }
  }
  return rows;
}

/** A handful of deterministic download rows spread over the last 40 days
 * across sources — seed.sql randomizes this; the mock doesn't need to, it
 * just needs enough rows for the metrics queries to return something. */
export function buildDownloads(): MockDownloadRow[] {
  const releases = [R240, R231, R230];
  const sources: DownloadSource[] = ["website", "in_app", "admin_link"];
  const rows: MockDownloadRow[] = [];
  for (const releaseId of releases) {
    for (let n = 0; n < 40; n += 3) {
      for (const source of sources) {
        rows.push({ releaseId, source, createdAt: daysAgo(n) });
      }
    }
  }
  return rows;
}

export function buildAuditLog(): MockAuditRow[] {
  return [];
}
