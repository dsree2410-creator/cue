import type { Metadata } from "next";
import { adminApi } from "@/lib/api";
import { PortalHeader } from "@/components/portal/shell/PortalHeader";
import { AdminsSummary } from "@/components/portal/admins/AdminsSummary";
import { TeamAccessTable } from "@/components/portal/admins/TeamAccessTable";
import { InviteAdminButton } from "@/components/portal/admins/InviteAdminButton";

export const metadata: Metadata = {
  title: "Admins — Cue Super Admin",
};

export default async function AdminsPage() {
  const [team, admin] = await Promise.all([adminApi.listTeam(), adminApi.adminMe()]);
  const isSuperAdmin = admin?.role === "super_admin";

  return (
    <>
      {/* D4: inviting/suspending/restoring/changing roles is Super admin only. */}
      <PortalHeader title="Admins" subtitle="Who can sign in to this portal and what they can do." action={isSuperAdmin ? <InviteAdminButton /> : undefined} />
      <AdminsSummary counts={team.counts} />
      <TeamAccessTable members={team.members} invites={team.open_invites} currentUserId={admin?.userId} canManage={isSuperAdmin} />
    </>
  );
}
