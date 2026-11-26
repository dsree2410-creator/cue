-- ============================================================================
-- TEST-ONLY FIXTURE — not a migration, never applied to any real Supabase
-- project (local or hosted).
--
-- A real Supabase project already provides the `auth` schema (GoTrue),
-- `anon`/`authenticated`/`service_role` database roles, and the
-- `auth.uid()`/`auth.role()`/`auth.jwt()` helper functions that our RLS
-- policies call. In this sandbox, Docker image pulls are blocked by an
-- organizational egress policy, so `supabase start` cannot boot the real
-- stack (see docs/decisions.md, "Local development environment limitation").
--
-- This file recreates just enough of that surface — the same table shape,
-- the same three roles, the same helper function signatures and behaviour —
-- for our migrations and pgTAP tests to run for real against a native
-- PostgreSQL 16 install. It intentionally mirrors Supabase's own schema
-- closely enough that nothing in supabase/migrations/ needs to know it isn't
-- talking to the genuine `auth` schema.
--
-- Before shipping, Phase 1 must still be re-verified against a real
-- `supabase start` (or a hosted branch) — this fixture is a stand-in for
-- local iteration, not proof that GoTrue itself behaves identically.
-- ============================================================================

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  encrypted_password text,
  raw_app_meta_data jsonb not null default '{}'::jsonb,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  email_confirmed_at timestamptz,
  confirmed_at timestamptz generated always as (email_confirmed_at) stored,
  is_sso_user boolean not null default false
);

-- Real Supabase roles. `anon` and `authenticated` are what RLS policies key
-- off; `service_role` is what Edge Functions connect as (bypasses RLS).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_admin') then
    create role supabase_admin superuser createdb createrole login;
  end if;
end
$$;

grant anon to current_user;
grant authenticated to current_user;
grant service_role to current_user;

-- Real Supabase grants USAGE on the auth schema (and EXECUTE on its helper
-- functions) to anon/authenticated so policies and RPCs can call auth.uid()
-- etc. This fixture matches that so it doesn't diverge from the platform.
grant usage on schema auth to anon, authenticated, service_role;

-- Supabase's request-context GUCs: tests set these per-transaction with
-- `set local role` + `set local request.jwt.claims` to simulate a specific
-- caller, exactly like PostgREST does per-request.
create or replace function auth.uid()
returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create or replace function auth.role()
returns text
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.role', true), '');
$$;

create or replace function auth.jwt()
returns jsonb
language sql stable
as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb;
$$;

create or replace function auth.email()
returns text
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.email', true), '');
$$;
