# Cue — Phase 1 decisions

This document records every open decision from the Phase 1 prompt (Section 4), the confirmed
answer, and any discrepancy found between the design bundle and the master prompt's assumed
context. It is the single place Phase 2/3 should check before assuming how something behaves.

Confirmed with the product owner on 2026-09-16, before any migration was written.

---

## Context verification (Section 0/1)

`design/design_handoff_cue_final/CLAUDE_CODE_HANDOFF.md` was read in full, along with the
`VERSIONS` / `RELEASES` / `ACTIVE` / `USERS` / `ADMINS` constants in
`cue-web-admin/Cue Admin Portal.dc.html`. The product context in Section 1 of the prompt is
accurate: three surfaces on one Supabase backend, app users are a single role, admin portal has
Admin/Super admin roles, and the sample data does show **two releases marked `Live`** at once
(2.4.0 and 2.3.1) — confirming the exact inconsistency D1 describes. No `MVP-doc-version1.docx`
was present in the uploaded bundle; per Section 0.2 it is not the source of truth regardless, so
its absence has no scope impact.

---

## D1 — Meaning of "Live"

**Decision:** Accept default. The sample data's two simultaneous "Live" releases is a data bug,
not a spec. Exactly one release is ever *current*: the published, non-archived release with the
highest `version_code`. Every other published, non-archived release displays `Superseded`.
Archived releases display `Archived`. This status is **derived** (a view/function), never a stored
editable column — see `supabase/migrations/..._releases.sql` and the `releases_with_status` view.

## D2 — Rollback

**Decision:** Accept default. Archiving the current release automatically promotes the
next-highest published, non-archived release to current. History is never deleted (`archived` is
a state, not a delete). **Documented risk:** Android refuses to install a lower `versionCode` over
a higher one already installed (`INSTALL_FAILED_VERSION_DOWNGRADE`). A user who already installed
the now-archived build cannot be moved back down by the app; the only real fix for them is a new
release with a higher `versionCode` than what they have installed. This is why `version_code` is
monotonic and never reused (enforced in `admin-release-create` and in a DB constraint/trigger).

## D3 — Mandatory updates and minimum supported version

**Decision:** Accept default. No `minimum_supported_version_code` column is added in Phase 1. An
update is:
- **required** if any `published`, non-archived release with `version_code` greater than the
  installed code has `is_mandatory = true` (covers a user who skipped a mandatory build), else
- **available** if the current release's `version_code` is greater than the installed code, else
- neither.

`get_app_update_status` returns `update_available` and `update_required` as two independent
booleans so a future `minimum_supported_version_code` column can be introduced later without
changing the function's contract or any client code.

**Edge case — a skipped mandatory release that is later archived:** archiving removes it from "any
published, non-archived release" in the `update_required` computation, so an archived mandatory
release no longer forces an update by itself. If the *current* release is itself mandatory,
`update_required` is still true through the normal "installed < current, current mandatory" path.
This rule is tested explicitly in `supabase/tests/012_update_status.sql`.

## D4 — Admin vs Super admin permissions not stated in the design

**Decision:** Accept default.
- Both roles: read Dashboard, Recent releases, Release management, App users, Admins list; create
  drafts, upload, and publish releases; copy links.
- Super admin only: archive/restore releases; invite/resend/revoke invites; suspend/restore/change
  role of admins; export the app user list (personal data).
- A Super admin can never suspend or demote **themselves** (`admin-member-update` rejects
  `target_user_id = auth.uid()` for those actions).
- The system must never be left with zero active Super admins — enforced in
  `private.would_remove_last_active_super_admin()`, checked before any suspend/demote/role-change.

## D5 — Invite flow

**Decision:** Accept default. Supabase's built-in invite-by-email is not used because its
link/OTP expiry is a single project-wide setting, and that setting must stay at 30 minutes for
password resets (design requirement). Instead:
- `admin_invites` stores `token_hash` = SHA-256 of a random 32-byte token (the raw token is
  returned to the caller once, at creation/resend time, and is never stored).
- Invites expire 7 days after creation (or after the most recent resend, which rotates the token
  and resets `expires_at`).
- Only one **open** (unaccepted, unrevoked, unexpired) invite per email — enforced with a partial
  unique index on `lower(email)`.
