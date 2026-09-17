import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../../middleware";

function requestFor(path: string, cookie?: string): NextRequest {
  const headers = cookie ? { cookie: `cue_admin_session=${cookie}` } : undefined;
  return new NextRequest(new Request(`http://localhost:3000${path}`, { headers }));
}

describe("middleware (fast cookie-presence bounce, not the real gate)", () => {
  it("redirects to login with 'next' when there's no session cookie", () => {
    const res = middleware(requestFor("/super-admin/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/super-admin/login?next=%2Fsuper-admin%2Fdashboard");
  });

  it("passes through when a session cookie is present, valid or not", () => {
    const res = middleware(requestFor("/super-admin/dashboard", "anything-at-all"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("never redirects the public auth routes themselves", () => {
    for (const path of ["/super-admin/login", "/super-admin/forgot-password", "/super-admin/reset-password", "/super-admin/accept-invite"]) {
      const res = middleware(requestFor(path));
      expect(res.status).toBe(200);
    }
  });
});
