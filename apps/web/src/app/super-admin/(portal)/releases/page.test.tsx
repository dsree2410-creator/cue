import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AdminSession, PagedResult, ReleaseListRow } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  adminApi: { listReleases: vi.fn(), adminMe: vi.fn() },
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

const superAdmin: AdminSession = { userId: "u1", fullName: "Amara Dias", email: "amara@cue.app", role: "super_admin", status: "active" };
const admin: AdminSession = { ...superAdmin, role: "admin" };

describe("ReleaseManagementPage", () => {
  it("shows the Action column for a super admin", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.listReleases).mockResolvedValue(result);
    vi.mocked(adminApi.adminMe).mockResolvedValue(superAdmin);
    const { default: ReleaseManagementPage } = await import("./page");

    render(await ReleaseManagementPage());

    expect(adminApi.listReleases).toHaveBeenCalledWith(50, 0);
    expect(screen.getByText("Action")).toBeInTheDocument();
  });

  it("hides the Action column for a regular admin", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.listReleases).mockResolvedValue(result);
    vi.mocked(adminApi.adminMe).mockResolvedValue(admin);
    const { default: ReleaseManagementPage } = await import("./page");

    render(await ReleaseManagementPage());

    expect(screen.queryByText("Action")).not.toBeInTheDocument();
  });
});
