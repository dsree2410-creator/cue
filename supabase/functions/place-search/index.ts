// Navigation step C. Finds places by name or address ("Apollo Pharmacy
// Dilsukhnagar", "bus stand") for a signed-in Cue user, from Google's
// Places API (New) Text Search, nearest to the user first. The Google key
// (GOOGLE_MAPS_API_KEY, an Edge Function secret) never leaves the server.
//
// Self-contained (no _shared imports) so it deploys as one file.
//
// POST { query: string, near?: {latitude, longitude} }
// → 200 { places: [{ id, name, address, latitude, longitude }] } (at most 5)
// → 4xx/5xx { error: { code, message } }, code one of: unauthenticated,
//   invalid_input, not_configured, rate_limited, unavailable.

const SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";
const FIELD_MASK = "places.id,places.displayName,places.shortFormattedAddress,places.formattedAddress,places.location";
const MAX_RESULTS = 5;
/** Prefer places within this radius of the user (a bias, not a limit). */
const NEAR_RADIUS_METERS = 10000;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface LatLng {
  latitude: number;
  longitude: number;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors } });
}

function point(v: unknown): LatLng | null {
  const p = v as { latitude?: unknown; longitude?: unknown } | null;
  if (typeof p?.latitude !== "number" || typeof p?.longitude !== "number") return null;
  if (!Number.isFinite(p.latitude) || !Number.isFinite(p.longitude) || Math.abs(p.latitude) > 90 || Math.abs(p.longitude) > 180) return null;
  return { latitude: p.latitude, longitude: p.longitude };
}

/** Only signed-in app users (not just anyone holding the public anon key). */
async function requireUser(req: Request, fetchFn: typeof fetch): Promise<void> {
  const auth = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!auth) throw new HttpError(401, "unauthenticated", "Sign in to search.");
  if (!url || !anon) throw new HttpError(500, "unavailable", "Server misconfigured.");
  const res = await fetchFn(`${url}/auth/v1/user`, { headers: { Authorization: auth, apikey: anon } });
  if (!res.ok) throw new HttpError(401, "unauthenticated", "Invalid or expired session.");
  const user = (await res.json()) as { id?: string };
  if (!user?.id) throw new HttpError(401, "unauthenticated", "Invalid or expired session.");
}

/** Security audit (2026-11-26): every call takes one unit of the caller's
 * Google quota first (public.consume_api_quota: per user per hour and day,
 * and for all users per day), so one account can't run up the Google bill. */
async function consumeQuota(req: Request, fetchFn: typeof fetch, kind: "place_search" | "walking_route"): Promise<void> {
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const res = await fetchFn(`${url}/rest/v1/rpc/consume_api_quota`, {
    method: "POST",
    headers: { Authorization: req.headers.get("Authorization")!, apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ p_kind: kind }),
  });
  if (res.ok) return;
  const text = await res.text();
  if (res.status === 429) throw new HttpError(429, "rate_limited", "Too many requests. Try again later.");
  if (res.status === 401 || res.status === 403) throw new HttpError(401, "unauthenticated", "Invalid or expired session.");
  console.error("Quota check failed", res.status, text);
  throw new HttpError(503, "unavailable", "Try again in a moment.");
}

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  shortFormattedAddress?: string;
  formattedAddress?: string;
  location?: LatLng;
}

export async function handler(req: Request, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    if (req.method !== "POST") throw new HttpError(405, "invalid_input", "Use POST.");
    await requireUser(req, fetchFn);

    let body: { query?: unknown; near?: unknown };
    try {
      body = await req.json();
    } catch {
      throw new HttpError(400, "invalid_input", "Body must be JSON.");
    }
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (query.length < 2 || query.length > 120) throw new HttpError(400, "invalid_input", "Say or type a place name.");
    const near = body?.near == null ? null : point(body.near);
    if (body?.near != null && !near) throw new HttpError(400, "invalid_input", "near needs latitude and longitude.");

    const key = Deno.env.get("GOOGLE_MAPS_API_KEY");
    if (!key) throw new HttpError(503, "not_configured", "Place search is not set up.");
    await consumeQuota(req, fetchFn, "place_search");

    const res = await fetchFn(SEARCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELD_MASK },
      body: JSON.stringify({
        textQuery: query,
        languageCode: "en-IN",
        regionCode: "IN",
        ...(near ? { locationBias: { circle: { center: near, radius: NEAR_RADIUS_METERS } } } : {}),
      }),
    });
    if (!res.ok) {
      // Logged for us, never passed to the app (may name the project or key).
      console.error("Places API error", res.status, await res.text());
      // 403: the key is wrong, restricted, or Places API (New) isn't enabled.
      if (res.status === 403 || res.status === 401) throw new HttpError(503, "not_configured", "Place search is not set up.");
      throw new HttpError(502, "unavailable", "The place search service failed.");
    }
    const data = (await res.json()) as { places?: GooglePlace[] };
    const places = (data.places ?? [])
      .filter((p) => p.id && p.displayName?.text && p.location && point(p.location))
      .slice(0, MAX_RESULTS)
      .map((p) => ({
        id: p.id!,
        name: p.displayName!.text!,
        address: p.shortFormattedAddress ?? p.formattedAddress ?? "",
        latitude: p.location!.latitude,
        longitude: p.location!.longitude,
      }));
    return json({ places });
  } catch (err) {
    if (err instanceof HttpError) return json({ error: { code: err.code, message: err.message } }, err.status);
    console.error(err);
    return json({ error: { code: "unavailable", message: "Something went wrong." } }, 500);
  }
}

if (import.meta.main) Deno.serve((req) => handler(req));
