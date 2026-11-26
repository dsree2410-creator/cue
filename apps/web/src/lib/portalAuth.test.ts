import { beforeEach, describe, expect, it, vi } from "vitest";

// Phase 4 (A3): adminApi/authApi are the real Supabase-backed
// implementation now — see (auth)/actions.test.ts's own comment for why
// this gate's own tests mock them at the module boundary rather than
// driving a concrete backend instance directly. What's under test here is
// requirePortalSession()'s OWN decision logic (no session -> login; signed
// in but not an active admin -> login?error=inactive; active admin ->
// return the identity), not authApi/adminApi's internals.
const authApiMock = { getUser: vi.fn() };
const adminApiMock = { adminMe: vi.fn() };

vi.mock("@/lib/api", () => ({
  authApi: authApiMock,
  adminApi: adminApiMock,
}));

const redirectSpy = vi.fn((path: string) => {
  throw new Error(`REDIRECT:${path}`);
});

vi.mock("next/navigation", () => ({
  redirect: (path: string) => redirectSpy(path),
}));

const { requirePortalSession } = await import("./portalAuth");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("requirePortalSession", () => {
  it("redirects to login when there's no session at all", async () => {
    authApiMock.getUser.mockResolvedValueOnce(null);
    await expect(requirePortalSession()).rejects.toThrow("REDIRECT:/super-admin/login");
    expect(adminApiMock.adminMe).not.toHaveBeenCalled();
  });

  it("returns the admin identity for a valid session belonging to an active admin", async () => {
    authApiMock.getUser.mockResolvedValueOnce({ userId: "u-amara", email: "amara@cue.app" });
    adminApiMock.adminMe.mockResolvedValueOnce({ userId: "u-amara", fullName: "Amara Dias", email: "amara@cue.app", role: "super_admin", status: "active" });

    const admin = await requirePortalSession();
    expect(admin).toMatchObject({ email: "amara@cue.app", role: "super_admin", status: "active" });
  });

  it("redirects with error=inactive for a suspended admin's otherwise-valid session", async () => {
    authApiMock.getUser.mockResolvedValueOnce({ userId: "u-hasini", email: "hasini@cue.app" });
    adminApiMock.adminMe.mockResolvedValueOnce({ userId: "u-hasini", fullName: "Hasini Silva", email: "hasini@cue.app", role: "admin", status: "suspended" });

    await expect(requirePortalSession()).rejects.toThrow("REDIRECT:/super-admin/login?error=inactive");
  });

  it("redirects with error=inactive for a valid session belonging to a non-admin app user", async () => {
    authApiMock.getUser.mockResolvedValueOnce({ userId: "u-tharindu", email: "tharindu.j@gmail.com" });
    adminApiMock.adminMe.mockResolvedValueOnce(null);

    await expect(requirePortalSession()).rejects.toThrow("REDIRECT:/super-admin/login?error=inactive");
  });
});
