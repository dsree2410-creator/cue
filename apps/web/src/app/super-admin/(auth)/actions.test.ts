import { beforeEach, describe, expect, it, vi } from "vitest";
import { __mockBackend } from "@/lib/api";
import { MOCK_PASSWORD } from "@/lib/api/mock/fixtures";

const cookieStore = new Map<string, { value: string; options: unknown }>();
const redirectSpy = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});

vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirectSpy(path),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (name: string, value: string, options?: unknown) => cookieStore.set(name, { value, options }),
    get: (name: string) => (cookieStore.has(name) ? { name, value: cookieStore.get(name)!.value } : undefined),
    delete: (name: string) => cookieStore.delete(name),
  }),
}));

const { signInAction, forgotPasswordAction, resetPasswordAction, acceptInviteAction, signOutAction } = await import("./actions");

function formData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

beforeEach(() => {
  __mockBackend.__reset();
  cookieStore.clear();
  redirectSpy.mockClear();
});

describe("signInAction", () => {
  it("returns a field error for an invalid email, without touching the backend", async () => {
    const state = await signInAction({}, formData({ email: "not-an-email", password: "x" }));
    expect(state.error).toBeTruthy();
    expect(cookieStore.size).toBe(0);
  });

  it("returns the backend's error for a wrong password, without setting a cookie", async () => {
    const state = await signInAction({}, formData({ email: "amara@cue.app", password: "wrong" }));
    expect(state.error).toBe("Incorrect email or password.");
    expect(cookieStore.size).toBe(0);
  });

  it("sets a session cookie and redirects to the default page on success", async () => {
    await expect(signInAction({}, formData({ email: "amara@cue.app", password: MOCK_PASSWORD }))).rejects.toThrow("REDIRECT:/super-admin/dashboard");
    expect(cookieStore.has("cue_admin_session")).toBe(true);
    expect(cookieStore.get("cue_admin_session")!.options).not.toMatchObject({ maxAge: expect.anything() });
  });

  it("sets a persistent cookie when 'remember' is checked", async () => {
    await expect(signInAction({}, formData({ email: "amara@cue.app", password: MOCK_PASSWORD, remember: "on" }))).rejects.toThrow("REDIRECT:");
    expect(cookieStore.get("cue_admin_session")!.options).toMatchObject({ maxAge: expect.any(Number) });
  });

  it("redirects to a safe 'next' path when provided", async () => {
    await expect(
      signInAction({}, formData({ email: "amara@cue.app", password: MOCK_PASSWORD, next: "/super-admin/admins" })),
    ).rejects.toThrow("REDIRECT:/super-admin/admins");
  });

  it("ignores an unsafe 'next' path (open-redirect guard) and falls back to the default", async () => {
    await expect(
      signInAction({}, formData({ email: "amara@cue.app", password: MOCK_PASSWORD, next: "https://evil.example" })),
    ).rejects.toThrow("REDIRECT:/super-admin/dashboard");
  });
});

describe("forgotPasswordAction", () => {
  it("reports sent:true for a real email", async () => {
    const state = await forgotPasswordAction({ sent: false }, formData({ email: "amara@cue.app" }));
    expect(state).toEqual({ sent: true });
  });

  it("reports sent:true for a non-existent email too (never reveals which)", async () => {
    const state = await forgotPasswordAction({ sent: false }, formData({ email: "nobody@cue.app" }));
    expect(state).toEqual({ sent: true });
  });

  it("returns a field error for an invalid email", async () => {
    const state = await forgotPasswordAction({ sent: false }, formData({ email: "not-an-email" }));
    expect(state.sent).toBe(false);
    expect(state.error).toBeTruthy();
  });
});

describe("resetPasswordAction", () => {
  it("errors when the token is missing", async () => {
    const state = await resetPasswordAction({}, formData({ token: "", password: "password1" }));
    expect(state.error).toBeTruthy();
  });

  it("errors for a password that doesn't meet the strength rule", async () => {
    const state = await resetPasswordAction({}, formData({ token: "any-token", password: "short" }));
    expect(state.error).toBeTruthy();
  });

  it("redirects to login with a success flag on a valid submission", async () => {
    await expect(resetPasswordAction({}, formData({ token: "any-token", password: "password1" }))).rejects.toThrow(
      "REDIRECT:/super-admin/login?reset=success",
    );
  });
});

describe("acceptInviteAction", () => {
  it("errors for an unknown token", async () => {
    const state = await acceptInviteAction({}, formData({ token: "x".repeat(40), password: "password1" }));
    expect(state.error).toBeTruthy();
  });

  it("activates the seeded invite and redirects to login with a success flag", async () => {
    const token = __mockBackend.__getInviteToken("invite-nadia");
    expect(token).toBeTruthy();

    await expect(acceptInviteAction({}, formData({ token: token!, password: "password1" }))).rejects.toThrow(
      "REDIRECT:/super-admin/login?invite=accepted",
    );

    // The account now exists and can sign in (the mock shares one dev
    // password across every seeded + newly-created account — see
    // MOCK_PASSWORD's own comment; it never stores the password chosen
    // here, since real password storage/verification is GoTrue's job and
    // out of scope per W1).
    const identity = await __mockBackend.signInWithPassword("nadia@cue.app", MOCK_PASSWORD);
    expect(identity.email).toBe("nadia@cue.app");
  });
});

describe("signOutAction", () => {
  it("clears the session and redirects to login", async () => {
    await __mockBackend.signInWithPassword("amara@cue.app", MOCK_PASSWORD);
    cookieStore.set("cue_admin_session", { value: "amara.sig", options: {} });

    await expect(signOutAction()).rejects.toThrow("REDIRECT:/super-admin/login");

    expect(cookieStore.has("cue_admin_session")).toBe(false);
    expect(await __mockBackend.getUser()).toBeNull();
  });
});
