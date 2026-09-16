// Formatting helpers the design's copy needs (e.g. "38.4 MB") and the
// download link builder for the `cue-<name>-<code>.apk` pattern used
// consistently by admin_release_create_draft (SQL), release-download (Edge
// Function), and the admin portal / website (Phase 3).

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

// D15: releases.cue.app is a placeholder until the domain is confirmed and
// mapped in front of the release-download Edge Function.
export function downloadLinkFor(
  versionName: string,
  versionCode: number,
  host = "releases.cue.app",
): string {
  return `https://${host}/android/${apkFileNameFor(versionName, versionCode)}`;
}
