// Navigation step A. Walking route between two points for a signed-in Cue
// user, from Google's Routes API. The Google key (GOOGLE_MAPS_API_KEY, an
// Edge Function secret) never leaves the server.
//
// Self-contained (no _shared imports) so it deploys as one file.
//
// POST { origin: {latitude, longitude}, destination: {latitude, longitude} }
// → 200 { distanceMeters, durationSeconds, polyline, warnings, steps: [...] }
// → 4xx/5xx { error: { code, message } }, code one of: unauthenticated,
//   invalid_input, too_far, no_route, not_configured, rate_limited, unavailable.

const ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";
const FIELD_MASK = [
  "routes.distanceMeters",
  "routes.duration",
  "routes.polyline.encodedPolyline",
  "routes.warnings",
  "routes.legs.steps.distanceMeters",
  "routes.legs.steps.polyline.encodedPolyline",
  "routes.legs.steps.startLocation",
  "routes.legs.steps.endLocation",
  "routes.legs.steps.navigationInstruction",
].join(",");
/** Straight-line limit: further than this isn't a walk. */
const MAX_WALK_METERS = 25000;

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
  const lat = Number(p?.latitude);
  const lng = Number(p?.longitude);
  if (typeof p?.latitude !== "number" || typeof p?.longitude !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitude: lat, longitude: lng };
}

function distanceMeters(a: LatLng, b: LatLng): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.latitude - a.latitude) / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(b.latitude)) * Math.sin(r(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Only signed-in app users (not just anyone holding the public anon key). */
async function requireUser(req: Request, fetchFn: typeof fetch): Promise<void> {
  const auth = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!auth) throw new HttpError(401, "unauthenticated", "Sign in to get directions.");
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

interface GoogleStep {
  distanceMeters?: number;
  polyline?: { encodedPolyline?: string };
  startLocation?: { latLng?: LatLng };
  endLocation?: { latLng?: LatLng };
  navigationInstruction?: { maneuver?: string; instructions?: string };
}
interface GoogleRoute {
  distanceMeters?: number;
  duration?: string;
  polyline?: { encodedPolyline?: string };
  warnings?: string[];
  legs?: { steps?: GoogleStep[] }[];
}

export async function handler(req: Request, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    if (req.method !== "POST") throw new HttpError(405, "invalid_input", "Use POST.");
    await requireUser(req, fetchFn);

    let body: { origin?: unknown; destination?: unknown };
    try {
      body = await req.json();
    } catch {
      throw new HttpError(400, "invalid_input", "Body must be JSON.");
    }
    const origin = point(body?.origin);
    const destination = point(body?.destination);
    if (!origin || !destination) throw new HttpError(400, "invalid_input", "origin and destination need latitude and longitude.");
    if (distanceMeters(origin, destination) > MAX_WALK_METERS) throw new HttpError(400, "too_far", "Too far to walk.");

    const key = Deno.env.get("GOOGLE_MAPS_API_KEY");
    if (!key) throw new HttpError(503, "not_configured", "Walking directions are not set up.");
    await consumeQuota(req, fetchFn, "walking_route");

    const res = await fetchFn(ROUTES_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELD_MASK },
      body: JSON.stringify({
        origin: { location: { latLng: origin } },
        destination: { location: { latLng: destination } },
        travelMode: "WALK",
        languageCode: "en-IN",
        units: "METRIC",
      }),
    });
    if (!res.ok) {
      // Logged for us, never passed to the app (may name the project or key).
      console.error("Routes API error", res.status, await res.text());
      // 403: the key is wrong, restricted, or the Routes API isn't enabled.
      if (res.status === 403 || res.status === 401) throw new HttpError(503, "not_configured", "Walking directions are not set up.");
      throw new HttpError(502, "unavailable", "The routing service failed.");
    }
    const data = (await res.json()) as { routes?: GoogleRoute[] };
    const route = data.routes?.[0];
    if (!route?.polyline?.encodedPolyline) throw new HttpError(404, "no_route", "No walking route found.");

    const steps = (route.legs ?? []).flatMap((leg) => leg.steps ?? []).map((s) => ({
      instruction: s.navigationInstruction?.instructions ?? "",
      maneuver: s.navigationInstruction?.maneuver ?? "",
      distanceMeters: s.distanceMeters ?? 0,
      polyline: s.polyline?.encodedPolyline ?? "",
      start: s.startLocation?.latLng ?? origin,
      end: s.endLocation?.latLng ?? destination,
    }));
    return json({
      distanceMeters: route.distanceMeters ?? 0,
      durationSeconds: Number.parseInt(route.duration ?? "0", 10) || 0,
      polyline: route.polyline.encodedPolyline,
      warnings: route.warnings ?? [],
      steps,
    });
  } catch (err) {
    if (err instanceof HttpError) return json({ error: { code: err.code, message: err.message } }, err.status);
    console.error(err);
    return json({ error: { code: "unavailable", message: "Something went wrong." } }, 500);
  }
}

if (import.meta.main) Deno.serve((req) => handler(req));
