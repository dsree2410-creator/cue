# Phase 1 Completion Report — Cue Supabase Backend + Cloudflare R2 + Data/Security Foundation

## Completed

- Repo skeleton: pnpm workspace (`packages/shared`), `supabase/` (migrations, functions, tests,
  seed), `docs/`, `.env.example`, `.gitignore`, `README.md`.
- Design bundle extracted to `design/design_handoff_cue_final/` and read in full; Section 1
  context verified against `CLAUDE_CODE_HANDOFF.md` and the Admin Portal's sample-data constants.
- All Section 4 decisions (D1–D15) confirmed with the product owner before any migration was
  written, plus the R2-signer and region decisions — recorded in `docs/decisions.md`.
- 10 migrations (`supabase/migrations/2026010100000{1..10}.sql`) covering: extensions/private
  schema, app-user schema + signup trigger, admin schema (members/invites/audit log),
  releases/downloads/activity schema + derived-status view, authorization helpers, full RLS
  policy set, service-role grants, all Section 8 RPCs, the admin-member-update RPC, and the
  admin-release-{create,publish,archive} RPCs.
- Every table has RLS enabled; the full Section 6.2 access matrix is implemented with explicit
  policies and column/schema-level grants (no policy = no access, verified both ways).
- 8 Edge Functions (`supabase/functions/*`): `admin-release-create`, `admin-release-publish`,
  `admin-release-set-archived`, `release-download`, `admin-invite`, `admin-accept-invite`,
  `admin-member-update`, `send-email`, plus shared modules in `_shared/` (errors, cors, supabase
  clients, R2 presigning/verification via `aws4fetch` + streamed SHA-256 via `js-sha256`, admin
  guard, audit-log writer, invite tokens, Resend email templates).
- `packages/shared`: Zod schemas (signup, saved place, emergency contact, settings, release
  create, admin invite/accept), `evaluateUpdate` (TypeScript mirror of the SQL update-status
  rule), formatting helpers (`formatBytes`, `apkFileNameFor`, `downloadLinkFor`), a hand-written
  placeholder `database.types.ts` with a `gen:types` script.
- `supabase/seed.sql`: local-dev-only recreation of the design's releases/users/admins sample
  data, clearly marked as never for hosted use.
- Full documentation set in `docs/`: `architecture.md`, `decisions.md`,
  `security-and-rls.md`, `release-and-update-flow.md`, `analytics-metrics.md`,
  `environment.md`.

## Tested (with commands and results)

**Database / RLS (pgTAP)** — run against a native PostgreSQL 16 + `postgresql-16-pgtap`
install (see "Not Tested" for why not `supabase test db`), via `scripts/local_db_test.sh`:

```
$ bash scripts/local_db_test.sh
supabase/tests/001_app_user_data_rls.sql ....... ok   (15 assertions)
supabase/tests/002_signup_trigger.sql .......... ok   (7 assertions)
supabase/tests/003_admin_authorization.sql ..... ok   (24 assertions)
supabase/tests/004_release_constraints.sql ..... ok   (9 assertions)
supabase/tests/005_release_derived_status.sql .. ok   (9 assertions)
supabase/tests/006_update_status.sql ........... ok   (11 assertions)
supabase/tests/007_super_admin_guards.sql ...... ok   (9 assertions)
supabase/tests/008_metrics_and_audit.sql ....... ok   (14 assertions)
supabase/tests/009_admin_release_rpcs.sql ...... ok   (11 assertions)
All tests successful. Files=9, Tests=109. Result: PASS
```

Covers every item in Section 13's pgTAP list: the full RLS matrix across anon / app user A & B /
active admin / active super admin / suspended admin / suspended super admin / invited-but-
unaccepted user; the signup trigger (profile+settings created for app users, skipped for admins,
terms/name required); every release constraint (duplicate code, duplicate name, lower-or-equal
code, invalid format, publish-without-object, oversized APK); derived status (single live,
archive-promotes-next, restore, drafts never public); every `get_app_update_status` case
including the two genuinely tricky ones (skipped mandatory intermediate release; that same
release archived); the self-suspend/self-demote/last-super-admin/cannot-suspend-an-invite guards;
metrics correctness (daily/weekly/monthly counts, percent-change including the null-when-zero
case, downloads today/month-to-date, version distribution percentages); audit-log immutability;
and the export RPC's admin-vs-super-admin distinction with its audit row.

