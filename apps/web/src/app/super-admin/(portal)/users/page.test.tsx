import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AdminSession, AppUserRow, PagedResult } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  adminApi: { listAppUsers: vi.fn(), adminMe: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/super-admin/users",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const result: PagedResult<AppUserRow> = {
  rows: [
    { user_id: "u1", full_name: "Tharindu Jayasuriya", email: "tharindu.j@gmail.com", last_app_version_name: "2.4.0", joined_at: "2026-09-02T00:00:00Z", last_active_at: null },
  ],
  totalCount: 1,
};

const superAdmin: AdminSession = { userId: "u1", fullName: "Amara Dias", email: "amara@cue.app", role: "super_admin", status: "active" };
const admin: AdminSession = { ...superAdmin, role: "admin" };

describe("AppUsersPage", () => {
  it("shows the Export button for a super admin and passes the search query through", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.listAppUsers).mockResolvedValue(result);
    vi.mocked(adminApi.adminMe).mockResolvedValue(superAdmin);
    const { default: AppUsersPage } = await import("./page");

    render(await AppUsersPage({ searchParams: Promise.resolve({ q: "tharindu" }) }));

    expect(adminApi.listAppUsers).toHaveBeenCalledWith("tharindu", 20, 0);
    expect(screen.getByRole("button", { name: "Export user list" })).toBeInTheDocument();
  });

  it("hides the Export button for a regular admin", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.listAppUsers).mockResolvedValue(result);
    vi.mocked(adminApi.adminMe).mockResolvedValue(admin);
    const { default: AppUsersPage } = await import("./page");

    render(await AppUsersPage({ searchParams: Promise.resolve({}) }));

    expect(adminApi.listAppUsers).toHaveBeenCalledWith(undefined, 20, 0);
    expect(screen.queryByRole("button", { name: "Export user list" })).not.toBeInTheDocument();
  });
});
