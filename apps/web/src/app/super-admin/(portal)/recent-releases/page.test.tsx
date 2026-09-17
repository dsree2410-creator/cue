import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PagedResult, ReleaseListRow } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  adminApi: { listReleases: vi.fn() },
}));

const result: PagedResult<ReleaseListRow> = {
  rows: [
    {
      id: "r1",
      version_name: "2.4.0",
      version_code: 240,
      release_notes: "Faster obstacle detection.",
      is_mandatory: false,
      apk_file_name: "cue-2.4.0-240.apk",
      apk_size_bytes: 38.4 * 1024 * 1024,
      state: "published",
      display_status: "live",
      published_at: "2026-09-12T08:50:00Z",
      archived_at: null,
      download_count: 4812,
      total_count: 1,
    },
  ],
  totalCount: 1,
};

describe("RecentReleasesPage", () => {
  it("fetches the 6 most recent releases and renders them", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.listReleases).mockResolvedValue(result);
    const { default: RecentReleasesPage } = await import("./page");

    render(await RecentReleasesPage());

    expect(adminApi.listReleases).toHaveBeenCalledWith(6, 0);
    // "Recent releases" appears twice legitimately: PortalHeader's <h1>
    // page title and RecentReleasesTable's own <h2> card heading.
    expect(screen.getByRole("heading", { level: 1, name: "Recent releases" })).toBeInTheDocument();
    expect(screen.getByText("2.4.0")).toBeInTheDocument();
  });
});
