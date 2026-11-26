import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/contracts";

// Phase 4 (A3): authApi is now the real Supabase-backed implementation
// (network + a live project), so these Server Action tests mock it at the
// module boundary instead — the same pattern every OTHER Server Action's
// own test file already uses for the layer below it. What's under test
// here is signInAction/forgotPasswordAction/etc.'s OWN logic: validation,
// error mapping, redirect targets — never authApi's internal behavior,
// which SupabaseAdminBackend and the real local Supabase stack cover.
const authApiMock = {
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updatePasswordWithRecoveryToken: vi.fn(),
  verifyRecoveryCode: vi.fn(),
  acceptInvite: vi.fn(),
  restoreSession: vi.fn(),
};

vi.mock("@/lib/api", () => ({
  authApi: authApiMock,
  ApiError,
}));

const redirectSpy = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});

vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirectSpy(path),
}));

const { signInAction, forgotPasswordAction, verifyRecoveryCodeAction, resetPasswordAction, acceptInviteAction, signOutAction } = await import("./actions");

function formData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("signInAction", () => {
  it("returns a field error for an invalid email, without calling authApi", async () => {
    const state = await signInAction({}, formData({ email: "not-an-email", password: "x" }));
    expect(state.error).toBeTruthy();
    expect(authApiMock.signInWithPassword).not.toHaveBeenCalled();
  });

  it("returns the backend's error for a wrong password", async () => {
    authApiMock.signInWithPassword.mockRejectedValueOnce(new ApiError(401, "invalid_credentials", "Incorrect email or password."));
    const state = await signInAction({}, formData({ email: "amara@cue.app", password: "wrong" }));
    expect(state.error).toBe("Incorrect email or password.");
  });

  it("signs in with persistent=false by default and redirects to the default page", async () => {
    authApiMock.signInWithPassword.mockResolvedValueOnce({ userId: "u-1", email: "amara@cue.app" });
    await expect(signInAction({}, formData({ email: "amara@cue.app", password: "Password1" }))).rejects.toThrow("REDIRECT:/super-admin/dashboard");
    expect(authApiMock.signInWithPassword).toHaveBeenCalledWith("amara@cue.app", "Password1", false);
  });

  it("passes persistent=true when 'remember' is checked", async () => {
    authApiMock.signInWithPassword.mockResolvedValueOnce({ userId: "u-1", email: "amara@cue.app" });
    await expect(signInAction({}, formData({ email: "amara@cue.app", password: "Password1", remember: "on" }))).rejects.toThrow("REDIRECT:");
    expect(authApiMock.signInWithPassword).toHaveBeenCalledWith("amara@cue.app", "Password1", true);
  });

  it("redirects to a safe 'next' path when provided", async () => {
    authApiMock.signInWithPassword.mockResolvedValueOnce({ userId: "u-1", email: "amara@cue.app" });
    await expect(
      signInAction({}, formData({ email: "amara@cue.app", password: "Password1", next: "/super-admin/admins" })),
    ).rejects.toThrow("REDIRECT:/super-admin/admins");
  });

  it("ignores an unsafe 'next' path (open-redirect guard) and falls back to the default", async () => {
    authApiMock.signInWithPassword.mockResolvedValueOnce({ userId: "u-1", email: "amara@cue.app" });
    await expect(
      signInAction({}, formData({ email: "amara@cue.app", password: "Password1", next: "https://evil.example" })),
    ).rejects.toThrow("REDIRECT:/super-admin/dashboard");
  });
});

