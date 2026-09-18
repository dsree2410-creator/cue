# Local setup — Phase 4, Stage A

Everything in this doc runs on your own machine, not in the sandbox this
was built in (that sandbox has no Docker Hub access and no Android SDK —
see "Why this doc exists" below). Follow it top to bottom the first time;
after that, most days you only need "Every day after the first time."

## Prerequisites

- Docker Desktop (or Docker Engine + Compose) running.
- Node.js 22+, pnpm 10+ (`corepack enable` gets you the pinned version).
- The Supabase CLI. `supabase --version` — this was written and verified
  against 2.117.0. If yours is older, see the note in
  `supabase/config.toml` about `db.major_version` — an older CLI may still
  expect `16` instead of `17`.
- A terminal in the repo root for the Supabase/MinIO steps, and one per app
  you're running.

## Why this doc exists (read once)

Phase 1–3 were built in a sandbox whose organizational egress policy
blocks Docker Hub image pulls and has no Android SDK, so `supabase start`
and a real device were never reachable there — every "Not Tested" item in
`docs/phase-1-report.md`/`docs/phase-2-report.md` traces back to this.
Phase 4's own sandbox has the *same* restriction (confirmed again this
phase — `dockerd` itself runs fine, but pulling any image, including
`minio/minio` and Supabase's own Postgres/GoTrue images, fails with a
403 from Docker Hub's CDN). So Phase 4's integration code was written and
type/lint/unit-tested there, but the actual `supabase start` /
`docker compose` / real-device steps below were never run end-to-end by
that sandbox — they need to run here, on your machine, once.

One concrete, real thing *was* found by attempting this anyway: this
sandbox's installed Supabase CLI (2.117.0) rejected Phase 1's original
`supabase/config.toml` outright, before ever touching Docker, with three
sequential real errors (invalid `db.major_version`, a renamed `[inbucket]`
section, and a missing/malformed `auth.hook.send_email.secrets` field) —
all three are already fixed in `supabase/config.toml` (see its own
comments for exactly what changed and why). If your CLI is a different
version and something below still doesn't match, that's the kind of gap
this doc can't fully close from the sandbox alone — see "What you should
send back," item 1.

## First-time setup, in order

### 1. Start local Supabase

```bash
cd /path/to/cue
supabase start
```

This pulls and starts Postgres, GoTrue, PostgREST, Storage, the Edge
Functions runtime, and the local mail catcher. First run downloads
several GB of images — expect it to take a few minutes. When it finishes
it prints a block like:

```
API URL: http://127.0.0.1:54321
DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
Studio URL: http://127.0.0.1:54323
Inbucket URL: http://127.0.0.1:54324
anon key: eyJ...
service_role key: eyJ...
```

Keep this output — you need the `anon key` and `service_role key` in a
minute. `supabase status` reprints it any time.

### 2. Apply the migrations

```bash
supabase db reset
```

This is safe and expected **only against the local project** — it drops
and recreates the local database from every file in `supabase/migrations/`
in order, then runs `supabase/seed.sql`. If this fails partway through,
that's real signal: it means a migration that was only ever verified
against this sandbox's native-Postgres fixture doesn't actually apply
cleanly to a real Supabase project. See "What you should send back."

### 3. Run the pgTAP suite for real

```bash
supabase test db
```

Phase 1–4's pgTAP suite (`supabase/tests/*.sql`, 127 assertions across 11
files as of this phase) was so far only ever run against a hand-built
Postgres fixture (`supabase/tests/_fixtures/auth_stub.sql`) standing in
for real `auth.*`/GoTrue behavior. This is the first time it runs against
the real thing. A failure here that didn't show up against the fixture
means the fixture diverged from real Supabase somewhere — again, real
signal, not a fluke.

### 4. Start local MinIO (Cloudflare R2 stand-in)

```bash
docker compose -f supabase/docker-compose.minio.yml up -d
```

This starts MinIO and a one-shot init container that creates the
`cue-releases-dev` bucket and applies `supabase/minio-cors.json`. Check it
came up clean:

```bash
docker compose -f supabase/docker-compose.minio.yml logs minio-init
```

You should see `MinIO bucket cue-releases-dev ready.`. The console is at
http://localhost:9001 (login: `cue-local-dev` / `cue-local-dev-secret`,
also in `supabase/.env.example`).

`supabase/functions/_shared/r2.ts` needed **no code changes** for this —
it already builds path-style URLs (`${endpoint}/${bucket}/${key}`), which
is exactly what MinIO expects. Only environment variables differ between
MinIO and real R2 (see step 6).