**Shared logic (Vitest)**:

```
$ pnpm --filter @cue/shared run test
✓ src/format.test.ts (7 tests)
✓ src/update.test.ts (8 tests)
✓ src/schemas.test.ts (12 tests)
Test Files 3 passed (3) | Tests 27 passed (27)
```

`update.test.ts` uses the identical cases as `supabase/tests/006_update_status.sql` by design.

**Edge Functions (Deno)**:

```
$ cd supabase/functions && deno test --allow-env --allow-net .
ok | 38 passed | 0 failed
```

Covers: `verifyHookSignature` (accepts a correctly-signed payload; rejects a tampered body, a
signature made with the wrong secret, and missing headers) and `renderRecoveryEmail` (routes
admin accounts to the reset-link template and app users to the 6-digit-code template) for the
`send-email` hook; presign URL shape and expiry for R2 uploads/downloads (`_shared/r2.test.ts`);
token generation/hashing properties; the full Postgres-error-code → HTTP-status mapping in
`_shared/errors.ts`; and, for every function that requires auth, "missing Authorization header →
401" and "wrong HTTP method → 405" (these do not require a live Supabase project because
`requireUser` checks header presence before making any network call).

**Type-checking**: `deno check` passes clean on all 8 function `index.ts` files and all shared
modules (`supabase/functions/deno.json` maps `zod`/`@supabase/supabase-js`/`aws4fetch`/
`js-sha256` to their npm equivalents for the Deno runtime).

**Manual smoke tests** (ad hoc `psql` sessions during development, not part of the automated
suite, but worth recording): end-to-end release lifecycle (create draft → publish → appears as
`live` → archive → next release becomes `live` → restore) and `get_app_update_status` across
anon/authenticated callers, all behaving as designed.

## Not Tested (and why)

