#!/usr/bin/env node
// Phase 4 (A2) backend gap: no first-Super-Admin bootstrap script existed
// (docs/environment.md explicitly deferred it in Phase 1 — "not built as
// part of this phase's deliverables"). Without this, there is no way to
// sign in to a real portal at all: admin-accept-invite requires an
// existing super admin to have sent the invite in the first place.
//
// Operator-run, once, with the SERVICE ROLE key — never called from the
// app or the portal, and never given a client-facing route. Bypasses the
// invite-token flow entirely (mirrors exactly what docs/environment.md's
// "Bootstrapping the first Super Admin" section describes): create the
// auth user directly via the Admin API, then insert one admin_members row
// with role = 'super_admin', status = 'active'.
//
// Idempotent: re-running it for an email that's already an admin_members
// row prints what exists and exits cleanly rather than erroring or
// duplicating anything.
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

function env(name, required = true) {
  const v = process.env[name];
  if (!v && required) {
    console.error(`Missing required environment variable: ${name}`);
    console.error("Set it in supabase/.env.local (see .env.example) or export it before running this script.");
    process.exit(1);
  }
  return v;
}

function parseArgs() {
  const args = Object.fromEntries(
    process.argv.slice(2).map((arg) => {
      const [key, ...rest] = arg.replace(/^--/, "").split("=");
      return [key, rest.join("=")];
    }),
  );
  return {
    email: args.email ?? process.env.ADMIN_BOOTSTRAP_EMAIL,
    fullName: args.name ?? process.env.ADMIN_BOOTSTRAP_NAME,
    password: args.password ?? process.env.ADMIN_BOOTSTRAP_PASSWORD,
  };
}

// D13: length >= 8 plus at least one letter and one digit.
function isValidPassword(password) {
  return typeof password === "string" && password.length >= 8 && /[a-zA-Z]/.test(password) && /[0-9]/.test(password);
}

function generatePassword() {
  // 24 random bytes -> base64url is comfortably longer than 8 chars and
  // always contains both letters and digits in practice; regenerate on the
  // rare chance it doesn't, rather than hand-crafting a weaker fallback.
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = randomBytes(24).toString("base64url");
    if (isValidPassword(candidate)) return candidate;
  }
  throw new Error("Could not generate a password meeting the password policy — this should never happen.");
}

async function main() {
  const { email, fullName, password: providedPassword } = parseArgs();

  if (!email || !fullName) {
    console.error("Usage: node bootstrap-super-admin.mjs --email=you@example.com --name=\"Your Name\" [--password=...]");
    console.error("Or set ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_NAME / ADMIN_BOOTSTRAP_PASSWORD in the environment.");
    process.exit(1);
  }

  const normalizedEmail = email.trim().toLowerCase();
  let password = providedPassword;
  let passwordWasGenerated = false;
  if (password) {
    if (!isValidPassword(password)) {
      console.error("--password does not meet the password policy: at least 8 characters, one letter, one digit.");
      process.exit(1);
    }
  } else {
    password = generatePassword();
    passwordWasGenerated = true;
  }

  const supabaseUrl = env("SUPABASE_URL");
  const serviceRoleKey = env("SUPABASE_SERVICE_ROLE_KEY");

  const service = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`Bootstrapping the first super admin against ${supabaseUrl} ...`);

  // Idempotency: the Admin API has no getUserByEmail, so this pages through
  // listUsers the same way admin-invite's own duplicate-email check already
  // does (docs/phase-1-report.md "Remaining Issues" — fine at this scale,
  // an operator script run once, not a hot request path).
  const { data: usersPage, error: listError } = await service.auth.admin.listUsers({ perPage: 1000 });
  if (listError) {
    console.error("Could not list existing users:", listError.message);
    process.exit(1);
  }
  const existingUser = usersPage.users.find((u) => u.email?.toLowerCase() === normalizedEmail);

  if (existingUser) {
    const { data: existingMember, error: memberLookupError } = await service
      .from("admin_members")
      .select("user_id, full_name, role, status")
      .eq("user_id", existingUser.id)
      .maybeSingle();
    if (memberLookupError) {
      console.error("Could not check for an existing admin_members row:", memberLookupError.message);
      process.exit(1);
    }
    if (existingMember) {
      console.log(`${normalizedEmail} is already an admin: role=${existingMember.role}, status=${existingMember.status}. Nothing to do.`);
      process.exit(0);
    }
    console.error(
      `${normalizedEmail} already has an auth account, but no admin_members row, and it isn't ` +
        "this script's job to decide whether that account should become an admin retroactively. " +
        "Use a different email, or handle this account manually.",
    );
    process.exit(1);
  }

  const { data: created, error: createError } = await service.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    app_metadata: { account_type: "admin" },
  });
  if (createError || !created.user) {
    console.error("Could not create the auth user:", createError?.message ?? "unknown error");
    process.exit(1);
  }

  const { error: memberError } = await service.from("admin_members").insert({
    user_id: created.user.id,
    full_name: fullName,
    role: "super_admin",
    status: "active",
  });
  if (memberError) {
    console.error("Auth user was created, but inserting the admin_members row failed:", memberError.message);
    console.error(`Auth user id ${created.user.id} now exists with no admin_members row — clean this up manually before retrying.`);
    process.exit(1);
  }

  console.log(`\nCreated the first super admin: ${fullName} <${normalizedEmail}>`);
  if (passwordWasGenerated) {
    console.log(`Generated password (shown once, not stored anywhere by this script): ${password}`);
  }
  console.log("Sign in at /super-admin/login with this email and password.");
}

main().catch((err) => {
  console.error("Unexpected error:", err);
  process.exit(1);
});