### 5. Set the Edge Functions' local secrets

```bash
cp supabase/.env.example supabase/functions/.env
```

Then edit `supabase/functions/.env`:

- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` — from step 1's output
  (`supabase status`). The default `SUPABASE_URL` in the example already
  matches; only the service-role key needs pasting in.
- The `R2_*` values already match `docker-compose.minio.yml` — leave them.
- `SEND_EMAIL_HOOK_SECRET` — the example ships a real, working
  Standard-Webhooks-shaped value for convenience, but generate your own
  rather than reusing it (a comment right above it has the one-liner).
  **Whatever value you choose here must also be exported before running
  `supabase start`** (`export SEND_EMAIL_HOOK_SECRET=...` or put it in a
  root-level `.env` your shell loads), because `supabase/config.toml`'s
  `auth.hook.send_email.secrets = "env(SEND_EMAIL_HOOK_SECRET)"` reads it
  from your shell environment at `supabase start` time, not from this
  file — restart `supabase start` after changing it.
- `RESEND_API_KEY`/`RESEND_FROM_ADDRESS` — leave blank for now. Without
  them, `sendEmail()` logs the real recovery code / invite link straight
  to this terminal (`supabase functions serve` / the `supabase start`
  logs) instead of sending anything — genuinely usable for local testing,
  not just a "check disabled" no-op. Fill both in later to test real
  delivery (needs a Resend account + a verified sending domain — a
  Stage-C/hosted concern, see `docs/decisions.md` D6).
- `ADMIN_PORTAL_URL` / `ADMIN_PORTAL_ORIGINS` — already correct for the
  web app's default local port (3000).

Redeploy/restart so the functions runtime picks up the new file:

```bash
supabase stop && supabase start
```

### 6. Bootstrap the first Super Admin

```bash
cd supabase
cp .env.example .env.local   # if you haven't already made one — fill in
                              # SUPABASE_SERVICE_ROLE_KEY at least
node --env-file=.env.local scripts/bootstrap-super-admin.mjs \
  --email=dsree2410@gmail.com \
  --name="DivyaSree"
```

`--env-file` (built into Node 20.6+) loads `SUPABASE_URL`/
`SUPABASE_SERVICE_ROLE_KEY` from `.env.local` without needing to export
them into your shell manually.

No `--password` was given, so it generates one and **prints it once** —
copy it immediately, it's never stored or shown again. Re-running this
exact command is safe (it's idempotent: it detects the existing admin and
exits cleanly without creating a duplicate).

### 7. Configure and run the web app

```bash
cd apps/web
cp .env.example .env.local
```

Paste the `anon key` from step 1 into `SUPABASE_ANON_KEY`. The rest of
the defaults already match. Then:

```bash
pnpm install   # from the repo root, if you haven't already
pnpm --filter @cue/web dev
```

Sign in at http://localhost:3000/super-admin/login with the email and
password from step 6.

### 8. Configure and run the mobile app

```bash
cd apps/mobile
cp .env.example .env.local
```

Paste the same `anon key` into `EXPO_PUBLIC_SUPABASE_ANON_KEY`. If you're
running on a physical device or an emulator that can't reach
`127.0.0.1` on your host directly:

- **Android emulator**: `10.0.2.2` reaches your host's `127.0.0.1` —
  use `http://10.0.2.2:54321` instead.
- **Physical device over USB**: `adb reverse tcp:54321 tcp:54321` first,
  then `127.0.0.1` works from the device too.
- **Physical device over Wi-Fi**: use your machine's LAN IP instead of
  `127.0.0.1`.

Then:

```bash
pnpm --filter @cue/mobile start
```

`EXPO_PUBLIC_SERVICE_MODE` defaults to `real` — leave it unset or `real`
to exercise the code in this doc. Set it to `mock` only if you want
Phase 2's old in-memory mock instead (dev builds only; a release build
refuses to start with this set — see `src/lib/env.ts`).

## Every day after the first time

```bash
supabase start                                              # if stopped
docker compose -f supabase/docker-compose.minio.yml up -d   # if stopped
pnpm --filter @cue/web dev
pnpm --filter @cue/mobile start
```

`supabase stop` / `docker compose ... down` when you're done. Add `-v` to
either to wipe local data and start fresh next time (equivalent to
`supabase db reset` for Postgres, or re-running the MinIO init for R2).

