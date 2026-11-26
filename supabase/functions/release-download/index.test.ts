import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

function setFakeSupabaseEnv() {
  Deno.env.set("SUPABASE_URL", "https://example.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key");
  Deno.env.set("SUPABASE_ANON_KEY", "test-anon-key");
}

Deno.test("rejects non-GET methods with 405", async () => {
  const res = await handler(new Request("https://example.com/release-download", { method: "POST" }));
  assertEquals(res.status, 405);
});

Deno.test("rejects a non-numeric, non-'latest' version with 400", async () => {
  setFakeSupabaseEnv();
  const res = await handler(new Request("https://example.com/release-download?version=abc"));
  assertEquals(res.status, 400);
});

Deno.test("rejects an unknown source with 400", async () => {
  setFakeSupabaseEnv();
  const res = await handler(new Request("https://example.com/release-download?source=carrier-pigeon"));
  assertEquals(res.status, 400);
});
