import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Phase 4 (A3): real Supabase Auth's password-reset link (PKCE flow)
 * redirects here with `?code=...`, not straight to /reset-password with a
 * custom token the way Phase 3's mock did. Exchanging that code for a
 * session is the one thing that HAS to happen in a Route Handler rather
 * than the reset-password page itself — a plain Server Component render
 * cannot write the cookies createSupabaseServerClient's exchange needs to
 * set (see server.ts's own comment on why setAll's cookie writes are
 * wrapped in a try/catch there). Once exchanged, the reset-password page
 * just checks for a real signed-in identity — no token ever passes through
 * this app's own URL bar or form fields. */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (code) {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL("/super-admin/reset-password", request.url));
    }
  }

  return NextResponse.redirect(new URL("/super-admin/reset-password?error=invalid_link", request.url));
}
