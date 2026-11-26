// Pure TypeScript mirror of D3's update-availability rule, implemented
// identically to the SQL in supabase/migrations/20260101000008_rpcs.sql
// (public.get_app_update_status). Tested with the same cases as the pgTAP
// suite (supabase/tests/006_update_status.sql) in update.test.ts so the two
// implementations can never silently disagree.

export interface ReleaseForUpdateCheck {
  versionCode: number;
  isMandatory: boolean;
  state: "draft" | "published" | "archived";
}

export interface UpdateStatus {
  updateAvailable: boolean;
  updateRequired: boolean;
  latest: ReleaseForUpdateCheck | null;
}

export function evaluateUpdate(
  installedVersionCode: number,
  releases: ReleaseForUpdateCheck[],
): UpdateStatus {
  const published = releases.filter((r) => r.state === "published");

  if (published.length === 0) {
    return { updateAvailable: false, updateRequired: false, latest: null };
  }

  const current = published.reduce((max, r) => (r.versionCode > max.versionCode ? r : max));

  const mandatoryPending = published.some(
    (r) => r.versionCode > installedVersionCode && r.isMandatory,
  );

  const updateAvailable = current.versionCode > installedVersionCode;
  const updateRequired = (updateAvailable && current.isMandatory) || mandatoryPending;

  return { updateAvailable, updateRequired, latest: current };
}
