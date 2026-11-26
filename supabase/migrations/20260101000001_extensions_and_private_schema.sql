-- Extensions and the private (non-exposed) schema used for authorization
-- helpers and small configuration. Nothing in `private` is ever listed in
-- Supabase's exposed API schemas (see supabase/config.toml `api.schemas`).

create extension if not exists pgcrypto; -- gen_random_uuid(), digest()

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;

comment on schema private is
  'Authorization helpers and internal config. Never exposed via PostgREST.';

-- Small key/value config table so values like the metrics timezone are a
-- one-row UPDATE, not a migration or a hardcoded literal in every query.
create table private.app_config (
  key text primary key,
  value text not null
);

revoke all on private.app_config from public, anon, authenticated;

insert into private.app_config (key, value) values
  ('metrics_timezone', 'Asia/Kolkata');

create function private.metrics_timezone()
returns text
language sql
stable
set search_path = ''
as $$
  select value from private.app_config where key = 'metrics_timezone';
$$;

-- Generic updated_at maintenance, reused by every table that has the column.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
