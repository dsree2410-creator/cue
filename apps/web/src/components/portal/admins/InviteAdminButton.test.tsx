import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/super-admin/(portal)/admins/actions", () => ({
  createInviteAction: vi.fn().mockResolvedValue({}),
}));

describe("InviteAdminButton", () => {
  it("opens the modal on click and closes it via Cancel", async () => {
    const user = userEvent.setup();
    const { InviteAdminButton } = await import("./InviteAdminButton");
    render(<InviteAdminButton />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Invite admin" }));
    expect(screen.getByRole("dialog", { name: "Invite an admin" })).toBeInTheDocument();

    await user.click(screen.getByText("Cancel"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