- If "Send invite email now" is off, the invite row is created (status derives to `Invited`) but
  `admin-invite`'s `send` sub-action is what actually calls Resend; the first send happens when the
  admin uses "Resend invite" from the Admins page.
- Inviting an email that already has an app-user account (a row in `auth.users` without
  `app_metadata.account_type = 'admin'`) is rejected with a generic, non-account-confirming error
  (see D-password-reset below for why the wording matters).

**Design gap (flagged for Phase 3):** neither the invite-acceptance page nor the "set your admin
password" landing page appears anywhere in the design bundle. `admin-accept-invite` is built and
tested as an Edge Function contract; the web page that calls it does not exist yet.

## D6 — Email delivery

**Decision:** **Resend** (confirmed by product owner), via a Supabase Auth **Send Email Hook**
(Edge Function `send-email`) plus direct Resend API calls from `admin-invite` for invite mail.
Rationale for the Hook approach: Supabase's built-in email sender is documented as being for
testing only and rate-limited; a Send Email Hook lets us intercept every auth email
(signup-not-used-here, recovery, email-change) and render the right template per audience — the
app's 6-digit code vs. the portal's magic-link-style reset — instead of Supabase's one shared
recovery template. This matches current Supabase documentation for customizing auth emails
(Auth Hooks → "Send Email" hook, verified against the CLI's `[auth.hook.send_email]` config
surface used in `supabase/config.toml`).
**Not verified in this sandbox:** an actual Resend send, because no `RESEND_API_KEY` exists here
and outbound HTTPS to arbitrary third-party APIs is not something to exercise without a real key.
The hook's signature verification and payload shaping are unit-tested with a mocked Resend client.

## D7 — Email confirmation on sign-up

**Decision:** Accept default. `enable_confirmations = false` in `supabase/config.toml`.
**Risk (documented per Section 4):** a typo'd email address is never caught, and that user can
never complete `forgot`/`reset` (the 6-digit code has nowhere to arrive) and support has no email
trail to fall back on. If the product later wants confirmation, the design needs a new "verify
your email" screen between signup and permissions — not built here.

## D8 — Device-local data

**Decision:** Accept default. Alert log, recent destinations/searches, pairing state, permissions,
and practice progress are never sent to or stored in Supabase. Only `profiles`, `user_settings`,
`saved_places`, and `emergency_contacts` sync. No table for log/searches/pairing/practice exists in
any migration.

## D9 — Web companion

**Decision:** Accept default. Out of scope. Nothing in the schema, RLS, or Edge Functions assumes
a "web session for app users" — app users authenticate as `authenticated` role via the same
Supabase Auth project the mobile app will use, so a future web companion is not blocked, just not
built.

## D10 — Saved place and emergency contact fields

**Decision:** Accept default minimal fields (see `supabase/migrations/..._app_user_data.sql`):
- `saved_places`: `label`, `icon` (enum: `house`, `briefcase`, `train-front`, `stethoscope`,
  `coffee`, `map-pin`), `address_text`, `latitude`, `longitude`, optional `note`, `sort_order`.
  Walk time is computed on-device and never stored.
- `emergency_contacts`: one row per user — `name`, `relationship`, `phone_e164`.

**Design gap (flagged for Phase 3):** there is no "Add a place" form or "edit emergency contact"
screen anywhere in `Cue Prototype.dc.html`. Field choices above are inferred from the "Places" and
"Settings" screens' *display* copy (e.g. "Dr Rao · Wednesdays", "Priya · sister") and the icon set
listed in the handoff's icon inventory (§6, "Mobile app" list: house, briefcase, train-front,
stethoscope, coffee, map-pin, banknote...). Confirm field set with design before building the forms.

## D11 — Website copy conflict

**Decision:** Accept default. Flagged only; no backend impact. The website's "No account needed to
try" versus the app's Start setup opening Create account is a product/marketing decision for
Phase 3 (website copy), not something the backend can resolve.

## D12 — Metrics timezone

**Decision:** Accept default. `Asia/Kolkata`, stored as a single row in a small
`private.app_config` key/value table (`metrics_timezone`), read by every metrics RPC via
`private.metrics_timezone()` — never hardcoded inline in a query. Changing it later is a one-row
UPDATE, not a migration.

## D13 — Password policy

