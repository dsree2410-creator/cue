import { beforeEach, describe, expect, it, vi } from "vitest";
import { __mockBackend } from "@/lib/api";
import { MOCK_PASSWORD } from "@/lib/api/mock/fixtures";

const cookieStore = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (name: string, value: string) => cookieStore.set(name, value),
    get: (name: string) => (cookieStore.has(name) ? { name, value: cookieStore.get(name)! } : undefined),
    delete: (name: string) => cookieStore.delete(name),
  }),
}));

const { GET } = await import("./route");
const { createSessionCookie } = await import("@/lib/session");

beforeEach(() => {
  __mockBackend.__reset();
  cookieStore.clear();
});

describe("GET /super-admin/users/export", () => {
  it("401s with no session cookie at all", async () => {
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("403s for a signed-in admin who isn't a super admin", async () => {
    const identity = await __mockBackend.signInWithPassword("dilan@cue.app", MOCK_PASSWORD); // admin, not super_admin
    await createSessionCookie(identity.userId, false);

    const res = await GET();
    expect(res.status).toBe(403);
  });

  it("returns a downloadable CSV for a super admin, with the expected headers", async () => {
    const identity = await __mockBackend.signInWithPassword("amara@cue.app", MOCK_PASSWORD);
    await createSessionCookie(identity.userId, false);

    const res = await GET();

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toMatch(/^attachment; filename="cue-app-users-\d{4}-\d{2}-\d{2}\.csv"$/);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const body = await res.text();
    expect(body.split("\r\n")[0]).toBe("Name,Email,App version,Joined,Last active");
    expect(body).toContain("Tharindu Jayasuriya");
  });

  it("writes an audit row for the export (W16)", async () => {
    const identity = await __mockBackend.signInWithPassword("amara@cue.app", MOCK_PASSWORD);
    await createSessionCookie(identity.userId, false);

    await GET();

    expect(__mockBackend.__getAuditLog().some((entry) => entry.action === "users.exported")).toBe(true);
  });
});
