import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DashboardMetrics, VersionDistributionRow } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  adminApi: { dashboardMetrics: vi.fn(), versionDistribution: vi.fn() },
}));

const metrics: DashboardMetrics = {
  current_release: { version_name: "2.4.0", version_code: 240, release_notes: "Faster obstacle detection.", published_at: "2026-09-12T08:50:00Z" },
  active_users: {
    daily: { current: 100, previous: 96, percent_change: 0.04 },
    weekly: { current: 500, previous: 468, percent_change: 0.07 },
    monthly: { current: 2000, previous: 1795, percent_change: 0.11 },
  },
  downloads: { total: 126, today: 9, month_to_date: 54 },
  computed_at: "2026-09-18T08:50:00Z",
};

const versions: VersionDistributionRow[] = [{ version_code: 240, version_name: "2.4.0", user_count: 4, percent_of_monthly_active: 50 }];

describe("DashboardPage", () => {
  it("renders the current release, metrics, and version distribution", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.dashboardMetrics).mockResolvedValue(metrics);
    vi.mocked(adminApi.versionDistribution).mockResolvedValue(versions);
    const { default: DashboardPage } = await import("./page");

    render(await DashboardPage());

    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    // "2.4.0" legitimately repeats: the current-version card, the
    // distribution legend, and the users-by-version table all show it.
    expect(screen.getAllByText("2.4.0").length).toBeGreaterThan(0);
    expect(screen.getByText("Published 12 Sep 2026")).toBeInTheDocument();
    expect(screen.getByText("126")).toBeInTheDocument();
  });

  it("shows a graceful empty state when no release has ever been published", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.dashboardMetrics).mockResolvedValue({ ...metrics, current_release: null });
    vi.mocked(adminApi.versionDistribution).mockResolvedValue([]);
    const { default: DashboardPage } = await import("./page");

    render(await DashboardPage());

    expect(screen.getByText("No release yet")).toBeInTheDocument();
    expect(screen.getByText("Publish a release to see it here.")).toBeInTheDocument();
  });
});
