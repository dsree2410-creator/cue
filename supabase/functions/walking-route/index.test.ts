import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

Deno.env.set("SUPABASE_URL", "https://example.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon");

const A = { latitude: 17.4, longitude: 78.45 };
const B = { latitude: 17.402, longitude: 78.451 };

function req(body: unknown, auth = "Bearer user-jwt"): Request {
  return new Request("https://example.com/walking-route", {
    method: "POST",
    headers: { "content-type": "application/json", ...(auth ? { Authorization: auth } : {}) },
    body: JSON.stringify(body),
  });
}

/** Fake network: the auth check, then Google. */
function fakeFetch(google: () => Response, userOk = true, quota: () => Response = () => new Response(null, { status: 204 })) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = ((input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith("/auth/v1/user")) return Promise.resolve(userOk ? Response.json({ id: "u1" }) : new Response("no", { status: 401 }));
    if (url.endsWith("/rest/v1/rpc/consume_api_quota")) return Promise.resolve(quota());
    return Promise.resolve(google());
  }) as typeof fetch;
  return { fn, calls };
}

const GOOGLE_OK = {
  routes: [
    {
      distanceMeters: 320,
      duration: "251s",
      polyline: { encodedPolyline: "abc" },
      legs: [
        {
          steps: [
            {
              distanceMeters: 200,
              polyline: { encodedPolyline: "s1" },
              startLocation: { latLng: A },
              endLocation: { latLng: B },
              navigationInstruction: { maneuver: "DEPART", instructions: "Head north on Road No. 12" },
            },
          ],
        },
      ],
    },
  ],
};

Deno.test("returns a trimmed walking route", async () => {
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const { fn, calls } = fakeFetch(() => Response.json(GOOGLE_OK));
  const res = await handler(req({ origin: A, destination: B }), fn);
  assertEquals(res.status, 200);
  assertEquals(await res.json(), {
    distanceMeters: 320,
    durationSeconds: 251,
    polyline: "abc",
    warnings: [],
    steps: [{ instruction: "Head north on Road No. 12", maneuver: "DEPART", distanceMeters: 200, polyline: "s1", start: A, end: B }],
  });
  const google = calls.at(-1)!;
  const sent = JSON.parse(String(google.init!.body));
  assertEquals(sent.travelMode, "WALK");
  assertEquals((google.init!.headers as Record<string, string>)["X-Goog-Api-Key"], "k");
});

Deno.test("refuses callers who aren't signed in", async () => {
  const { fn, calls } = fakeFetch(() => Response.json(GOOGLE_OK), false);
  assertEquals((await handler(req({ origin: A, destination: B }), fn)).status, 401);
  assertEquals((await handler(req({ origin: A, destination: B }, ""), fn)).status, 401);
  assertEquals(calls.some((c) => c.url.includes("googleapis")), false);
});

Deno.test("rejects bad input and walks that are too far", async () => {
  const { fn } = fakeFetch(() => Response.json(GOOGLE_OK));
  assertEquals((await handler(req({ origin: A }), fn)).status, 400);
  assertEquals((await handler(req({ origin: { latitude: "17", longitude: 78 }, destination: B }), fn)).status, 400);
  const far = await handler(req({ origin: A, destination: { latitude: 19, longitude: 72.8 } }), fn);
  assertEquals((await far.json()).error.code, "too_far");
});

Deno.test("says not_configured without a key, or when Google refuses the key", async () => {
  Deno.env.delete("GOOGLE_MAPS_API_KEY");
  const { fn } = fakeFetch(() => Response.json(GOOGLE_OK));
  const res = await handler(req({ origin: A, destination: B }), fn);
  assertEquals([res.status, (await res.json()).error.code], [503, "not_configured"]);

  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const refused = fakeFetch(() => new Response("PERMISSION_DENIED", { status: 403 }));
  const r2 = await handler(req({ origin: A, destination: B }), refused.fn);
  assertEquals((await r2.json()).error.code, "not_configured");
});

Deno.test("no_route when Google finds none", async () => {
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const { fn } = fakeFetch(() => Response.json({}));
  const res = await handler(req({ origin: A, destination: B }), fn);
  assertEquals([res.status, (await res.json()).error.code], [404, "no_route"]);
});

Deno.test("rate_limited (429) when the caller's quota is used up, without calling Google", async () => {
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const { fn, calls } = fakeFetch(() => Response.json(GOOGLE_OK), true, () => Response.json({ code: "PT429", message: "rate_limited" }, { status: 429 }));
  const res = await handler(req({ origin: A, destination: B }), fn);
  assertEquals([res.status, (await res.json()).error.code], [429, "rate_limited"]);
  assertEquals(calls.some((c) => c.url.includes("googleapis")), false);
});