## Checklist — what to run, and what to send back

Run these in order; for each, note **pass**, or paste the **exact error**.
I can't see your terminal, so exact copy-pasted output (not a summary) is
what actually lets me act on a failure instead of guessing.

1. `supabase start` — pass, or the exact error. If it's a config error
   this doc's already-applied fixes didn't anticipate, include
   `supabase --version` too.
2. `supabase db reset` — pass, or the exact error and which migration
   file it happened in.
3. `supabase test db` — pass/fail counts, and the exact output for any
   failing assertion.
4. `docker compose -f supabase/docker-compose.minio.yml up -d` then
   `docker compose -f supabase/docker-compose.minio.yml logs minio-init`
   — should end with "MinIO bucket cue-releases-dev ready."
5. `node supabase/scripts/bootstrap-super-admin.mjs --email=... --name=...`
   — pass (and that you can sign in with the printed password), or the
   exact error.
6. Web app: does `pnpm --filter @cue/web dev` start cleanly, does
   `/super-admin/login` load, and does signing in reach the dashboard
   with real numbers (not zeros/blank, unless you have no seed data yet)?
7. Web app, release flow: create a release in Release management with a
   small real `.apk`-named file (content doesn't need to be a real APK
   for this first pass — the ZIP-signature check in
   `admin-release-publish` will reject a fake one at the *publish* step,
   which is itself a useful confirmation that verification is really
   happening; use a real signed APK to get all the way to "Live").
   Confirms: draft created, direct browser upload to MinIO succeeds
   (watch the Network tab for the PUT to `127.0.0.1:9000` — this is the
   one Task 44 explicitly could never exercise, since it went through
   this app's own server instead), publish succeeds or fails with a
   real, specific reason.
8. Mobile app: does it build/start in Expo Go or a dev client, does
   sign-up create a real row in `profiles` (check Studio at
   http://127.0.0.1:54323), and does sign-in work on a second launch
   (session persistence)?
9. Anywhere an email should have been sent (forgot-password, admin
   invite): with `RESEND_API_KEY` unset, paste the logged HTML body from
   the `supabase start`/`functions serve` terminal — confirms the
   local-without-Resend path actually surfaces something usable.

If everything above passes, Stage A's local loop (§7.4's real create →
upload → publish, plus real auth) is proven end to end, and Phase 4 can
move to whatever real Supabase/R2/email credentials you're ready to
provide for a hosted project.

## What this cannot prove, even once every step above passes

Real local Postgres/GoTrue/PostgREST/MinIO is a very good approximation
of production Supabase/R2, not a perfect one. These specifically need the
real hosted services (a later stage, once you provide those credentials —
see the entry-audit table from earlier in this conversation):

- **Real email deliverability** — a verified sending domain, SPF/DKIM,
  and whether Resend's actual delivery (not just the API call succeeding)
  reaches a real inbox. Local MinIO/GoTrue prove the *code path*, not
  deliverability.
- **Real R2's own CORS, latency, and multipart behavior at 200MB** — MinIO
  is S3-API-compatible but is not a byte-for-byte behavioral clone of R2;
  a large-file upload over a slow real network, and R2's own presigned-URL
  edge cases, are both unverified here.
- **GoTrue's rate limits under real, sustained load** — `supabase/config.toml`
  configures documented defaults; local testing at low volume can't
  meaningfully exercise them.
- **Supabase's security/performance advisors** — these run against a real
  (local *or* hosted) project's actual query plans and configuration;
  running them locally is genuinely valid and worth doing here too before
  a hosted project exists, but the numbers that matter for production
  capacity planning only mean something against real expected load.
- **Anything Android**: a real device/emulator, TalkBack, real permission
  dialogs, a signed release build, the real update/install flow. This
  sandbox has no Android SDK; `apps/mobile`'s own `README.md` and
  `docs/phase-2-report.md` already carry this same limitation forward —
  Phase 4 Stage B needs a real device or emulator on your machine (or
  someone's) to close it, not just a reachable Supabase project.
- **The production environment itself** — Netlify (or whatever W2's host
  ends up being), the real `releases.` hostname, DNS, and anything
  hosting-specific are Stage C concerns this doc doesn't touch.

Everything else — the actual SQL, RLS, RPCs, Edge Functions, the real
Supabase-backed web API, the real browser-to-R2 upload, and the real
mobile services this phase built — is exactly what the checklist above
is designed to prove for real, on your machine, for the first time in
this project's history.
