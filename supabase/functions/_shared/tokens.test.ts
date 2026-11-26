import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { generateInviteToken, hashToken } from "./tokens.ts";

Deno.test("generateInviteToken produces a 64-character hex string (32 bytes)", () => {
  const token = generateInviteToken();
  assertEquals(token.length, 64);
  assert(/^[0-9a-f]+$/.test(token));
});

Deno.test("generateInviteToken is not deterministic", () => {
  assertNotEquals(generateInviteToken(), generateInviteToken());
});

Deno.test("hashToken is deterministic and hex-encoded", async () => {
  const hash1 = await hashToken("abc");
  const hash2 = await hashToken("abc");
  assertEquals(hash1, hash2);
  assertEquals(hash1.length, 64);
  assert(/^[0-9a-f]+$/.test(hash1));
});

Deno.test("hashToken never returns the raw token", async () => {
  const token = generateInviteToken();
  const hash = await hashToken(token);
  assertNotEquals(hash, token);
});
