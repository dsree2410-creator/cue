import type { Metadata } from "next";
import { PortalHeader } from "@/components/portal/shell/PortalHeader";

export const metadata: Metadata = {
  title: "Dashboard — Cue Super Admin",
};

// Scaffolding placeholder — the real dashboard content (metrics cards,
// version distribution, users-by-version table) lands in Task 41. This
// exists so Task 40's authorization gate + shell has somewhere real to
// land after sign-in.
export default function DashboardPage() {
  return <PortalHeader title="Dashboard" subtitle="Adoption and release health at a glance." />;
}
