import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_AUTH_COOKIE_BASE } from "@/lib/supabase/constants";

const PUBLIC_AUTH_PATHS = new Set([
  "/super-admin/login",
  "/super-admin/forgot-password",
  "/super-admin/reset-password",
  // Real Supabase's password-recovery link lands here with no session
  // cookie yet at all (Phase 4, A3) — establishing one is this route's
  // entire job (see its own comment), so it can't sit behind the same
  // cookie-presence bounce every other portal path does.
  "/super-admin/reset-password/confirm",
  "/super-admin/accept-invite",
]);

/** Public site: a strict CSP, minus nonces for script-src. Nonce-based CSP
 * only works for dynamically-rendered requests: a statically-generated/ISR
 * page's HTML (inline hydration scripts and all) is generated once, from
 * whatever nonce was live then, so it can never match a later request's
 * nonce. The marketing pages are deliberately static/ISR (revalidate = 60),
 * so they keep 'unsafe-inline' for scripts. 'self' still blocks any
 * externally-hosted script, and the app has no dangerouslySetInnerHTML or
 * other raw-HTML sinks (React escapes all text), so injecting an inline
 * <script> has no realistic way in. object-src, base-uri, form-action and
 * frame-ancestors stay fully strict. style-src keeps 'unsafe-inline' per
 * Next's own baseline (inline style attributes, next/image placeholders).
 *
 * Portal (/super-admin, security audit 2026-11-26): every portal page is
 * rendered per request (their layouts set dynamic = "force-dynamic"), so it
 * gets a fresh nonce and no 'unsafe-inline' for scripts — an admin session
 * is where an injected script would matter. connect-src also allows R2:
 * the release form uploads the APK straight from the browser to a presigned
 * R2 URL (uploadApkDirectly.ts), which connect-src 'self' blocked. */
function buildCsp(nonce?: string): string {
  const isDev = process.env.NODE_ENV === "development";
  const scriptSrc = nonce
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`
    : "script-src 'self' 'unsafe-inline'";
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    nonce ? "connect-src 'self' https://*.r2.cloudflarestorage.com" : "connect-src 'self'",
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
 *    middleware-only, per the master prompt). It never verifies the
 *    session (that would mean a network round trip on every request,
 *    exactly what the two-layer design avoids) or looks up the account; a
 *    present-but-invalid/expired session sails through here and is caught
 *    for real by requirePortalSession() in (portal)/layout.tsx, which is
 *    authoritative. This only saves that layout a render for the common
 *    "definitely not logged in" case, and lets it preserve the originally
 *    requested path as `next=` for a same-request redirect it can't
 *    compute on its own (Server Components have no direct access to the
 *    request pathname without this).
 *
 *    Phase 4 (A3): checks for real Supabase's own session cookie by name
 *    prefix (@supabase/ssr splits a large session across "<base>.0",
 *    "<base>.1", ... cookies — see server.ts), not a custom cookie this
 *    app manages itself anymore. */
export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const isPortalPath = pathname === "/super-admin" || pathname.startsWith("/super-admin/");
  const nonce = isPortalPath ? btoa(crypto.randomUUID()) : undefined;
  const csp = buildCsp(nonce);
  const hasSupabaseSessionCookie = request.cookies.getAll().some((c) => c.name.startsWith(SUPABASE_AUTH_COOKIE_BASE));

  if (isPortalPath && !PUBLIC_AUTH_PATHS.has(pathname) && !hasSupabaseSessionCookie) {
    const loginUrl = new URL("/super-admin/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return applySecurityHeaders(NextResponse.redirect(loginUrl), csp);
  }

  if (!nonce) return applySecurityHeaders(NextResponse.next(), csp);
  // Next.js reads the nonce back out of the request's CSP header and puts it
  // on its own scripts while rendering the page.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  return applySecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), csp);
}

export const config = {
  matcher: [
    // Everything except Next's own static assets and the favicon — those
    // are immutable, fingerprinted files with nothing to protect.
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
