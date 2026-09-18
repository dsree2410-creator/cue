import { assertStringIncludes } from "jsr:@std/assert@1";
import { sendEmail } from "./email.ts";

Deno.test("sendEmail logs the actual HTML content when Resend isn't configured (local dev without a real provider)", async () => {
  Deno.env.delete("RESEND_API_KEY");
  Deno.env.delete("RESEND_FROM_ADDRESS");

  const logs: string[] = [];
  const originalWarn = console.warn;
  console.warn = (...args: unknown[]) => logs.push(args.join(" "));

  try {
    await sendEmail({ to: "someone@example.com", subject: "Your Cue password reset code", html: "<p>Your code is <b>123456</b></p>" });
  } finally {
    console.warn = originalWarn;
  }

  const logged = logs.join("\n");
  assertStringIncludes(logged, "someone@example.com");
  assertStringIncludes(logged, "Your Cue password reset code");
  assertStringIncludes(logged, "123456");
});
