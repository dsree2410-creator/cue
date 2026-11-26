#!/usr/bin/env node
// Task 47 — scans the built CLIENT bundle (the only output actually shipped
// to a browser) for anything that looks like a leaked real credential.
// W1: no real Supabase/R2 credentials exist anywhere in this repo, so this
// is a regression guard, not an expectation of finding anything today.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const STATIC_DIR = join(import.meta.dirname, "..", ".next", "static");

const PATTERNS = [
  { name: "Supabase service_role JWT payload", re: /"service_role"/ },
  { name: "Generic JWT-shaped secret (header.payload.signature)", re: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { name: "AWS access key ID", re: /AKIA[0-9A-Z]{16}/ },
  { name: "AWS/R2 secret access key assignment", re: /(?:aws_secret_access_key|r2_secret_access_key)\s*[:=]\s*['"][A-Za-z0-9/+=]{30,}['"]/i },
  { name: "PEM private key block", re: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
  { name: "Stripe-style secret key", re: /sk_live_[A-Za-z0-9]{20,}/ },
  { name: "Resend API key", re: /re_[A-Za-z0-9_]{20,}/ },
  { name: "Cloudflare R2/account API token", re: /(?:CF|CLOUDFLARE)_API_TOKEN\s*[:=]\s*['"][A-Za-z0-9_-]{20,}['"]/i },
  { name: "Generic 'SERVICE_ROLE' env reference", re: /SUPABASE_SERVICE_ROLE_KEY/ },
  { name: "The mock dev password (should stay server-only)", re: /cue-dev-password-only/ },
];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full));
    else if (/\.(js|css|json)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = walk(STATIC_DIR);
let findings = 0;

for (const file of files) {
  const content = readFileSync(file, "utf8");
  for (const { name, re } of PATTERNS) {
    const match = content.match(re);
    if (match) {
      findings += 1;
      console.log(`FOUND: ${name}\n  file: ${file}\n  match: ${match[0].slice(0, 80)}`);
    }
  }
}

console.log(`\nScanned ${files.length} client bundle files for ${PATTERNS.length} secret patterns.`);
if (findings > 0) {
  console.log(`${findings} potential leak(s) found — see above.`);
  process.exit(1);
}
console.log("No leaked secrets found in the client bundle.");
