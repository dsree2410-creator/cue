import type { Metadata } from "next";
import { formatCount, formatDate, formatMonthToDateRange, formatTime } from "@cue/shared";
import { adminApi } from "@/lib/api";
import { PortalHeader } from "@/components/portal/shell/PortalHeader";
import { MetricCard } from "@/components/portal/dashboard/MetricCard";
import { ActiveUsersCard } from "@/components/portal/dashboard/ActiveUsersCard";
import { VersionDistribution } from "@/components/portal/dashboard/VersionDistribution";
import { UsersByVersionTable } from "@/components/portal/dashboard/UsersByVersionTable";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Dashboard — Cue Super Admin",
};

/** Ported from Cue Admin Portal.dc.html's `isDash` content. The "Sample
 * data" pill next to the page title is dropped (PortalHeader's own
 * comment) as prototype-tool chrome, not something a real dashboard shows
 * its own signed-in users. */
export default async function DashboardPage() {
  const [metrics, versions] = await Promise.all([adminApi.dashboardMetrics(), adminApi.versionDistribution()]);
  const { current_release, active_users, downloads, computed_at } = metrics;

  return (
    <div className={styles.wrap}>
      <PortalHeader title="Dashboard" subtitle="Adoption and release health at a glance." />

      <div className={styles.metrics}>
        <MetricCard
          tone="brand"
          label="Current version"
          value={current_release ? current_release.version_name : "No release yet"}
          caption={current_release ? current_release.release_notes : "Publish a release to see it here."}
        />
        <MetricCard
          label="Version code"
          value={current_release ? current_release.version_code : "—"}
          caption={current_release ? `Published ${formatDate(current_release.published_at)}` : undefined}
        />
        <ActiveUsersCard activeUsers={active_users} />
        <MetricCard label="Total downloads" value={formatCount(downloads.total)} caption="All-time" />
        <MetricCard label="Downloads today" value={formatCount(downloads.today)} caption={`Updated ${formatTime(computed_at)}`} />
        <MetricCard label="Downloads this month" value={formatCount(downloads.month_to_date)} caption={formatMonthToDateRange(computed_at)} />
      </div>

      <div className={styles.charts}>
        <VersionDistribution rows={versions} />
        <UsersByVersionTable rows={versions} />
      </div>
    </div>
  );
}
