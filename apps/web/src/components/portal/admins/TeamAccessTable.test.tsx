import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OpenInvite, TeamMember } from "@/lib/api";
import type { ResendInviteState, UpdateMemberState } from "@/app/super-admin/(portal)/admins/actions";

const resendInviteActionMock = vi.fn<(inviteId: string) => Promise<ResendInviteState>>();
const updateMemberActionMock = vi.fn<(userId: string, action: string) => Promise<UpdateMemberState>>();

vi.mock("@/app/super-admin/(portal)/admins/actions", () => ({
  resendInviteAction: (inviteId: string) => resendInviteActionMock(inviteId),
  updateMemberAction: (userId: string, action: string) => updateMemberActionMock(userId, action),
}));

const members: TeamMember[] = [
  { user_id: "u-amara", full_name: "Amara Dias", email: "amara@cue.app", role: "super_admin", status: "active", last_active_at: "2026-09-18T00:02:00Z" },
  { user_id: "u-shani", full_name: "Shani Peiris", email: "shani@cue.app", role: "admin", status: "active", last_active_at: "2026-09-14T00:00:00Z" },
  { user_id: "u-hasini", full_name: "Hasini Silva", email: "hasini@cue.app", role: "admin", status: "suspended", last_active_at: "2026-08-31T00:00:00Z" },
];

const invites: OpenInvite[] = [{ id: "invite-nadia", full_name: "Nadia Perera", email: "nadia@cue.app", role: "admin", expires_at: "2026-09-25T00:00:00Z", last_sent_at: null }];

beforeEach(() => {
  resendInviteActionMock.mockReset();
  updateMemberActionMock.mockReset();
});

describe("TeamAccessTable", () => {
  it("renders every member and invite row", async () => {
    const { TeamAccessTable } = await import("./TeamAccessTable");
    render(<TeamAccessTable members={members} invites={invites} currentUserId="u-amara" canManage={true} />);

    expect(screen.getByText("Amara Dias")).toBeInTheDocument();
    expect(screen.getByText("Shani Peiris")).toBeInTheDocument();
    expect(screen.getByText("Hasini Silva")).toBeInTheDocument();
    expect(screen.getByText("Nadia Perera")).toBeInTheDocument();
  });

  it("hides the Action column entirely when canManage is false", async () => {
    const { TeamAccessTable } = await import("./TeamAccessTable");
    render(<TeamAccessTable members={members} invites={invites} currentUserId="u-amara" canManage={false} />);

    expect(screen.queryByText("Action")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Suspend|Restore|Resend/ })).not.toBeInTheDocument();
  });

  it("never renders a Suspend action on the signed-in admin's own row", async () => {
    const { TeamAccessTable } = await import("./TeamAccessTable");
    render(<TeamAccessTable members={members} invites={invites} currentUserId="u-amara" canManage={true} />);

    const ownRow = screen.getByText("Amara Dias").closest("tr")!;
    expect(within(ownRow).queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows Restore access for a suspended member and calls the action directly (no confirmation)", async () => {
    updateMemberActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { TeamAccessTable } = await import("./TeamAccessTable");
    render(<TeamAccessTable members={members} invites={invites} currentUserId="u-amara" canManage={true} />);

    const row = screen.getByText("Hasini Silva").closest("tr")!;
    await user.click(within(row).getByRole("button", { name: "Restore access" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(updateMemberActionMock).toHaveBeenCalledWith("u-hasini", "restore");
  });

  it("requires confirmation before suspending an active admin, naming them", async () => {
    const user = userEvent.setup();
    const { TeamAccessTable } = await import("./TeamAccessTable");
    render(<TeamAccessTable members={members} invites={invites} currentUserId="u-amara" canManage={true} />);

    const row = screen.getByText("Shani Peiris").closest("tr")!;
    await user.click(within(row).getByRole("button", { name: "Suspend" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Shani Peiris will be signed out immediately/)).toBeInTheDocument();
    expect(updateMemberActionMock).not.toHaveBeenCalled();
  });

  it("only calls the action after confirming the suspend dialog", async () => {
    updateMemberActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { TeamAccessTable } = await import("./TeamAccessTable");
    render(<TeamAccessTable members={members} invites={invites} currentUserId="u-amara" canManage={true} />);

    const row = screen.getByText("Shani Peiris").closest("tr")!;
    await user.click(within(row).getByRole("button", { name: "Suspend" }));
    await user.click(screen.getByRole("button", { name: "Suspend admin" }));

    expect(updateMemberActionMock).toHaveBeenCalledWith("u-shani", "suspend");
  });

  it("flips 'Resend invite' to 'Invite resent' transiently", async () => {
    resendInviteActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { TeamAccessTable } = await import("./TeamAccessTable");
    render(<TeamAccessTable members={members} invites={invites} currentUserId="u-amara" canManage={true} />);

    await user.click(screen.getByRole("button", { name: "Resend invite" }));

    expect(await screen.findByRole("button", { name: "Invite resent" })).toBeInTheDocument();
    expect(resendInviteActionMock).toHaveBeenCalledWith("invite-nadia");
  });
});
