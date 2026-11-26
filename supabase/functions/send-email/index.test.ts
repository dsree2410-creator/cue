import { assertEquals } from "jsr:@std/assert@1";
import { handler, renderRecoveryEmail, renderSignupEmail, verifyHookSignature } from "./index.ts";

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(id: string, timestamp: string, body: string, keyBytes: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey("raw", keyBytes.buffer as ArrayBuffer, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`).buffer as ArrayBuffer);
  return `v1,${base64Url(new Uint8Array(mac))}`;
}

Deno.test("verifyHookSignature accepts a correctly signed payload", async () => {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = `v1,whsec_${base64Url(keyBytes)}`;
  const body = JSON.stringify({ hello: "world" });
  const id = "msg_123";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await sign(id, timestamp, body, keyBytes);

  const ok = await verifyHookSignature(body, { id, timestamp, signature }, secret);
  assertEquals(ok, true);
});

Deno.test("verifyHookSignature rejects a tampered body", async () => {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = `v1,whsec_${base64Url(keyBytes)}`;
  const id = "msg_123";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await sign(id, timestamp, JSON.stringify({ hello: "world" }), keyBytes);

  const ok = await verifyHookSignature(JSON.stringify({ hello: "tampered" }), { id, timestamp, signature }, secret);
  assertEquals(ok, false);
});

Deno.test("verifyHookSignature rejects a signature made with the wrong secret", async () => {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const wrongKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = `v1,whsec_${base64Url(keyBytes)}`;
  const body = JSON.stringify({ hello: "world" });
  const id = "msg_123";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await sign(id, timestamp, body, wrongKeyBytes);

  const ok = await verifyHookSignature(body, { id, timestamp, signature }, secret);
  assertEquals(ok, false);
});

Deno.test("verifyHookSignature rejects a correctly signed but old (replayed) request", async () => {
  const keyBytes = crypto.getRandomValues(new Uint8Array(32));
  const secret = `v1,whsec_${base64Url(keyBytes)}`;
  const body = JSON.stringify({ hello: "world" });
  for (const offset of [-301, 301]) {
    const timestamp = String(Math.floor(Date.now() / 1000) + offset);
    const signature = await sign("msg_old", timestamp, body, keyBytes);
    assertEquals(await verifyHookSignature(body, { id: "msg_old", timestamp, signature }, secret), false);
  }
});

Deno.test("verifyHookSignature rejects missing headers", async () => {
  const ok = await verifyHookSignature("{}", { id: null, timestamp: "1", signature: "v1,x" }, "v1,whsec_AA==");
  assertEquals(ok, false);
});

Deno.test("renderRecoveryEmail sends the 6-digit code template to an app user", () => {
  const email = renderRecoveryEmail({
    user: { email: "user@example.com" },
    email_data: {
      token: "123456",
      token_hash: "hash",
      redirect_to: "https://admin.cue.app/reset",
      email_action_type: "recovery",
      site_url: "https://cue.app",
    },
  });
  assertEquals(email.to, "user@example.com");
  assertEquals(email.html.includes("123456"), true);
});

Deno.test("renderRecoveryEmail sends the reset-link template to an admin account", () => {
  const email = renderRecoveryEmail({
    user: { email: "admin@cue.app", app_metadata: { account_type: "admin" } },
    email_data: {
      token: "123456",
      token_hash: "abc123hash",
      redirect_to: "https://admin.cue.app/reset",
      email_action_type: "recovery",
      site_url: "https://cue.app",
    },
  });
  assertEquals(email.to, "admin@cue.app");
  assertEquals(email.html.includes("abc123hash"), true);
  assertEquals(email.html.includes("123456"), false);
});

Deno.test("renderSignupEmail sends the 6-digit sign-up code (final submission)", () => {
  const email = renderSignupEmail({
    user: { email: "asha@example.com" },
    email_data: { token: "482913", token_hash: "h", redirect_to: "", email_action_type: "signup", site_url: "" },
  });
  assertEquals(email.to, "asha@example.com");
  assertEquals(email.subject, "Your Cue sign-up code");
  assertEquals(email.html.includes("482913"), true);
});

Deno.test("handler rejects non-POST requests with 405", async () => {
  const res = await handler(new Request("https://example.com/send-email", { method: "GET" }));
  assertEquals(res.status, 405);
});

Deno.test("handler returns 500 when SEND_EMAIL_HOOK_SECRET is not configured", async () => {
  Deno.env.delete("SEND_EMAIL_HOOK_SECRET");
  const res = await handler(
    new Request("https://example.com/send-email", { method: "POST", body: "{}" }),
  );
  assertEquals(res.status, 500);
});

Deno.test("handler rejects a request with an invalid signature", async () => {
  Deno.env.set("SEND_EMAIL_HOOK_SECRET", "v1,whsec_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
  const res = await handler(
    new Request("https://example.com/send-email", {
      method: "POST",
      headers: { "webhook-id": "x", "webhook-timestamp": "1", "webhook-signature": "v1,bm90YXJlYWxzaWc=" },
      body: "{}",
    }),
  );
  assertEquals(res.status, 401);
  Deno.env.delete("SEND_EMAIL_HOOK_SECRET");
});
