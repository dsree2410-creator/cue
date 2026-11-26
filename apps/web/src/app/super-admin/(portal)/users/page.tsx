import type { Metadata } from "next";
import { adminApi } from "@/lib/api";
import { PortalHeader } from "@/components/portal/shell/PortalHeader";
import { AppUsersTable } from "@/components/portal/users/AppUsersTable";
import { ExportUsersButton } from "@/components/portal/users/ExportUsersButton";

export const metadata: Metadata = {
  title: "App users — Cue Super Admin",
};

const PAGE_SIZE = 20;

interface AppUsersPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function AppUsersPage({ searchParams }: AppUsersPageProps) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  const [{ rows, totalCount }, admin] = await Promise.all([adminApi.listAppUsers(query || undefined, PAGE_SIZE, 0), adminApi.adminMe()]);

  return (
    <>
      {/* D4: exporting the user list (personal data) is Super admin only. */}
      <PortalHeader title="App users" subtitle="Everyone with a Cue account." action={admin?.role === "super_admin" ? <ExportUsersButton /> : undefined} />
      <AppUsersTable rows={rows} totalCount={totalCount} query={query} />
    </>
  );
}
