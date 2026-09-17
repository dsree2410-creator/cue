import type { Metadata } from "next";
import { adminApi } from "@/lib/api";
import { PortalHeader } from "@/components/portal/shell/PortalHeader";
import { ReleaseManagement } from "@/components/portal/releases/ReleaseManagement";

export const metadata: Metadata = {
  title: "Release management — Cue Super Admin",
};

const HISTORY_LIMIT = 50;

export default async function ReleaseManagementPage() {
  const [{ rows }, admin] = await Promise.all([adminApi.listReleases(HISTORY_LIMIT, 0), adminApi.adminMe()]);

  return (
    <>
      <PortalHeader title="Release management" subtitle="Full history, download links and archiving." />
      <ReleaseManagement rows={rows} canArchive={admin?.role === "super_admin"} />
    </>
  );
}
