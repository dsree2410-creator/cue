import { assertEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

Deno.test("rejects non-POST methods with 405", async () => {
  const res = await handler(new Request("https://example.com/admin-accept-invite", { method: "GET" }));
  assertEquals(res.status, 405);
});

Deno.test("rejects an invalid body (short password) with 400 before touching the database", async () => {
  const res = await handler(
    new Request("https://example.com/admin-accept-invite", {
      method: "POST",
      body: JSON.stringify({ token: "x".repeat(64), password: "short" }),
    }),
  );
  assertEquals(res.status, 400);
});

Deno.test("rejects a non-JSON body with 400", async () => {
  const res = await handler(
    new Request("https://example.com/admin-accept-invite", { method: "POST", body: "not json" }),
  );
  assertEquals(res.status, 400);
});
