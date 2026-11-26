import type { Metadata } from "next";
import { adminApi } from "@/lib/api";
import { PortalHeader } from "@/components/portal/shell/PortalHeader";
import { RecentReleasesTable } from "@/components/portal/releases/RecentReleasesTable";

export const metadata: Metadata = {
  title: "Recent releases — Cue Super Admin",
};

const RECENT_LIMIT = 6;

export default async function RecentReleasesPage() {
  const { rows } = await adminApi.listReleases(RECENT_LIMIT, 0);

  return (
    <>
      <PortalHeader title="Recent releases" subtitle="The last builds pushed to Android users." />
      <RecentReleasesTable rows={rows} />
    </>
  );
}
