# Environment configuration

See `.env.example` for the canonical list of names (values are never committed). This document
says what each one is, who holds it, and how it's used.

## Client-safe (fine to embed in the Android app or the static website build)

| Variable | Used by | Notes |
| --- | --- | --- |
| `SUPABASE_URL` | app, website, portal | Public project URL |
| `SUPABASE_ANON_KEY` | app, website, portal | Subject to RLS; safe to ship in a client bundle |

## Server-only — Supabase project

| Variable | Used by | Notes |
| --- | --- | --- |
| `SUPABASE_PROJECT_REF` | CI/CD, migration scripts | Identifies the hosted project |
| `SUPABASE_DB_PASSWORD` | migration scripts | Direct Postgres connection for `supabase db push` |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Functions only | Bypasses RLS. **Never** in any client bundle, log line, or error response. |
| `SUPABASE_ACCESS_TOKEN` | CI/CD | Supabase CLI/management-API auth for deploys |

## Server-only — Cloudflare R2 (Edge Function secrets)

| Variable | Used by | Notes |
| --- | --- | --- |
| `R2_ACCOUNT_ID`, `R2_ENDPOINT` | `_shared/r2.ts` | Endpoint is derived from the account id if not set explicitly |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | `_shared/r2.ts` | Scoped to **one bucket only** — see below |
| `R2_BUCKET_NAME` | `_shared/r2.ts` | e.g. `cue-releases-dev` / `cue-releases-prod` — one bucket per environment |

The R2 API token behind these credentials must be scoped to object read/write on that one
bucket only, never account-wide. The bucket itself is private with no public bucket access and
no `r2.dev` URL — every access goes through a presigned URL minted by an Edge Function.

## Server-only — Email (Resend, D6)

| Variable | Used by | Notes |
| --- | --- | --- |
| `RESEND_API_KEY` | `_shared/email.ts`, `admin-invite` | |
| `RESEND_FROM_ADDRESS` | same | Must be a domain verified in Resend |
| `SEND_EMAIL_HOOK_SECRET` | `send-email` | Verifies the Standard-Webhooks-format signature GoTrue sends with every auth email event |

## Non-secret but environment-specific

| Variable | Used by | Notes |
| --- | --- | --- |
| `ANDROID_APPLICATION_ID` | documentation / build config | `com.cue.app` (D14). Every release must be signed with the same keystore — losing it means no future release can ever update existing installs. |
| `METRICS_TIMEZONE` | seeds `private.app_config` | `Asia/Kolkata` (D12); changing it is a data UPDATE, not a migration |
| `ADMIN_PORTAL_ORIGINS` | `_shared/cors.ts` | Comma-separated list of allowed origins for admin-only Edge Functions |
| `ADMIN_PORTAL_URL` | `admin-invite` | Base URL used to build the invite-acceptance link |

## Bootstrapping the first Super Admin

Never hardcode an admin email in a migration or seed file (`supabase/seed.sql` is explicitly
local-only and documents this). The intended Phase-1-forward process is a one-off operator script
run with the service role, taking the email and name as CLI arguments or environment variables —
not built as part of this phase's deliverables since it has no schema/RLS implications, but the
`admin_members` table and `admin-accept-invite` contract are exactly what it would call into
(insert one `admin_members` row for a `super_admin`-flagged `auth.users` account created via the
Auth Admin API, bypassing the invite-token flow entirely for that first bootstrap).

## Auth rate limits in use

Configured in `supabase/config.toml` under `[auth.rate_limit]` for local dev
(`sign_in_sign_ups = 30`, `token_refresh = 150`, `otp = 30`, `verify = 30`, per Supabase's
documented per-IP-per-hour defaults at the time of writing). **Not verified against a live
project** in this sandbox — confirm these against current Supabase documentation before relying
on them in production, since GoTrue's defaults have changed across versions.

## Regions (recommendation only — nothing provisioned)

- Supabase project region: **`ap-south-1` (Mumbai)** — closest first-party region to the stated
  India-based user base.
- Cloudflare R2 location hint: **`apac`** — closest available hint at time of writing (no
  Mumbai-specific option). See `docs/decisions.md` for the full reasoning; no hosted resources
  were created without explicit approval, per Section 14 of the master prompt.
