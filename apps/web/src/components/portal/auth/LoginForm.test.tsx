import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { SignInState } from "@/app/super-admin/(auth)/actions";

const signInActionMock = vi.fn<(prev: SignInState, formData: FormData) => Promise<SignInState>>();

vi.mock("@/app/super-admin/(auth)/actions", () => ({
  signInAction: (prev: SignInState, formData: FormData) => signInActionMock(prev, formData),
}));

describe("LoginForm", () => {
  it("renders the sign-in fields, defaulting 'Keep me signed in' to checked", async () => {
    const { LoginForm } = await import("./LoginForm");
    render(<LoginForm next="/super-admin/dashboard" />);

    expect(screen.getByLabelText("Work email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Keep me signed in/ })).toBeChecked();
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/super-admin/forgot-password");
  });

  it("shows the server-returned error after a failed submission", async () => {
    signInActionMock.mockResolvedValueOnce({ error: "Incorrect email or password." });
    const user = userEvent.setup();
    const { LoginForm } = await import("./LoginForm");
    render(<LoginForm next="/super-admin/dashboard" />);

    await user.type(screen.getByLabelText("Work email"), "amara@cue.app");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Incorrect email or password.")).toBeInTheDocument();
  });
});
