# Architecture

## Overview

One Supabase project (Postgres + Auth) backs three surfaces, built in later phases:

- **Android app** — app users (visually impaired person, single role). All detection,
  currency recognition, text reading and guiding happen on-device; the backend never sees
  camera frames, audio, or detection output.
- **Public website** — anonymous visitors, reads the latest release and gets a download link.
- **Super Admin portal** — invite-only Cue team members with `admin` or `super_admin` roles.

Cloudflare R2 stores release APKs (never Supabase Storage — see D-R2 in `decisions.md`).

```
                      ┌─────────────────────────┐
                      │   Supabase Postgres      │
                      │  (public / private / auth)│
                      └───────────┬─────────────┘
                                  │ RLS + SECURITY DEFINER RPCs
        ┌─────────────┬──────────┴───────────┬───────────────┐
        │             │                       │               │
   Android app   Public website        Super Admin portal   Edge Functions
   (Phase 2)      (Phase 3)               (Phase 3)          (Deno, this repo)
                                                                    │
                                                             Cloudflare R2
                                                          (release APKs, private)
```

## Why authorization lives in the database, not in application code

Every table has RLS enabled. Admin authority is looked up fresh on every request from
`admin_members.status = 'active'` — never cached in a JWT claim — so suspending an admin takes
effect immediately, even for a session whose access token was issued minutes earlier. See
`docs/security-and-rls.md` for the full policy-by-policy breakdown.

Every privileged mutation (creating/publishing/archiving a release, suspending an admin,
changing a role) is implemented as a `SECURITY DEFINER` Postgres function that:

1. Checks the caller's authorization itself (`private.require_active_admin()` /
   `private.require_active_super_admin()`), so it can never be bypassed by calling the
   function directly instead of going through an Edge Function.
2. Performs the mutation and writes the audit-log row in the same transaction.
3. Is directly testable with pgTAP, independent of any Deno runtime.

Edge Functions are thin wrappers around these RPCs. They exist only for the things SQL cannot
do: presigning Cloudflare R2 URLs, verifying an uploaded object's size/signature/checksum,
calling the Supabase Auth Admin API (session revocation, invite acceptance user creation), and
sending email via Resend. See `supabase/functions/*/index.ts` and Section 7.3 of the master
prompt for the function-by-function breakdown.

## Data model summary

| Concern | Tables | Notes |
| --- | --- | --- |
| App user profile | `profiles`, `user_settings`, `saved_places`, `emergency_contacts` | Created by a trigger on `auth.users` insert; skipped for admin accounts |
| Admin authorization | `admin_members`, `admin_invites`, `admin_audit_log` | See `docs/security-and-rls.md` |
| Releases | `releases`, `releases_with_status` (view) | "Current" is always derived, never stored (D1) |
| Analytics | `release_downloads`, `app_activity_days` | Minimal fields by design — see `docs/analytics-metrics.md` |
| Internal config | `private.app_config` | e.g. the metrics timezone, so it's a data change, not a migration |

Full column-level detail is in the migrations themselves
(`supabase/migrations/2026010100000*.sql`), which are the source of truth — this document
describes shape and intent, not every constraint.

## Request flow examples

**App checks for updates on launch (anon or authenticated, doesn't matter):**
`get_app_update_status(installed_version_code)` → reads `private.current_release()` and
`private.mandatory_update_pending()`, both of which bypass RLS internally (SECURITY DEFINER) so
an anonymous or already-expired session still learns about a mandatory update.

**Admin publishes a release:**
`admin-release-create` Edge Function → `admin_release_create_draft` RPC (creates a `draft` row,
computes the immutable object key) → client PUTs the APK to the presigned R2 URL →
`admin-release-publish` Edge Function verifies the object in R2 (exists, size, ZIP signature,
streamed SHA-256) → `admin_release_publish` RPC flips the row to `published` in one transaction.
A release is never visible to any client until that RPC call succeeds.

**Admin suspends another admin:**
`admin-member-update` Edge Function → `admin_member_update` RPC (self-guard, last-super-admin
guard, the actual status change, the audit row, all in one transaction) → Edge Function then
best-effort revokes the target's sessions via the Auth Admin API (the one thing SQL cannot do).

## Local development without a full `supabase start`

This Phase 1 build ran in a sandbox where Docker image pulls are blocked by organizational
policy, so the real local Supabase stack (Postgres + GoTrue + PostgREST + Storage + Kong) could
not be started. See `docs/decisions.md` → "Local development environment limitation" for how
migrations and pgTAP tests were still run for real against a native PostgreSQL 16 install, and
`docs/phase-1-report.md` → "Not Tested" for exactly what still needs a real `supabase start` (or
a hosted branch) before shipping.
