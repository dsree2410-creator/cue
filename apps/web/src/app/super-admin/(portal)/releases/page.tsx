import type { Metadata } from "next";
import { adminApi } from "@/lib/api";
import { PortalHeader } from "@/components/portal/shell/PortalHeader";
import { ReleaseManagement } from "@/components/portal/releases/ReleaseManagement";
import { AddReleaseButton } from "@/components/portal/releases/AddReleaseButton";

export const metadata: Metadata = {
  title: "Release management — Cue Super Admin",
};

const HISTORY_LIMIT = 50;

export default async function ReleaseManagementPage() {
  const [{ rows }, admin] = await Promise.all([adminApi.listReleases(HISTORY_LIMIT, 0), adminApi.adminMe()]);

  return (
    <>
      {/* D4: both Admin and Super admin can create/upload/publish releases —
          only archive/restore is Super admin only. */}
      <PortalHeader title="Release management" subtitle="Full history, download links and archiving." action={<AddReleaseButton />} />
      <ReleaseManagement rows={rows} canArchive={admin?.role === "super_admin"} />
    </>
  );
}
