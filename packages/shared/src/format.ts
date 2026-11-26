// Formatting helpers the design's copy needs (e.g. "38.4 MB") and the
// download link builder for the `cue-<name>-<code>.apk` pattern used
// consistently by admin_release_create_draft (SQL), release-download (Edge
// Function), and the admin portal / website (Phase 3).
//
// The date/time helpers below are new in Phase 3 (W17 — Asia/Kolkata per
// D12, formats matching the sample data exactly: "12 Sep 2026", "12 Sep
// 2026, 14:20", "Today, 09:12", "Yesterday, 17:40", "—" for never-active).
// Built by hand from Intl.DateTimeFormat's numeric parts rather than its
// own `month: "short"` output — that varies by locale in a way that breaks
// the exact sample format (e.g. en-GB renders September as "Sept", not
// "Sep").

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"] as const;
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const decimals = unitIndex === 0 ? 0 : 1;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

export function apkFileNameFor(versionName: string, versionCode: number): string {
  return `cue-${versionName}-${versionCode}.apk`;
}

export function apkObjectKeyFor(versionName: string, versionCode: number): string {
  return `android/releases/${versionCode}/${apkFileNameFor(versionName, versionCode)}`;
}

// D15: the public download address. 2026-11-26: the website (Netlify)
// serves /android/<file> itself (apps/web/src/app/android/[file]/route.ts,
// in front of the release-download Edge Function), so links point there.
// The placeholder releases.cue.app never existed. The app's updater uses
// this too, so if the site moves to its own domain, change it here AND
// ship an app update before the old address goes away.
export const DOWNLOAD_HOST = "cue-navigation.netlify.app";

export function downloadLinkFor(
  versionName: string,
  versionCode: number,
  host = DOWNLOAD_HOST,
): string {
  return `https://${host}/android/${apkFileNameFor(versionName, versionCode)}`;
}

const KOLKATA_TIME_ZONE = "Asia/Kolkata";
const MONTH_ABBREVIATIONS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

function kolkataParts(date: Date): { year: string; month: string; day: string; hour: string; minute: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: KOLKATA_TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  // "24" from hour12:false at midnight is normalized to "00" (Node's ICU
  // returns "24" there, not "00" — every other renderer expects "00").
  const hour = get("hour");
  return { year: get("year"), month: get("month"), day: get("day"), hour: hour === "24" ? "00" : hour, minute: get("minute") };
}

function kolkataDateKey(date: Date): string {
  const { year, month, day } = kolkataParts(date);
  return `${year}-${month.padStart(2, "0")}-${day}`;
}

/** "12 Sep 2026" (Asia/Kolkata). */
export function formatDate(iso: string): string {
  const { year, month, day } = kolkataParts(new Date(iso));
  return `${day} ${MONTH_ABBREVIATIONS[Number(month) - 1]} ${year}`;
}

/** "14:20" (Asia/Kolkata, 24-hour). */
export function formatTime(iso: string): string {
  const { hour, minute } = kolkataParts(new Date(iso));
  return `${hour}:${minute}`;
}

/** "12 Sep 2026, 14:20" — release publish timestamps, always full date +
 * time regardless of how recent (unlike formatRelativeDay below). */
export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

/** "Today, 09:12" / "Yesterday, 17:40" / "12 Sep 2026" (date only once
 * older than yesterday) / "—" for null (never active). Matches the design
 * sample data's "last active" columns exactly. `now` is injectable for
 * tests; defaults to the real current time. */
export function formatRelativeDay(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "—";
  const date = new Date(iso);
  const dateKey = kolkataDateKey(date);
  const todayKey = kolkataDateKey(now);
  const yesterdayKey = kolkataDateKey(new Date(now.getTime() - 86_400_000));
  if (dateKey === todayKey) return `Today, ${formatTime(iso)}`;
  if (dateKey === yesterdayKey) return `Yesterday, ${formatTime(iso)}`;
  return formatDate(iso);
}

/** "18,406" — thousands-grouped integer. */
export function formatCount(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

/** "1–15 Sep 2026" — the 1st of `iso`'s Kolkata calendar month through
 * `iso`'s own day, for the dashboard's "downloads this month" caption
 * (Task 41). Day-of-month is never zero-padded here, unlike formatDate. */
export function formatMonthToDateRange(iso: string): string {
  const { year, month, day } = kolkataParts(new Date(iso));
  const monthName = MONTH_ABBREVIATIONS[Number(month) - 1];
  return `1–${Number(day)} ${monthName} ${year}`;
}
