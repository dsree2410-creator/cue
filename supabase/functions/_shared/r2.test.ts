import { assert, assertEquals } from "jsr:@std/assert@1";
import { presignDownload, presignUpload } from "./r2.ts";

// presignUpload/presignDownload only do local SigV4 signing (aws4fetch) —
// no network call — so they're fully testable with fake credentials.

function setFakeR2Env() {
  Deno.env.set("R2_ACCOUNT_ID", "test-account");
  Deno.env.set("R2_ACCESS_KEY_ID", "test-access-key-id");
  Deno.env.set("R2_SECRET_ACCESS_KEY", "test-secret-access-key");
  Deno.env.set("R2_BUCKET_NAME", "cue-releases-test");
}

Deno.test("presignUpload signs a PUT URL for the exact object key with an expiry", async () => {
  setFakeR2Env();
  const url = await presignUpload("android/releases/240/cue-2.4.0-240.apk", 1000);
  const parsed = new URL(url);
  assert(parsed.pathname.endsWith("/cue-releases-test/android/releases/240/cue-2.4.0-240.apk"));
  assertEquals(parsed.searchParams.get("X-Amz-Expires"), String(15 * 60));
  assert(parsed.searchParams.has("X-Amz-Signature"));
});

Deno.test("presignDownload signs a GET URL with a short expiry and a content-disposition filename", async () => {
  setFakeR2Env();
  const url = await presignDownload("android/releases/240/cue-2.4.0-240.apk", "cue-2.4.0-240.apk");
  const parsed = new URL(url);
  assertEquals(parsed.searchParams.get("X-Amz-Expires"), String(5 * 60));
  assert(parsed.searchParams.get("response-content-disposition")?.includes("cue-2.4.0-240.apk"));
});

Deno.test("presignUpload throws a clear error when R2 credentials are not configured", async () => {
  for (const key of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"]) {
    Deno.env.delete(key);
  }
  let threw = false;
  try {
    await presignUpload("k", 1);
  } catch {
    threw = true;
  }
  assert(threw);
});
