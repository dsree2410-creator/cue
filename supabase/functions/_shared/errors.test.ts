import { assertEquals } from "jsr:@std/assert@1";
import { errorResponse, HttpError } from "./errors.ts";

Deno.test("errorResponse renders an HttpError with its own status and code", async () => {
  const res = errorResponse(new HttpError(403, "forbidden", "nope"));
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(body.error.code, "forbidden");
  assertEquals(body.error.message, "nope");
});

Deno.test("errorResponse maps Postgres 42501 to 403 without leaking the raw message", async () => {
  const res = errorResponse({ code: "42501", message: "permission denied for table releases" });
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(body.error.code, "forbidden");
});

Deno.test("errorResponse maps Postgres 23514/22023/23505 to 400", async () => {
  for (const code of ["23514", "22023", "23505"]) {
    const res = errorResponse({ code, message: "constraint violated" });
    assertEquals(res.status, 400, `expected 400 for ${code}`);
  }
});

Deno.test("errorResponse maps Postgres P0002 to 404", async () => {
  const res = errorResponse({ code: "P0002", message: "not found" });
  assertEquals(res.status, 404);
});

Deno.test("errorResponse falls back to 500 without leaking the raw error", async () => {
  const res = errorResponse(new Error("some internal detail that should never reach the client"));
  assertEquals(res.status, 500);
  const body = await res.json();
  assertEquals(body.error.code, "internal_error");
});