describe("forgotPasswordAction", () => {
  it("reports sent:true for a real email", async () => {
    authApiMock.resetPasswordForEmail.mockResolvedValueOnce(undefined);
    const state = await forgotPasswordAction({ sent: false }, formData({ email: "amara@cue.app" }));
    expect(state).toEqual({ sent: true });
  });

  it("reports sent:true for a non-existent email too (never reveals which)", async () => {
    authApiMock.resetPasswordForEmail.mockResolvedValueOnce(undefined);
    const state = await forgotPasswordAction({ sent: false }, formData({ email: "nobody@cue.app" }));
    expect(state).toEqual({ sent: true });
  });

  it("returns a field error for an invalid email, without calling authApi", async () => {
    const state = await forgotPasswordAction({ sent: false }, formData({ email: "not-an-email" }));
    expect(state.sent).toBe(false);
    expect(state.error).toBeTruthy();
    expect(authApiMock.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("verifyRecoveryCodeAction", () => {
  it("continues to the new-password page for a correct code", async () => {
    authApiMock.verifyRecoveryCode.mockResolvedValueOnce(undefined);
    await expect(verifyRecoveryCodeAction({}, formData({ email: "amara@cue.app", code: "123 456" }))).rejects.toThrow("REDIRECT:/super-admin/reset-password");
    expect(authApiMock.verifyRecoveryCode).toHaveBeenCalledWith("amara@cue.app", "123456");
  });

  it("shows the backend's error for a wrong or expired code", async () => {
    authApiMock.verifyRecoveryCode.mockRejectedValueOnce(new ApiError(400, "invalid_code", "That code is incorrect or has expired."));
    const state = await verifyRecoveryCodeAction({}, formData({ email: "amara@cue.app", code: "000000" }));
    expect(state.error).toBe("That code is incorrect or has expired.");
  });

  it("rejects a code that isn't 6+ digits, without calling authApi", async () => {
    const state = await verifyRecoveryCodeAction({}, formData({ email: "amara@cue.app", code: "12ab" }));
    expect(state.error).toBeTruthy();
    expect(authApiMock.verifyRecoveryCode).not.toHaveBeenCalled();
  });
});

describe("resetPasswordAction", () => {
  it("errors for a password that doesn't meet the strength rule, without calling authApi", async () => {
    const state = await resetPasswordAction({}, formData({ password: "short" }));
    expect(state.error).toBeTruthy();
    expect(authApiMock.updatePasswordWithRecoveryToken).not.toHaveBeenCalled();
  });

  it("returns the backend's error for an invalid/expired recovery session", async () => {
    authApiMock.updatePasswordWithRecoveryToken.mockRejectedValueOnce(new ApiError(400, "invalid_token", "This reset link is invalid or has expired."));
    const state = await resetPasswordAction({}, formData({ password: "Password1" }));
    expect(state.error).toBe("This reset link is invalid or has expired.");
  });

  it("redirects to login with a success flag on a valid submission", async () => {
    authApiMock.updatePasswordWithRecoveryToken.mockResolvedValueOnce(undefined);
    await expect(resetPasswordAction({}, formData({ password: "Password1" }))).rejects.toThrow("REDIRECT:/super-admin/login?reset=success");
  });
});

describe("acceptInviteAction", () => {
  it("errors for an unknown/invalid token", async () => {
    authApiMock.acceptInvite.mockRejectedValueOnce(new ApiError(400, "invalid_invite", "This invite link is invalid or has expired."));
    const state = await acceptInviteAction({}, formData({ token: "x".repeat(40), password: "Password1" }));
    expect(state.error).toBeTruthy();
  });

  it("redirects to login with a success flag on a valid submission", async () => {
    authApiMock.acceptInvite.mockResolvedValueOnce(undefined);
    await expect(acceptInviteAction({}, formData({ token: "x".repeat(40), password: "Password1" }))).rejects.toThrow(
      "REDIRECT:/super-admin/login?invite=accepted",
    );
  });
});

describe("signOutAction", () => {
  it("signs out and redirects to login", async () => {
    authApiMock.signOut.mockResolvedValueOnce(undefined);
    await expect(signOutAction()).rejects.toThrow("REDIRECT:/super-admin/login");
    expect(authApiMock.signOut).toHaveBeenCalledOnce();
  });
});
