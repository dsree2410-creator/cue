import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/contracts";
import type { AppUserRow } from "@/lib/api/contracts";

// Phase 4 (A3): adminApi/authApi are the real Supabase-backed
// implementation now, so this route's own crafted-request tests mock them
// at the module boundary — see (auth)/actions.test.ts's own comment for
// why. What's under test here is the route's own inline session check
// (Route Handlers don't inherit (portal)/layout.tsx's gate) and its
// status-code/CSV-shape behavior, not adminApi's internals.
const authApiMock = { getUser: vi.fn() };
const adminApiMock = { exportAppUsers: vi.fn() };

vi.mock("@/lib/api", () => ({
  authApi: authApiMock,
  adminApi: adminApiMock,
  ApiError,
}));

const { GET } = await import("./route");

const EXPORT_ROWS: AppUserRow[] = [
  { user_id: "u-1", full_name: "Tharindu Jayasuriya", email: "tharindu.j@gmail.com", last_app_version_name: "2.4.0", joined_at: "2026-08-01T00:00:00Z", last_active_at: "2026-09-01T00:00:00Z" },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /super-admin/users/export", () => {
  it("401s with no session at all", async () => {
    authApiMock.getUser.mockResolvedValueOnce(null);
    const res = await GET();
    expect(res.status).toBe(401);
    expect(adminApiMock.exportAppUsers).not.toHaveBeenCalled();
  });

  it("403s for a signed-in admin who isn't a super admin (adminApi enforces it)", async () => {
    authApiMock.getUser.mockResolvedValueOnce({ userId: "u-dilan", email: "dilan@cue.app" });
    adminApiMock.exportAppUsers.mockRejectedValueOnce(new ApiError(403, "forbidden", "A super admin session is required."));

    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("returns a downloadable CSV for a super admin, with the expected headers", async () => {
    authApiMock.getUser.mockResolvedValueOnce({ userId: "u-amara", email: "amara@cue.app" });
    adminApiMock.exportAppUsers.mockResolvedValueOnce(EXPORT_ROWS);

    const res = await GET();

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toMatch(/^attachment; filename="cue-app-users-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const body = await res.text();
    expect(body.split("\r\n")[0]).toBe("Name,Email,App version,Joined,Last active");
    expect(body).toContain("Tharindu Jayasuriya");
  });
});
