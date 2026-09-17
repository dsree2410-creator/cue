import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "cue_admin_session";

const PUBLIC_AUTH_PATHS = new Set([
  "/super-admin/login",
  "/super-admin/forgot-password",
  "/super-admin/reset-password",
  "/super-admin/accept-invite",
]);

/** A fast, cookie-presence-only bounce for visitors who plainly never
 * signed in — not the authorization gate itself (never middleware-only,
 * per the master prompt). It never inspects the cookie's signature or
 * looks up the account; a present-but-invalid/stale cookie sails through
 * here and is caught for real by requirePortalSession() in
 * (portal)/layout.tsx, which is authoritative. This only saves that
 * layout (and the mock backend calls it makes) a render for the common
 * "definitely not logged in" case, and lets it preserve the originally
 * requested path as `next=` for a same-request redirect it can't compute
 * on its own (Server Components have no direct access to the request
 * pathname without this). */
export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (PUBLIC_AUTH_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  if (!request.cookies.has(SESSION_COOKIE)) {
    const loginUrl = new URL("/super-admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/super-admin/:path*"],
};
