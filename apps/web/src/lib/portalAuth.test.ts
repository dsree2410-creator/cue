import { beforeEach, describe, expect, it, vi } from "vitest";
import { __mockBackend } from "@/lib/api";
import { MOCK_PASSWORD } from "@/lib/api/mock/fixtures";

const cookieStore = new Map<string, string>();
const redirectSpy = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});

vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirectSpy(path),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (name: string, value: string) => cookieStore.set(name, value),
    get: (name: string) => (cookieStore.has(name) ? { name, value: cookieStore.get(name)! } : undefined),
    delete: (name: string) => cookieStore.delete(name),
  }),
}));

const { requirePortalSession } = await import("./portalAuth");
const { createSessionCookie } = await import("./session");

beforeEach(() => {
  __mockBackend.__reset();
  cookieStore.clear();
  redirectSpy.mockClear();
});

describe("requirePortalSession", () => {
  it("redirects to login when there's no session cookie at all", async () => {
    await expect(requirePortalSession()).rejects.toThrow("REDIRECT:/super-admin/login");
  });

  it("redirects to login when the cookie is tampered with", async () => {
    cookieStore.set("cue_admin_session", "some-user-id.not-a-real-signature");
    await expect(requirePortalSession()).rejects.toThrow("REDIRECT:/super-admin/login");
  });

  it("returns the admin identity for a valid session belonging to an active admin", async () => {
    const identity = await __mockBackend.signInWithPassword("amara@cue.app", MOCK_PASSWORD);
    await createSessionCookie(identity.userId, false);

    const admin = await requirePortalSession();
    expect(admin).toMatchObject({ email: "amara@cue.app", role: "super_admin", status: "active" });
  });

  it("redirects with error=inactive for a suspended admin's otherwise-valid cookie", async () => {
    const identity = await __mockBackend.signInWithPassword("hasini@cue.app", MOCK_PASSWORD);
    await createSessionCookie(identity.userId, false);

    await expect(requirePortalSession()).rejects.toThrow("REDIRECT:/super-admin/login?error=inactive");
  });

  it("redirects for a valid cookie naming a non-admin app user", async () => {
    const identity = await __mockBackend.signInWithPassword("tharindu.j@gmail.com", MOCK_PASSWORD);
    await createSessionCookie(identity.userId, false);

    await expect(requirePortalSession()).rejects.toThrow("REDIRECT:/super-admin/login?error=inactive");
  });
});
