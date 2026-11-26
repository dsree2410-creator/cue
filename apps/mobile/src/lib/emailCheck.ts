// "Does this email address exist?" — the part Cue can check before sending
// anything (final submission). A mailbox can only really be proven by
// sending it a code (the sign-up code); before that, Cue checks that the
// domain after the @ exists and accepts mail, and catches common typos.
//
// The lookup uses Google's public DNS-over-HTTPS service with the domain
// only (never the whole address) — no key, no Cue server involved.

/** Common providers in India, for "Did you mean…?" on a typo. */
const COMMON_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "yahoo.co.in",
  "yahoo.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "rediffmail.com",
  "protonmail.com",
  "proton.me",
  "zoho.com",
  "aol.com",
];

export type EmailCheck =
  | { status: "ok" }
  /** The domain doesn't exist, or exists but can't receive mail. */
  | { status: "bad"; reason: "no_domain" | "no_mail"; suggestion: string | null }
  /** Couldn't check (offline, lookup failed): don't block, the code email is the real test. */
  | { status: "unknown" };

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
      // Two swapped letters ("gmial") count as one slip.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) dp[i]![j] = Math.min(dp[i]![j]!, dp[i - 2]![j - 2]! + 1);
    }
  }
  return dp[a.length]![b.length]!;
}

/** "you@gmial.com" → "you@gmail.com"; null when the domain is fine or nothing is close. */
export function suggestEmail(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const domain = email.slice(at + 1).toLowerCase().trim();
  if (!domain || COMMON_DOMAINS.includes(domain)) return null;
  const best = COMMON_DOMAINS.map((d) => ({ d, n: editDistance(domain, d) })).sort((x, y) => x.n - y.n)[0]!;
  return best.n > 0 && best.n <= 2 ? `${email.slice(0, at)}@${best.d}` : null;
}

interface DohAnswer {
  Status?: number;
  Answer?: { type: number; data: string }[];
}

const DNS = { MX: 15, A: 1, AAAA: 28 } as const;

/** Is there a mail server (or, as mail standards allow, an address) for the domain? */
export async function checkEmailDomain(email: string, fetchFn: typeof fetch = fetch, timeoutMs = 5000): Promise<EmailCheck> {
  const domain = email.slice(email.lastIndexOf("@") + 1).toLowerCase().trim();
  if (!domain) return { status: "bad", reason: "no_domain", suggestion: null };
  const lookup = async (type: keyof typeof DNS): Promise<DohAnswer> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchFn(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`, {
        headers: { Accept: "application/dns-json" },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`DNS lookup failed: ${res.status}`);
      return (await res.json()) as DohAnswer;
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    const mx = await lookup("MX");
    // 3 = NXDOMAIN: no such domain.
    if (mx.Status === 3) return { status: "bad", reason: "no_domain", suggestion: suggestEmail(email) };
    if (mx.Status !== 0) return { status: "unknown" };
    const servers = (mx.Answer ?? []).filter((a) => a.type === DNS.MX);
    // "0 ." is a null MX: the domain says it accepts no mail.
    if (servers.some((a) => a.data.trim() !== "0 .")) return { status: "ok" };
    if (servers.length) return { status: "bad", reason: "no_mail", suggestion: suggestEmail(email) };
    // No MX record: mail falls back to the domain's own address.
    const a = await lookup("A");
    if ((a.Answer ?? []).some((r) => r.type === DNS.A)) return { status: "ok" };
    const aaaa = await lookup("AAAA");
    if ((aaaa.Answer ?? []).some((r) => r.type === DNS.AAAA)) return { status: "ok" };
    return { status: "bad", reason: "no_mail", suggestion: suggestEmail(email) };
  } catch {
    return { status: "unknown" };
  }
}
