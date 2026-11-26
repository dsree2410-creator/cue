import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AdminSession, TeamListResponse } from "@/lib/api";

vi.mock("@/lib/api", () => ({
  adminApi: { listTeam: vi.fn(), adminMe: vi.fn() },
}));

const team: TeamListResponse = {
  members: [{ user_id: "u-amara", full_name: "Amara Dias", email: "amara@cue.app", role: "super_admin", status: "active", last_active_at: null }],
  open_invites: [],
  counts: { super_admins: 1, admins: 0, pending_invites: 0 },
};

const superAdmin: AdminSession = { userId: "u-amara", fullName: "Amara Dias", email: "amara@cue.app", role: "super_admin", status: "active" };
const admin: AdminSession = { userId: "u-dilan", fullName: "Dilan Rathnayake", email: "dilan@cue.app", role: "admin", status: "active" };

describe("AdminsPage", () => {
  it("shows the Invite admin button for a super admin", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.listTeam).mockResolvedValue(team);
    vi.mocked(adminApi.adminMe).mockResolvedValue(superAdmin);
    const { default: AdminsPage } = await import("./page");

    render(await AdminsPage());

    expect(screen.getByRole("button", { name: "Invite admin" })).toBeInTheDocument();
    expect(screen.getByText("Amara Dias")).toBeInTheDocument();
  });

  it("hides the Invite admin button and management actions for a regular admin", async () => {
    const { adminApi } = await import("@/lib/api");
    vi.mocked(adminApi.listTeam).mockResolvedValue(team);
    vi.mocked(adminApi.adminMe).mockResolvedValue(admin);
    const { default: AdminsPage } = await import("./page");

    render(await AdminsPage());

    expect(screen.queryByRole("button", { name: "Invite admin" })).not.toBeInTheDocument();
    expect(screen.queryByText("Action")).not.toBeInTheDocument();
  });
});