**Decision:** Accept default, with the mismatch documented here as required. Design requires
"8+ characters and a number." Supabase's local/hosted password policy (`password_requirements` in
`config.toml`, equivalently the Auth dashboard's "Password Requirements" setting) only offers:
`no_letter_case_digit` requirements are not configurable per-character-class beyond fixed presets;
the closest available preset that guarantees a digit is `letters_digits` (requires at least one
letter **and** one digit). **Mismatch:** this is strictly stronger than the design (design does not
require a letter), so no design-compliant password is ever rejected by this policy — it only
rejects passwords Cue's own design already disallows implicitly (all-digit passwords), which is
actually a security improvement. Minimum length is set to 8, matching the design exactly.

## D14 — Android identity

**Decision:** Android `applicationId` = **`com.cue.app`** (confirmed by product owner). Recorded
here, not in source, migrations, or seed data. **Risk (must be repeated to whoever owns the
release pipeline):** every release must be signed with the same keystore; losing that keystore
means no future release can ever update existing installs — those users would have to uninstall
and reinstall, losing all on-device state (saved-place cache, pairing, practice progress). Keystore
generation/custody is out of scope for Phase 1.

## D15 — Public download domain

**Decision:** Accept default — **placeholder for Phase 1** (confirmed by product owner: the
`cue.app` domain is not yet confirmed as owned/controlled). The `release-download` Edge Function is
the actual download mechanism in Phase 1; mapping `releases.cue.app` to it (custom domain + DNS +
TLS in front of the Edge Function, or a Cloudflare Worker route) is Phase 3/4 deployment work.
Nothing in the schema or functions hardcodes that hostname — `docs/release-and-update-flow.md`
shows the real Edge Function URL shape and the eventual pretty-domain mapping as a follow-up.

---

## Additional decisions not enumerated as D-numbers but required by Section 4/7/14

### R2 SigV4 signer

**Decision:** [`aws4fetch`](https://github.com/mhart/aws4fetch) — a ~5 KB, zero-dependency,
Web-standard-`fetch`-based SigV4 signer designed for exactly this use case (Cloudflare
Workers/Deno Edge runtimes talking to S3-compatible APIs like R2). It has no Node-specific APIs, so
it runs unmodified in Supabase's Deno Edge Function runtime, unlike the full `@aws-sdk/*` packages
which pull in Node built-ins that need polyfills under Deno. Used from
`supabase/functions/_shared/r2.ts` to presign PUT (upload) and GET (download) URLs.

### Supabase region / R2 location hint

**Recommendation (not provisioned — no hosted resources created without approval, per Section
14):** Supabase region **`ap-south-1` (Mumbai)** — closest first-party Supabase region to the
stated user base (India-based, `Asia/Kolkata` metrics timezone). Cloudflare R2 location hint
**`apac`** (Cloudflare does not offer a Mumbai-specific hint at the time of writing; `apac` is the
closest available and keeps R2↔Supabase latency reasonable for presigned-URL round trips, though
the browser/device talks to R2 directly for the actual upload/download bytes so this mostly affects
API/manifest-parsing latency inside the Edge Function).

### Local development environment limitation (not a product decision, but affects verification)

This Phase 1 build ran in a sandboxed container where **Docker Hub / GHCR image pulls are blocked
by organizational egress policy** (confirmed via the proxy's `/__agentproxy/status` endpoint:
`connect_rejected` / `403` on `production.cloudfront.docker.com`). `supabase start` cannot boot the
local stack (Postgres+GoTrue+PostgREST+Storage+Realtime+Kong images) here. To still validate real
SQL behavior rather than only reading it, migrations and pgTAP tests were run against a **native
PostgreSQL 16 + `postgresql-16-pgtap`** install (via `apt`), with a minimal, clearly-labeled
`supabase/tests/_fixtures/auth_stub.sql` that recreates just enough of Supabase's `auth` schema
(`auth.users`, `auth.uid()`, `auth.role()`, `auth.jwt()`, the `anon`/`authenticated`/`service_role`
roles) for RLS and trigger tests to run for real. This fixture is a **test-only** file, never part
of the applied migration history, and is not a substitute for running the actual Supabase stack
before shipping. Edge Functions were type-checked and unit-tested with Deno directly (installed
from GitHub Releases, which was reachable). See `docs/phase-1-report.md` → "Not Tested" for the
exact list of things that still need a real `supabase start` or a hosted branch to verify.
