import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ForgotPasswordState } from "@/app/super-admin/(auth)/actions";

const forgotPasswordActionMock = vi.fn<(prev: ForgotPasswordState, formData: FormData) => Promise<ForgotPasswordState>>();
const pushMock = vi.fn();

vi.mock("@/app/super-admin/(auth)/actions", () => ({
  forgotPasswordAction: (prev: ForgotPasswordState, formData: FormData) => forgotPasswordActionMock(prev, formData),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe("ForgotPasswordForm", () => {
  it("shows the 'Reset link sent' confirmation after submitting", async () => {
    forgotPasswordActionMock.mockResolvedValueOnce({ sent: true });
    const user = userEvent.setup();
    const { ForgotPasswordForm } = await import("./ForgotPasswordForm");
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Work email"), "amara@cue.app");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByText("Reset link sent")).toBeInTheDocument();
  });

  it("navigates back to sign in", async () => {
    const user = userEvent.setup();
    const { ForgotPasswordForm } = await import("./ForgotPasswordForm");
    render(<ForgotPasswordForm />);

    await user.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(pushMock).toHaveBeenCalledWith("/super-admin/login");
  });
});
