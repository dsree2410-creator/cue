# Cue

AI-powered assistive system that helps visually impaired people move around safely and
independently. A camera on glasses connects to an Android phone; the Cue Android app does
on-device detection and speaks alerts through earphones. Detection, currency recognition, text
reading and the guiding alert pipeline all run on-device — no camera frames, audio or detection
output are ever sent to or stored in the backend.

This repository contains **Phase 1: the Supabase backend + Cloudflare R2 + data/security
foundation**, and **Phase 2: the Android app** (`apps/mobile`) that consumes it — a mock backend
in this phase, never the real thing (see `apps/mobile/README.md` and `docs/phase-2-report.md`).
The public marketing website and the invite-only Super Admin portal are built in later phases and
are not part of this repository yet.

## Repository layout

```
cue/
├── design/design_handoff_cue_final/   ← design bundle (read-only reference, source of truth for UX)
├── apps/mobile/                       ← Phase 2: the Android app (Expo Router + TypeScript)
├── supabase/
│   ├── config.toml                    ← local Supabase stack configuration
│   ├── migrations/                    ← every database change, in order
│   ├── functions/                     ← Edge Functions (Deno + TypeScript)
│   ├── tests/                         ← pgTAP database tests
│   └── seed.sql                       ← LOCAL DEV ONLY sample data
├── packages/shared/                   ← Zod schemas, generated DB types, version/update logic
├── docs/                              ← architecture, decisions, security, metrics, environment
├── .env.example                       ← environment variable names only, never values
└── README.md
```

## Getting started (local development)

Prerequisites: [Supabase CLI](https://supabase.com/docs/guides/cli), Docker, [Deno](https://deno.com),
Node.js 20+, pnpm.

```bash
pnpm install
supabase start        # boots local Postgres, Auth, PostgREST, Storage, etc.
supabase db reset      # applies every migration in supabase/migrations, then supabase/seed.sql
pnpm test:pgtap        # runs supabase/tests/*.sql
pnpm test:shared       # runs packages/shared's Vitest suite
pnpm test:functions    # runs Edge Function Deno tests
```

> **Note on this development environment:** the sandbox this repository was built in cannot pull
> Docker images (an organizational egress policy blocks Docker Hub/GHCR), so `supabase start`
> could not be run here. Migrations and RLS policies were instead validated against a native
> PostgreSQL 16 + pgTAP install, and Edge Function logic was validated with Deno directly. See
> `docs/phase-1-report.md` for exactly what was run and what remains to be verified against a real
> `supabase start` stack.

See `docs/architecture.md` for how the pieces fit together, `docs/decisions.md` for the product/
engineering decisions both phases made and why, `docs/phase-1-report.md` for the full Phase 1
completion report, and `apps/mobile/README.md` plus `docs/phase-2-report.md` for the Android app.
