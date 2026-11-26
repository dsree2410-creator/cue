import { AuthError } from "@/services/contracts/auth.ts";
import { MockAuthService } from "./authService.ts";

function makeService(): MockAuthService {
  const service = new MockAuthService();
  service.__setLatencyMs(0);
  return service;
}

describe("MockAuthService", () => {
  it("signs in the seeded demo user", async () => {
    const service = makeService();
    const session = await service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: true });
    expect(session.email).toBe("asha.kumar@gmail.com");
    expect(session.fullName).toBe("Asha Kumar");
    expect(await service.getSession()).toEqual(session);
  });

  it("rejects sign in with the wrong password", async () => {
    const service = makeService();
    await expect(service.signIn({ email: "asha.kumar@gmail.com", password: "wrong", keepSignedIn: false })).rejects.toMatchObject({
      code: "invalid_credentials",
    } satisfies Partial<AuthError>);
  });

  it("rejects sign in for an unknown email without revealing that", async () => {
    const service = makeService();
    await expect(service.signIn({ email: "nobody@example.com", password: "x", keepSignedIn: false })).rejects.toMatchObject({
      code: "invalid_credentials",
    });
  });

  it("signs up a new user and starts a session", async () => {
    const service = makeService();
    const result = await service.signUp({ fullName: "New User", email: "new@example.com", password: "Password1", termsAccepted: true });
    if (result.kind !== "signedIn") throw new Error("expected signed in");
    expect(result.session.fullName).toBe("New User");
    expect(await service.getSession()).toEqual(result.session);
  });

  it("with email confirmation on, signs in only after the emailed code (final submission)", async () => {
    const service = makeService();
    service.__requireEmailCode(true);
    const result = await service.signUp({ fullName: "New User", email: "new@example.com", password: "Password1", termsAccepted: true });
    expect(result).toEqual({ kind: "confirmEmail", email: "new@example.com" });
    expect(await service.getSession()).toBeNull();
    await expect(service.verifySignupCode("new@example.com", "000000")).rejects.toMatchObject({ code: "code_invalid_or_expired" });
    const session = await service.verifySignupCode("new@example.com", service.__getPendingSignupCode("new@example.com")!);
    expect(session.fullName).toBe("New User");
  });

  it("answers alreadyRegistered when the email already has an account", async () => {
    const service = makeService();
    await expect(
      service.signUp({ fullName: "Dup", email: "asha.kumar@gmail.com", password: "Password1", termsAccepted: true }),
    ).resolves.toEqual({ kind: "alreadyRegistered", email: "asha.kumar@gmail.com" });
  });

  it("clears the session on sign out and notifies listeners", async () => {
    const service = makeService();
    await service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: true });
    const seen: (string | null)[] = [];
    const unsubscribe = service.onAuthStateChange((session) => seen.push(session?.email ?? null));
    await service.signOut();
    expect(seen).toEqual([null]);
    expect(await service.getSession()).toBeNull();
    unsubscribe();
  });

  it("completes the recovery-code flow and allows a password reset", async () => {
    const service = makeService();
    await service.sendRecoveryCode("asha.kumar@gmail.com");

    const code = service.__getPendingRecoveryCode();
    expect(code).toMatch(/^\d{6}$/);
    await service.verifyRecoveryCode("asha.kumar@gmail.com", code!);
    await service.updatePassword({ newPassword: "NewPass1" });

    await expect(service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: false })).rejects.toMatchObject({
      code: "invalid_credentials",
    });
    const session = await service.signIn({ email: "asha.kumar@gmail.com", password: "NewPass1", keepSignedIn: false });
    expect(session.email).toBe("asha.kumar@gmail.com");
  });

  it("rejects verifying the wrong code without consuming the pending request", async () => {
    const service = makeService();
    await service.sendRecoveryCode("asha.kumar@gmail.com");
    await expect(service.verifyRecoveryCode("asha.kumar@gmail.com", "000001")).rejects.toMatchObject({
      code: "code_invalid_or_expired",
    });
  });

  it("rejects verifying a recovery code for an email with no pending request", async () => {
    const service = makeService();
    await expect(service.verifyRecoveryCode("asha.kumar@gmail.com", "123456")).rejects.toMatchObject({
      code: "code_invalid_or_expired",
    });
  });

  it("changes password when the current password is correct", async () => {
    const service = makeService();
    await service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: true });
    await service.updatePassword({ currentPassword: "Password1", newPassword: "NewPass1" });
    await service.signOut();
    const session = await service.signIn({ email: "asha.kumar@gmail.com", password: "NewPass1", keepSignedIn: true });
    expect(session.email).toBe("asha.kumar@gmail.com");
  });

  it("rejects a password change with the wrong current password", async () => {
    const service = makeService();
    await service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: true });
    await expect(service.updatePassword({ currentPassword: "wrong", newPassword: "NewPass1" })).rejects.toMatchObject({
      code: "invalid_credentials",
    });
  });

  it("simulates a network error when forced", async () => {
    const service = makeService();
    service.__setForceNetworkError(true);
    await expect(service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: true })).rejects.toMatchObject({
      code: "network",
    });
  });

  it("__reset restores the seeded account, clearing any session or password change", async () => {
    const service = makeService();
    await service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: true });
    await service.updatePassword({ currentPassword: "Password1", newPassword: "Changed1" });

    service.__reset();

    expect(await service.getSession()).toBeNull();
    const session = await service.signIn({ email: "asha.kumar@gmail.com", password: "Password1", keepSignedIn: true });
    expect(session.email).toBe("asha.kumar@gmail.com");
  });
});
