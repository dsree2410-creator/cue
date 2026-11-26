import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

Deno.test("rejects non-POST methods with 405", async () => {
  const res = await handler(new Request("https://example.com/admin-release-set-archived", { method: "GET" }));
  assertEquals(res.status, 405);
});

Deno.test("rejects a request with no Authorization header with 401", async () => {
  const res = await handler(
    new Request("https://example.com/admin-release-set-archived", { method: "POST", body: JSON.stringify({}) }),
  );
  assertEquals(res.status, 401);
});
