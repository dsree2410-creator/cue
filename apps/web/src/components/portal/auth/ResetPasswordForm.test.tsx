import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ResetPasswordState } from "@/app/super-admin/(auth)/actions";

const resetPasswordActionMock = vi.fn<(prev: ResetPasswordState, formData: FormData) => Promise<ResetPasswordState>>();

vi.mock("@/app/super-admin/(auth)/actions", () => ({
  resetPasswordAction: (prev: ResetPasswordState, formData: FormData) => resetPasswordActionMock(prev, formData),
}));

describe("ResetPasswordForm", () => {
  it("blocks submission client-side when the passwords don't match", async () => {
    resetPasswordActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { ResetPasswordForm } = await import("./ResetPasswordForm");
    render(<ResetPasswordForm token="abc123" />);

    await user.type(screen.getByLabelText("New password", { exact: true }), "password1");
    await user.type(screen.getByLabelText("Confirm new password"), "password2");
    await user.click(screen.getByRole("button", { name: "Save password" }));

    expect(await screen.findByText("Passwords don't match.")).toBeInTheDocument();
    expect(resetPasswordActionMock).not.toHaveBeenCalled();
  });

  it("submits when the passwords match, including the token as a hidden field", async () => {
    resetPasswordActionMock.mockResolvedValue({});
    const user = userEvent.setup();
    const { ResetPasswordForm } = await import("./ResetPasswordForm");
    const { container } = render(<ResetPasswordForm token="abc123" />);

    await user.type(screen.getByLabelText("New password", { exact: true }), "password1");
    await user.type(screen.getByLabelText("Confirm new password"), "password1");
    await user.click(screen.getByRole("button", { name: "Save password" }));

    expect(resetPasswordActionMock).toHaveBeenCalled();
    expect(container.querySelector('input[name="token"]')).toHaveValue("abc123");
  });
});
