import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ForgotPasswordState, VerifyRecoveryCodeState } from "@/app/super-admin/(auth)/actions";

const forgotPasswordActionMock = vi.fn<(prev: ForgotPasswordState, formData: FormData) => Promise<ForgotPasswordState>>();
const verifyRecoveryCodeActionMock = vi.fn<(prev: VerifyRecoveryCodeState, formData: FormData) => Promise<VerifyRecoveryCodeState>>();
const pushMock = vi.fn();

vi.mock("@/app/super-admin/(auth)/actions", () => ({
  forgotPasswordAction: (prev: ForgotPasswordState, formData: FormData) => forgotPasswordActionMock(prev, formData),
  verifyRecoveryCodeAction: (prev: VerifyRecoveryCodeState, formData: FormData) => verifyRecoveryCodeActionMock(prev, formData),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe("ForgotPasswordForm", () => {
  it("asks for the emailed code after sending, and submits it with the email", async () => {
    forgotPasswordActionMock.mockResolvedValueOnce({ sent: true });
    verifyRecoveryCodeActionMock.mockResolvedValueOnce({ error: "That code is incorrect or has expired." });
    const user = userEvent.setup();
    const { ForgotPasswordForm } = await import("./ForgotPasswordForm");
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Work email"), "amara@cue.app");
    await user.click(screen.getByRole("button", { name: "Send code" }));

    expect(await screen.findByRole("heading", { name: "Enter your code" })).toBeInTheDocument();
    expect(screen.getByText(/amara@cue\.app/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Code"), "123456");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    const sent = verifyRecoveryCodeActionMock.mock.calls[0]![1];
    expect(sent.get("email")).toBe("amara@cue.app");
    expect(sent.get("code")).toBe("123456");
    expect(await screen.findByText("That code is incorrect or has expired.")).toBeInTheDocument();
  });

  it("goes back to the email step to send a new code", async () => {
    forgotPasswordActionMock.mockResolvedValueOnce({ sent: true });
    const user = userEvent.setup();
    const { ForgotPasswordForm } = await import("./ForgotPasswordForm");
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Work email"), "amara@cue.app");
    await user.click(screen.getByRole("button", { name: "Send code" }));
    await user.click(await screen.findByRole("button", { name: "Send a new code" }));
    expect(screen.getByLabelText("Work email")).toHaveValue("amara@cue.app");
  });

  it("navigates back to sign in", async () => {
    const user = userEvent.setup();
    const { ForgotPasswordForm } = await import("./ForgotPasswordForm");
    render(<ForgotPasswordForm />);

    await user.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(pushMock).toHaveBeenCalledWith("/super-admin/login");
  });
});
