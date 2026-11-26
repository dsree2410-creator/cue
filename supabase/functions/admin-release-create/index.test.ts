import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

// Full happy-path coverage needs a live Supabase project (to mint a real
// access token and evaluate RLS) and real R2 credentials — see
// docs/phase-1-report.md "Not Tested". What's testable without either is
// the request-shape guard logic that runs before any network call.

Deno.test("rejects non-POST methods with 405", async () => {
  const res = await handler(new Request("https://example.com/admin-release-create", { method: "GET" }));
  assertEquals(res.status, 405);
});

Deno.test("rejects a request with no Authorization header with 401", async () => {
  const res = await handler(
    new Request("https://example.com/admin-release-create", {
      method: "POST",
      body: JSON.stringify({}),
    }),
  );
  assertEquals(res.status, 401);
  const body = await res.json();
  assertEquals(body.error.code, "unauthenticated");
});

Deno.test("OPTIONS returns a CORS preflight response", async () => {
  const res = await handler(new Request("https://example.com/admin-release-create", { method: "OPTIONS" }));
  assertEquals(res.status, 204);
});
