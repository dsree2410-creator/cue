-- Security audit fixes (2026-11-26).
--
-- 1. HIGH: place-search and walking-route call paid Google APIs with no limit,
--    so one signed-in account could run up the Google bill (or exhaust the
--    credit for everyone). Each call now has to take a unit of quota first:
--    per user per hour, per user per day, and for all users together per day.
--    The limits live in private.api_quota_limits so they can be changed with
--    one UPDATE, without redeploying anything.
--
-- 2. MEDIUM: Supabase grants ALL on public tables to anon and authenticated by
--    default, and 20260101000006 never revoked that. The column grant
--    "update (full_name) on profiles" therefore did nothing: a user could set
--    their own terms_accepted_at, last_active_at and version fields directly.
--    profiles is now limited to SELECT plus UPDATE (full_name); the RPCs
--    (ensure_app_profile, record_app_activity) are SECURITY DEFINER and keep
--    working. TRUNCATE, REFERENCES and TRIGGER are not needed by any client
--    role on any public table, so they are revoked everywhere.

-- 1. API quota --------------------------------------------------------------

create table private.api_quota_limits (
  kind text primary key,
  per_user_hour integer not null check (per_user_hour > 0),
  per_user_day integer not null check (per_user_day > 0),
  global_day integer not null check (global_day > 0)
);

-- A guided walk uses 1 route call plus at most 10 re-routes (RouteGuidance.ts).
insert into private.api_quota_limits (kind, per_user_hour, per_user_day, global_day) values
  ('place_search', 60, 300, 5000),
  ('walking_route', 40, 200, 5000);

create table private.api_quota_usage (
  user_id uuid not null,
  kind text not null references private.api_quota_limits (kind),
  window_start timestamptz not null,
  calls integer not null default 0,
  primary key (user_id, kind, window_start)
);

create table private.api_quota_global (
  kind text not null references private.api_quota_limits (kind),
  day date not null,
  calls integer not null default 0,
  primary key (kind, day)
);

-- Takes one unit of quota for the calling user, or raises 'PT429' if a limit
-- is reached (nothing is counted then). Callable by signed-in users only.
create or replace function public.consume_api_quota(p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_lim private.api_quota_limits%rowtype;
  v_hour timestamptz := date_trunc('hour', now());
  v_day date := (now() at time zone 'utc')::date;
  v_hour_calls integer;
  v_day_calls integer;
  v_global integer;
begin
  if v_uid is null then
    raise exception 'unauthenticated' using errcode = '28000';
  end if;
  select * into v_lim from private.api_quota_limits where kind = p_kind;
  if not found then
    raise exception 'unknown quota kind' using errcode = '22023';
  end if;

  -- Serialise per user and kind so concurrent calls can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_kind, 0));

  select coalesce(sum(calls) filter (where window_start = v_hour), 0),
         coalesce(sum(calls), 0)
    into v_hour_calls, v_day_calls
    from private.api_quota_usage
   where user_id = v_uid and kind = p_kind
     and window_start >= (v_day::timestamp at time zone 'utc');

  if v_hour_calls >= v_lim.per_user_hour or v_day_calls >= v_lim.per_user_day then
    raise exception 'rate_limited' using errcode = 'PT429';
  end if;

  insert into private.api_quota_global as g (kind, day, calls) values (p_kind, v_day, 1)
  on conflict (kind, day) do update set calls = g.calls + 1
  returning calls into v_global;
  if v_global > v_lim.global_day then
    raise exception 'rate_limited' using errcode = 'PT429';  -- rolls back the increment
  end if;

  insert into private.api_quota_usage as u (user_id, kind, window_start, calls)
  values (v_uid, p_kind, v_hour, 1)
  on conflict (user_id, kind, window_start) do update set calls = u.calls + 1;

  -- Keep the table small: rows older than two days are never read.
  delete from private.api_quota_usage
   where user_id = v_uid and kind = p_kind and window_start < now() - interval '2 days';
end;
$$;

revoke all on function public.consume_api_quota(text) from public, anon;
grant execute on function public.consume_api_quota(text) to authenticated;

-- 2. Grant hardening --------------------------------------------------------

revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;

do $$
declare r record;
begin
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind in ('r', 'v', 'p')
  loop
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', r.relname);
  end loop;
end $$;
