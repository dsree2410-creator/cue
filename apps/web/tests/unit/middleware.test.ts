import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { SUPABASE_AUTH_COOKIE_BASE } from "@/lib/supabase/constants";
import { middleware } from "../../middleware";

function requestFor(path: string, cookie?: string): NextRequest {
  const headers = cookie ? { cookie: `${SUPABASE_AUTH_COOKIE_BASE}=${cookie}` } : undefined;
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

  it("passes through when only a chunked cookie (\"<base>.0\") is present", () => {
    const headers = { cookie: `${SUPABASE_AUTH_COOKIE_BASE}.0=chunk-one` };
    const res = middleware(new NextRequest(new Request("http://localhost:3000/super-admin/dashboard", { headers })));
    expect(res.status).toBe(200);
  });

  it("never redirects the public auth routes themselves", () => {
    for (const path of ["/super-admin/login", "/super-admin/forgot-password", "/super-admin/reset-password", "/super-admin/reset-password/confirm", "/super-admin/accept-invite"]) {
      const res = middleware(requestFor(path));
      expect(res.status).toBe(200);
    }
  });

  it("never redirects a public website path, even with no cookie", () => {
    const res = middleware(requestFor("/"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("middleware (security headers, applied to every response)", () => {
  it("sets a strict CSP on the public website", () => {
    const res = middleware(requestFor("/"));
    const csp = res.headers.get("Content-Security-Policy");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    // No nonce/'strict-dynamic': Next.js bakes a nonce into a statically
    // generated/ISR page's inline hydration scripts at build/revalidation
    // time, in a separate process from whatever the running server emits
    // per-request — the two can never match, so nonce-based CSP is
    // incompatible with this app's static marketing pages. 'self' still
    // blocks any externally-hosted script; see middleware.ts's comment.
    expect(csp).toMatch(/script-src 'self' 'unsafe-inline'/);
  });

  it("produces an identical CSP across requests", () => {
    const csp1 = middleware(requestFor("/")).headers.get("Content-Security-Policy");
    const csp2 = middleware(requestFor("/")).headers.get("Content-Security-Policy");
    expect(csp1).toBe(csp2);
  });

  it("sets the CSP on a redirect response too", () => {
    const res = middleware(requestFor("/super-admin/dashboard"));
    expect(res.status).toBe(307);
    expect(res.headers.get("Content-Security-Policy")).toBeTruthy();
  });

  it("sets the other standard hardening headers", () => {
    const res = middleware(requestFor("/"));
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("Permissions-Policy")).toContain("camera=()");
    expect(res.headers.get("Strict-Transport-Security")).toContain("max-age=63072000");
  });
});
