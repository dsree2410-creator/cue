import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AcceptInviteState } from "@/app/super-admin/(auth)/actions";

const acceptInviteActionMock = vi.fn<(prev: AcceptInviteState, formData: FormData) => Promise<AcceptInviteState>>();

vi.mock("@/app/super-admin/(auth)/actions", () => ({
  acceptInviteAction: (prev: AcceptInviteState, formData: FormData) => acceptInviteActionMock(prev, formData),
}));

describe("AcceptInviteForm", () => {
  it("blocks submission client-side when the passwords don't match", async () => {
    acceptInviteActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { AcceptInviteForm } = await import("./AcceptInviteForm");
    render(<AcceptInviteForm token="a-real-token" />);

    await user.type(screen.getByLabelText("New password", { exact: true }), "password1");
    await user.type(screen.getByLabelText("Confirm new password"), "password2");
    await user.click(screen.getByRole("button", { name: "Activate account" }));

    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument();
    expect(acceptInviteActionMock).not.toHaveBeenCalled();
  });

  it("shows the server-returned error for an invalid token", async () => {
    acceptInviteActionMock.mockResolvedValueOnce({ error: "This invite link is invalid or has expired." });
    const user = userEvent.setup();
    const { AcceptInviteForm } = await import("./AcceptInviteForm");
    render(<AcceptInviteForm token="a-stale-token" />);

    await user.type(screen.getByLabelText("New password", { exact: true }), "password1");
    await user.type(screen.getByLabelText("Confirm new password"), "password1");
    await user.click(screen.getByRole("button", { name: "Activate account" }));

    expect(await screen.findByText("This invite link is invalid or has expired.")).toBeInTheDocument();
  });
});
