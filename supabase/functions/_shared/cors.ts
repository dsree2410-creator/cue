// Restrictive CORS for admin-only functions (called from the portal's known
// origins); public functions (release-download, and anything the website
// calls) allow any origin since they serve public, non-cookie-authenticated
// data.

function parseAllowedOrigins(): string[] {
  const raw = Deno.env.get("ADMIN_PORTAL_ORIGINS") ?? "";
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

export function adminCorsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get("origin");
  const allowed = parseAllowedOrigins();
  const allowOrigin = origin && allowed.includes(origin) ? origin : (allowed[0] ?? "null");
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };
}

export const publicCorsHeaders: HeadersInit = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function handlePreflight(req: Request, headers: HeadersInit): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  return null;
}
