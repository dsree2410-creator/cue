import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InviteAdminState } from "@/app/super-admin/(portal)/admins/actions";

const createInviteActionMock = vi.fn<(prev: InviteAdminState, formData: FormData) => Promise<InviteAdminState>>();

vi.mock("@/app/super-admin/(portal)/admins/actions", () => ({
  createInviteAction: (prev: InviteAdminState, formData: FormData) => createInviteActionMock(prev, formData),
}));

beforeEach(() => {
  createInviteActionMock.mockReset();
});

describe("InviteAdminModal", () => {
  it("defaults to the Admin role card selected and 'send now' switch on", async () => {
    const { InviteAdminModal } = await import("./InviteAdminModal");
    render(<InviteAdminModal onClose={vi.fn()} />);

    expect(screen.getByRole("button", { name: /^Admin/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Super admin/ })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("switch", { name: /Send invite email now/ })).toBeChecked();
  });

  it("switches the selected role card on click", async () => {
    const user = userEvent.setup();
    const { InviteAdminModal } = await import("./InviteAdminModal");
    render(<InviteAdminModal onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /^Super admin/ }));

    expect(screen.getByRole("button", { name: /^Super admin/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Admin/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows the server-returned error after a failed submission", async () => {
    createInviteActionMock.mockResolvedValueOnce({ error: "This email already belongs to a Cue app account." });
    const user = userEvent.setup();
    const { InviteAdminModal } = await import("./InviteAdminModal");
    render(<InviteAdminModal onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Full name"), "Test Person");
    await user.type(screen.getByLabelText("Work email"), "test@cue.app");
    await user.click(screen.getByRole("button", { name: "Send invite" }));

    expect(await screen.findByText("This email already belongs to a Cue app account.")).toBeInTheDocument();
  });

  it("calls onClose once the action reports success", async () => {
    createInviteActionMock.mockResolvedValueOnce({ success: true });
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { InviteAdminModal } = await import("./InviteAdminModal");
    render(<InviteAdminModal onClose={onClose} />);

    await user.type(screen.getByLabelText("Full name"), "Test Person");
    await user.type(screen.getByLabelText("Work email"), "test@cue.app");
    await user.click(screen.getByRole("button", { name: "Send invite" }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});
