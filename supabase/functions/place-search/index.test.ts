import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

Deno.env.set("SUPABASE_URL", "https://example.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon");

const HERE = { latitude: 17.37, longitude: 78.53 };

function req(body: unknown, auth = "Bearer user-jwt"): Request {
  return new Request("https://example.com/place-search", {
    method: "POST",
    headers: { "content-type": "application/json", ...(auth ? { Authorization: auth } : {}) },
    body: JSON.stringify(body),
  });
}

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

const place = (n: number) => ({
  id: `p${n}`,
  displayName: { text: `Apollo Pharmacy ${n}` },
  shortFormattedAddress: `Dilsukhnagar Main Rd ${n}`,
  location: { latitude: 17 + n, longitude: 78.53 },
});

Deno.test("returns at most five places, nearest-biased to the user", async () => {
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const { fn, calls } = fakeFetch(() => Response.json({ places: [1, 2, 3, 4, 5, 6, 7].map(place) }));
  const res = await handler(req({ query: " Apollo Pharmacy ", near: HERE }), fn);
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.places.length, 5);
  assertEquals(body.places[0], { id: "p1", name: "Apollo Pharmacy 1", address: "Dilsukhnagar Main Rd 1", latitude: 18, longitude: 78.53 });
  const sent = JSON.parse(String(calls.at(-1)!.init!.body));
  assertEquals(sent.textQuery, "Apollo Pharmacy");
  assertEquals(sent.locationBias.circle.center, HERE);
  assertEquals(sent.regionCode, "IN");
});

Deno.test("works without a location, and skips places with no position", async () => {
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const { fn, calls } = fakeFetch(() => Response.json({ places: [{ id: "x", displayName: { text: "No location" } }, place(1)] }));
  const res = await handler(req({ query: "bus stand" }), fn);
  assertEquals((await res.json()).places.map((p: { id: string }) => p.id), ["p1"]);
  assertEquals("locationBias" in JSON.parse(String(calls.at(-1)!.init!.body)), false);
});

Deno.test("an empty result is an empty list, not an error", async () => {
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const { fn } = fakeFetch(() => Response.json({}));
  const res = await handler(req({ query: "zzzz" }), fn);
  assertEquals([res.status, await res.json()], [200, { places: [] }]);
});

Deno.test("refuses callers who aren't signed in, and bad input", async () => {
  const { fn, calls } = fakeFetch(() => Response.json({}), false);
  assertEquals((await handler(req({ query: "bus stand" }), fn)).status, 401);
  const ok = fakeFetch(() => Response.json({}));
  assertEquals((await handler(req({ query: "a" }), ok.fn)).status, 400);
  assertEquals((await handler(req({ query: "bus", near: { latitude: "x" } }), ok.fn)).status, 400);
  assertEquals(calls.some((c) => c.url.includes("googleapis")), false);
});

Deno.test("not_configured without a key, or when Google refuses it", async () => {
  Deno.env.delete("GOOGLE_MAPS_API_KEY");
  const { fn } = fakeFetch(() => Response.json({}));
  assertEquals((await (await handler(req({ query: "bus stand" }), fn)).json()).error.code, "not_configured");
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const refused = fakeFetch(() => new Response("PERMISSION_DENIED", { status: 403 }));
  assertEquals((await (await handler(req({ query: "bus stand" }), refused.fn)).json()).error.code, "not_configured");
});

Deno.test("rate_limited (429) when the caller's quota is used up, without calling Google", async () => {
  Deno.env.set("GOOGLE_MAPS_API_KEY", "k");
  const { fn, calls } = fakeFetch(() => Response.json({}), true, () => Response.json({ code: "PT429", message: "rate_limited" }, { status: 429 }));
  const res = await handler(req({ query: "bus stand" }), fn);
  assertEquals([res.status, (await res.json()).error.code], [429, "rate_limited"]);
  assertEquals(calls.some((c) => c.url.includes("googleapis")), false);
});
