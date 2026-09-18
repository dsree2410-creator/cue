# Hosted Supabase setup (Phase 4, live infra)

Supersedes the "run everything locally including `supabase start`" path in
`docs/local-setup.md` for anyone connecting to the **real, hosted** Cue
Supabase project instead of a local Docker stack. The apps themselves don't
care which one they talk to — same env var names either way — this is only
about which values go in them and which one-time dashboard steps a hosted
project needs that `supabase/config.toml` handles automatically for a local
one.

## What already exists (done from this session, via the Supabase/Cloudflare
MCP connections — nothing here needs re-doing)

- **Project**: `cue-production`, ref `ywzipismjtmoirekpyco`, region
  `ap-south-1` (Mumbai), org `divyasree org`. (An earlier, empty `Cue`
  project in `ap-southeast-2` — ref `hmnagjpkulbboypiupiv` — was left in
  place rather than deleted, since no delete-project tool was available;
  it's harmless to ignore or delete via the dashboard yourself.)
- **Database**: all 16 migrations in `supabase/migrations/` applied, in
  order (`20260101000001` through `20260101000016`). `get_advisors`
  (security + performance) run afterward — every finding is either
  intentional-by-design (documented in the migrations themselves) or fixed
  by migrations 015/016.
- **Edge Functions**: all 9 deployed and `ACTIVE` — `admin-accept-invite`,
  `admin-invite`, `admin-member-update`, `admin-release-create`,
  `admin-release-publish`, `admin-release-reissue-upload`,
  `admin-release-set-archived`, `release-download`, `send-email`.

## What only you can do (dashboard access / your own machine)

### 1. Auth settings — Authentication → Settings (or Providers → Email)

`supabase/config.toml`'s `[auth]` / `[auth.email]` / `[auth.rate_limit]`
sections apply automatically to a local `supabase start` stack but **not**
to a hosted project — set these by hand once, matching those same values:

| Setting | Value | Why |
|---|---|---|
| Confirm email (signup confirmation) | **Off** | D7 — MVP tradeoff, documented in `docs/decisions.md` |
| Minimum password length | 8 | D13 |
| Password requirements | "Letters and digits" | D13 |
| OTP / recovery link expiry | 1800 seconds (30 min) | matches the app's 6-digit code and the portal's reset link |
| Rate limits — sign in/up, token refresh, OTP, verify | 30 / 150 / 30 / 30 | `docs/environment.md` "Auth rate limits" |
| Site URL | `http://localhost:3000` (while you're running the web app locally) | |
| Additional redirect URLs | `http://localhost:3000` | needed for the portal's password-reset link |

### 2. Auth "Send Email" hook — Authentication → Hooks

Point it at the deployed function so GoTrue calls it instead of Supabase's
own test-only email:

- URL: `https://ywzipismjtmoirekpyco.supabase.co/functions/v1/send-email`
- Secret: generate one in **Standard Webhooks** format and use the *same*
  value in both places (the hook config and the function's own secret,
  next section):
  ```
  node -e "console.log('v1,whsec_' + require('crypto').randomBytes(32).toString('base64'))"
  ```

### 3. Edge Function secrets — Project Settings → Edge Functions → Secrets

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are
injected automatically for every hosted Edge Function — do not set them.
Add these:

| Secret | Value |
|---|---|
| `SEND_EMAIL_HOOK_SECRET` | the same `v1,whsec_...` value from step 2 |
| `ADMIN_PORTAL_URL` | `http://localhost:3000/super-admin` |
| `ADMIN_PORTAL_ORIGINS` | `http://localhost:3000` |
| `RESEND_API_KEY` / `RESEND_FROM_ADDRESS` | optional — leave both unset and `send-email`/`admin-invite` will log the recovery code / invite link to the function's own logs instead of emailing it (Project → Edge Functions → Logs) |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET_NAME` / `R2_ENDPOINT` | **blocked, see below** |

### 4. Cloudflare R2 — one-time dashboard step, then tell me

R2 is connected to your Cloudflare account but not yet **enabled**
(confirmed via a live API call: `403`, "Please enable R2 through the
Cloudflare Dashboard" — this is a one-time acceptance only you can do, it's
not exposed through the API at all). Steps:

1. Cloudflare Dashboard → **R2** → accept the terms / enable it.
2. Tell me once it's done — I'll create the real bucket, a scoped API
   token, and CORS config via the Cloudflare connection, and give you the
   five `R2_*` values for the table above.

Until then, release upload/publish/download can't be exercised against
real storage (everything else — auth, admin portal read paths, app
sign-up — works without it).

### 5. Your local `.env.local` files

```
# apps/web/.env.local
SUPABASE_URL=https://ywzipismjtmoirekpyco.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3emlwaXNtanRtb2lyZWtweWNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MzE2OTgsImV4cCI6MjEwNTMwNzY5OH0.4W-faYWgmtXnIfkWLIPvjeHpaRb0r88G_ar5n1xZ3Mg
ADMIN_PORTAL_URL=http://localhost:3000/super-admin

# apps/mobile/.env.local
EXPO_PUBLIC_SUPABASE_URL=https://ywzipismjtmoirekpyco.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3emlwaXNtanRtb2lyZWtweWNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MzE2OTgsImV4cCI6MjEwNTMwNzY5OH0.4W-faYWgmtXnIfkWLIPvjeHpaRb0r88G_ar5n1xZ3Mg
EXPO_PUBLIC_SERVICE_MODE=real
```

This is the legacy (JWT-format) anon key, not the newer `sb_publishable_...`
one — it's what both apps' client code expects (matches the format
`supabase status` prints locally). It is safe to embed in client code: it's
public by design, and RLS is what actually protects data.

### 6. Bootstrap the first Super Admin — your machine, service-role key

Never share the service-role key with me (Project Settings → API →
`service_role` secret). Run this yourself:

```
cd supabase
SUPABASE_URL=https://ywzipismjtmoirekpyco.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=<paste from the dashboard> \
node scripts/bootstrap-super-admin.mjs --email=dsree2410@gmail.com --name="DivyaSree"
```

It's idempotent — safe to re-run. It prints a generated password once (or
pass `--password=...` to set your own); note it down, since it isn't
stored anywhere retrievable afterward.

## Still cannot be verified without further hosted access

Everything R2-dependent (steps in `docs/local-setup.md`'s own
"cannot verify locally" list that specifically needed a *running* Supabase
project rather than Docker are now unblocked by the above — the remaining
list is just R2: real presigned upload/publish/download, and a real Android
device installing/verifying a downloaded APK's SHA-256).
