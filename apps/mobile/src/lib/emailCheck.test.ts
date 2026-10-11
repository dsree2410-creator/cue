import { checkEmailDomain, suggestEmail } from "./emailCheck.ts";

/** A fake DNS-over-HTTPS service: answers by record type. */
function dns(answers: Partial<Record<"MX" | "A" | "AAAA", { Status: number; Answer?: { type: number; data: string }[] }>>) {
  const calls: string[] = [];
  const fn = (async (url: string) => {
    calls.push(String(url));
    const type = new URL(String(url)).searchParams.get("type") as "MX" | "A" | "AAAA";
    return Response.json(answers[type] ?? { Status: 0 });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

describe("email address check (final submission)", () => {
  it("suggests the common provider for a typo", () => {
    expect(suggestEmail("asha@gmial.com")).toBe("asha@gmail.com");
    expect(suggestEmail("asha@gmail.con")).toBe("asha@gmail.com");
    expect(suggestEmail("asha@yaho.co.in")).toBe("asha@yahoo.co.in");
    expect(suggestEmail("asha@gmail.com")).toBeNull();
    expect(suggestEmail("asha@mycompany.in")).toBeNull();
  });

  it("accepts a domain with a mail server, sending only the domain", async () => {
    const { fn, calls } = dns({ MX: { Status: 0, Answer: [{ type: 15, data: "5 gmail-smtp-in.l.google.com." }] } });
    await expect(checkEmailDomain("asha@gmail.com", fn)).resolves.toEqual({ status: "ok" });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("name=gmail.com");
    expect(calls[0]).not.toContain("asha");
  });

  it("rejects a domain that doesn't exist, with a suggestion", async () => {
    const { fn } = dns({ MX: { Status: 3 } });
    await expect(checkEmailDomain("asha@gmial.com", fn)).resolves.toEqual({ status: "bad", reason: "no_domain", suggestion: "asha@gmail.com" });
  });

  it("rejects a domain that accepts no mail (null MX, or no MX and no address)", async () => {
    await expect(checkEmailDomain("a@example.com", dns({ MX: { Status: 0, Answer: [{ type: 15, data: "0 ." }] } }).fn)).resolves.toMatchObject({
      status: "bad",
      reason: "no_mail",
    });
    await expect(checkEmailDomain("a@nomail.example", dns({ MX: { Status: 0 }, A: { Status: 0 }, AAAA: { Status: 0 } }).fn)).resolves.toMatchObject({
      status: "bad",
      reason: "no_mail",
    });
  });

  it("accepts a domain with no MX but an address (mail standards allow it)", async () => {
    await expect(checkEmailDomain("a@small.example", dns({ MX: { Status: 0 }, A: { Status: 0, Answer: [{ type: 1, data: "1.2.3.4" }] } }).fn)).resolves.toEqual({
      status: "ok",
    });
  });

  it("doesn't block when it can't check (offline)", async () => {
    const offline = (async () => {
      throw new Error("Network request failed");
    }) as unknown as typeof fetch;
    await expect(checkEmailDomain("asha@gmail.com", offline)).resolves.toEqual({ status: "unknown" });
  });
});