- **`supabase start` / the real local Supabase stack** (Postgres+GoTrue+PostgREST+Storage+
  Kong+Realtime via Docker) — this sandbox's organizational egress policy blocks Docker Hub/GHCR
  image pulls (`curl` to `production.cloudfront.docker.com` returns a policy-denied 403,
  confirmed via the proxy's own `/__agentproxy/status` endpoint). **What's needed to verify:**
  run `supabase start && supabase db reset && supabase test db` in an environment with normal
  Docker Hub access — the migrations themselves are unchanged from what ran here, so this should
  succeed, but GoTrue/PostgREST's own request-handling behavior around them has not been
  exercised for real.
- **Actual Supabase Auth flows end-to-end** (sign up via `supabase-js`, OTP email delivery, the
  30-minute expiry actually being enforced by GoTrue, resend invalidating the old code, "sign out
  others" actually revoking other sessions, the Auth Admin API's session-revocation call in
  `admin-member-update`) — all depend on a running GoTrue instance. The *database-side*
  consequences of these flows (trigger behavior, RLS, the guard functions) are pgTAP-tested
  against the `auth.users` table shape directly; the *GoTrue* behavior itself is not.
  **What's needed:** a real `supabase start` or a hosted project, plus a Resend API key to
  observe actual email delivery.
- **Cloudflare R2 integration** (`admin-release-create` → real presigned PUT → `admin-release-
  publish`'s HEAD/signature/SHA-256 checks against a real object) — no R2 bucket or credentials
  exist in this sandbox. `_shared/r2.ts`'s presigning is unit-tested (pure SigV4 signing, no
  network), but nothing was verified against a live bucket. **What's needed:** a dev R2 bucket
  and API token (scoped to that bucket only), then re-run the upload→publish flow with a real
  small test APK.
- **Resend email delivery** — no `RESEND_API_KEY` in this sandbox; `sendEmail()` currently
  no-ops with a console warning when the key is absent (by design, so local dev / testing
  environments without email configured don't hard-fail invite creation). **What's needed:** a
  Resend account and API key, then trigger an invite/reset and confirm the email actually
  arrives with the right content.
- **Supabase security/performance advisors** (Section 13) — require a running local or hosted
  project to query. **What's needed:** run `mcp__Supabase__get_advisors` (or the CLI equivalent)
  once a project exists, and fix or justify every finding.
- **Auth rate limits** — configured in `supabase/config.toml` but never exercised against a live
  GoTrue instance to confirm they actually throttle as configured.
- **APK manifest cross-check** (embedded `versionCode`/package name vs. what the admin typed) —
  not implemented at all; see `docs/release-and-update-flow.md` "Publish-time verification" for
  what *was* implemented (size, ZIP signature, streamed SHA-256) and the recorded alternative
  (verify in CI at build time instead).

No test in this report was claimed without actually running it; everything above marked "Not
Tested" genuinely was not run, and everything in "Tested" was run in this session with the exact
commands shown.

## Issues Found

1. Postgres requires `USAGE` on a schema to call a function in it via a schema-qualified
   reference, *even when* `EXECUTE` is explicitly granted on that specific function — found while
   wiring RLS policies to call `private.is_active_admin()` as the `authenticated` role (see the
   comment in `20260101000005_authorization_helpers.sql`).
2. `GRANT SELECT` on a base table does not extend to a `security_invoker` view built on top of
   it — Postgres treats the view as a separate relation for privilege-checking purposes. Found
   via a failing pgTAP assertion in `009_admin_release_rpcs.sql` ("permission denied for view
   releases_with_status"); fixed by adding an explicit `grant select on
   releases_with_status`.
3. An early draft of the "skipped mandatory intermediate release" `update_status` test tried to
   insert a lower `version_code` *after* a higher one already existed, which the monotonic
   version-code trigger correctly rejected — the test's scenario was backwards, not the
   constraint; fixed by reordering the test's inserts to match real chronology (a mandatory
   build must exist before a later, higher-numbered one supersedes it).
4. The initial "last active super admin" guard test used two super admins and tried to suspend
   one, which mathematically can never trigger the "would leave zero" guard (the acting super
   admin always survives as the "other" one) — see the design note inside
   `007_super_admin_guards.sql`. Rewrote the test to check `private.
   would_remove_last_active_super_admin()` directly, which is the layer that actually needs
   coverage, and documented why the guard is only reachable through self-action inside
   `admin_member_update` today.
5. TypeScript's DOM lib types for `Uint8Array`/`ArrayBuffer` (as shipped with the TypeScript
   version Deno 2.9 bundles) reject a `Uint8Array` where `BufferSource` is expected in
   `crypto.subtle.importKey`/`sign` calls — a known ecosystem friction point, not a Cue-specific
   bug. Fixed with an explicit `.buffer as ArrayBuffer` cast in `send-email/index.ts`.
6. `auth.users.email_confirmed_at` was missing from the hand-built `auth_stub.sql` test fixture
   (it started with a `confirmed_at` column instead, which is a *generated* column derived from
   `email_confirmed_at` in real Supabase) — found when `seed.sql` tried to insert it. Fixed by
   adding the real column and making `confirmed_at` a proper generated column, matching actual
   Supabase schema shape.

## Issues Fixed

All six issues above were fixed in this session (see the corresponding migration/test/fixture
files); the full suite (109 pgTAP + 27 Vitest + 38 Deno) is green as of the final run recorded
in "Tested".

## Remaining Issues

- The GoTrue Auth Admin API call in `admin-member-update` (`service.auth.admin.signOut(userId,
  'global')`) is written against the documented API shape but cast through `as any` because the
  TypeScript types bundled with the `@supabase/supabase-js` version resolved here don't expose a
  by-user-id overload cleanly — this needs to be verified against a real GoTrue instance and the
  cast reconsidered once it can be (see "Not Tested").
- `admin-invite`'s "reject an email that already belongs to an app user" check pages through
  `auth.admin.listUsers()` client-side rather than using a direct lookup, because the JS Admin
  API has no `getUserByEmail`. Fine at Phase 1/MVP scale; worth revisiting if the user base grows
  large enough to make full pagination slow.
- No automated check that the design bundle's copy strings and the backend's error messages
  stay in sync over time — purely a process risk for Phase 2/3, not a Phase 1 defect.

## Architecture Decisions

See `docs/decisions.md` for the full record of every D1–D15 decision (all confirmed with the
product owner before migrations were written), plus the R2-signer choice (`aws4fetch`), the
recommended-but-not-provisioned Supabase region (`ap-south-1`) and R2 location hint (`apac`),
and the local-development workaround for this sandbox's Docker restriction.

## Design Gaps Found

(All also called out inline in `docs/decisions.md` at the relevant D-number.)

- **Admin invite-acceptance page and admin "set new password" landing page** — neither exists in
  the design bundle. `admin-accept-invite`'s request/response contract is built and tested; the
  web page that calls it is Phase 3 work (D5).
- **"Add a place" form and "edit emergency contact" screen** — not in the design; the
  `saved_places`/`emergency_contacts` field sets (D10) were inferred from display copy elsewhere
  in the prototype ("Dr Rao · Wednesdays", "Priya · sister") and the icon inventory, not from an
  actual input form. Confirm the field set with design before building these screens.
- **Website's "No account needed to try" vs. the app's Start-setup-opens-Create-account** (D11)
  — a product/copy decision, no backend impact, flagged for whoever owns the website copy.
- **Sample data inconsistency**: the Admin Portal's `RELEASES` constant shows two releases
  (2.4.0 and 2.3.1) simultaneously marked "Live" — treated as a data bug per D1, not reproduced;
  `supabase/seed.sql` corrects it while preserving every other status shown in the design.

## Files/Areas Changed

Everything in this repository as of this commit is new (Phase 1 starting from an empty
scaffold): `design/`, `supabase/` (`config.toml`, `migrations/`, `functions/`, `tests/`,
`seed.sql`), `packages/shared/`, `docs/`, `scripts/` (local-only test/apply helpers used because
Docker is unavailable here), `package.json`, `pnpm-workspace.yaml`, `.env.example`, `.gitignore`,
`README.md`.

## What Phase 2 Needs From This Phase

**RPCs to call from the Android app** (all in `supabase/migrations/20260101000008_rpcs.sql`):

- `get_app_update_status(installed_version_code integer) → jsonb` — anon + authenticated.
  `{ update_available, update_required, latest: { version_name, version_code, release_notes,
  apk_size_bytes, published_at } | null }`.
- `record_app_activity(p_version_code integer, p_version_name text) → void` — authenticated app
  users only; call on cold start and on returning to foreground.
- Direct table access (all RLS-scoped to the caller's own row): `profiles` (read; `full_name`-
  only update), `user_settings` (full CRUD), `saved_places` (full CRUD, max 20 per user),
  `emergency_contacts` (full CRUD, one per user).

**Edge Function contracts** (all in `supabase/functions/`, all expect `Authorization: Bearer
<access_token>` where noted):

- `POST /release-download?version=latest|<code>&source=in_app` (no auth required, but forward
  the user's token if available for attribution) → 302 redirect to a presigned download URL, or
  404/410 for a nonexistent/non-downloadable release.
- `POST /send-email` — GoTrue Send Email Hook target; the app doesn't call this directly, but
  its behavior (6-digit code vs. reset link, based on `app_metadata.account_type`) determines
  what the app's password-reset screens should expect to receive.

**Zod schemas to reuse** (`packages/shared/src/schemas.ts`): `signUpInputSchema`,
`passwordSchema`, `savedPlaceInputSchema`, `emergencyContactInputSchema`,
`userSettingsInputSchema`. Import via `@cue/shared` once the mobile app is added to the pnpm
workspace.

**Env vars the app needs**: `SUPABASE_URL`, `SUPABASE_ANON_KEY` only (see
`docs/environment.md`) — never the service role key.

**Known constraints to design against**: password policy is length ≥ 8 plus at least one letter
*and* one digit (D13, slightly stricter than the design's "8+ and a number"); email confirmation
is disabled (D7) so a typo'd signup email cannot be recovered via password reset; saved places
are capped at 20 per user; `full_name` is capped at 120 characters.
