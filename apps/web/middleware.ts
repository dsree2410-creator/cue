import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "cue_admin_session";

const PUBLIC_AUTH_PATHS = new Set([
  "/super-admin/login",
  "/super-admin/forgot-password",
  "/super-admin/reset-password",
  "/super-admin/accept-invite",
]);

/** A strict CSP, minus nonces for script-src. Nonce-based CSP was tried
 * first (Next.js reads a nonce back out of the request's forwarded
 * Content-Security-Policy header and applies it to its own hydration/RSC
 * bootstrap scripts) but this only works for fully dynamically-rendered
 * requests: a statically-generated/ISR page's HTML — inline hydration
 * scripts and all — is generated once, in a separate process/build
 * invocation, from whatever nonce was live *then*. That can never match
 * the nonce this middleware emits for a later cache-hit request to the
 * same page, so the browser refuses both Next's own chunk scripts and its
 * inline bootstrap script. Forcing full dynamic rendering everywhere to
 * make nonces work would sacrifice the deliberate ISR on the marketing
 * pages (revalidate = 60), so instead: 'self' still blocks loading any
 * externally-hosted script file (the main cross-origin injection vector),
 * and this app has zero dangerouslySetInnerHTML or other unsanitized-HTML
 * sinks anywhere — React escapes all rendered text by default — so the
 * realistic surface for injecting a raw inline <script> is negligible.
 * 'unsafe-inline' for script-src is a well-documented, common trade-off
 * for any Next.js App Router site using static generation. object-src,
 * base-uri, form-action, and frame-ancestors stay fully strict regardless.
 * style-src keeps 'unsafe-inline' too, per Next's own documented baseline
 * — the dev overlay and next/image's blur placeholder rely on inline
 * style attributes; CSS Modules never need it (they compile to real
 * stylesheets, not injected <style> tags). */
function buildCsp(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

function applySecurityHeaders(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  // Harmless (and ignored) over plain HTTP; real once Netlify serves this over HTTPS (W2).
  response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  return response;
}

/** Two independent jobs sharing one middleware pass:
 *
 * 1. Security headers (CSP + friends) on every response — the whole app,
 *    not just the portal.
 * 2. A fast, cookie-presence-only bounce for `/super-admin` visitors who
 *    plainly never signed in — not the authorization gate itself (never
 *    middleware-only, per the master prompt). It never inspects the
 *    cookie's signature or looks up the account; a present-but-invalid/
 *    stale cookie sails through here and is caught for real by
 *    requirePortalSession() in (portal)/layout.tsx, which is
 *    authoritative. This only saves that layout (and the mock backend
 *    calls it makes) a render for the common "definitely not logged in"
 *    case, and lets it preserve the originally requested path as `next=`
 *    for a same-request redirect it can't compute on its own (Server
 *    Components have no direct access to the request pathname without
 *    this). */
export function middleware(request: NextRequest): NextResponse {
  const csp = buildCsp();

  const { pathname } = request.nextUrl;
  const isPortalPath = pathname === "/super-admin" || pathname.startsWith("/super-admin/");

  if (isPortalPath && !PUBLIC_AUTH_PATHS.has(pathname) && !request.cookies.has(SESSION_COOKIE)) {
    const loginUrl = new URL("/super-admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return applySecurityHeaders(NextResponse.redirect(loginUrl), csp);
  }

  return applySecurityHeaders(NextResponse.next(), csp);
}

export const config = {
  matcher: [
    // Everything except Next's own static assets and the favicon — those
    // are immutable, fingerprinted files with nothing to protect.
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
