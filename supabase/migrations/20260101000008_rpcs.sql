-- Public API functions (Section 8). All admin RPCs check authorization
-- inside the function body and raise a permission error otherwise — they
-- are never gated by grants alone, so a suspended admin is rejected
-- immediately even though EXECUTE is granted to `authenticated` broadly.

create function private.require_active_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_active_admin() then
    raise exception 'insufficient privilege: an active admin session is required'
      using errcode = '42501';
  end if;
end;
$$;

create function private.require_active_super_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_active_super_admin() then
    raise exception 'insufficient privilege: an active super admin session is required'
      using errcode = '42501';
  end if;
end;
$$;

create function private.percent_change(p_current numeric, p_previous numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_previous is null or p_previous = 0 then null
    else round((p_current - p_previous) / p_previous, 4)
  end;
$$;

revoke all on function private.require_active_admin() from public, anon;
revoke all on function private.require_active_super_admin() from public, anon;
revoke all on function private.percent_change(numeric, numeric) from public, anon;
grant execute on function private.require_active_admin() to authenticated;
grant execute on function private.require_active_super_admin() to authenticated;
grant execute on function private.percent_change(numeric, numeric) to authenticated;

-- ── get_app_update_status (D3) — anon + authenticated ───────────────────
-- A user with an expired session must still learn about a mandatory
-- update, so this is callable by anon too.

create function public.get_app_update_status(installed_version_code integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_current public.releases;
  v_mandatory_pending boolean;
  v_update_available boolean;
  v_update_required boolean;
  v_latest jsonb;
begin
  if installed_version_code is null or installed_version_code <= 0 then
    raise exception 'installed_version_code must be a positive integer' using errcode = '22023';
  end if;

  v_current := private.current_release();
  v_mandatory_pending := private.mandatory_update_pending(installed_version_code);

  if v_current is null then
    v_update_available := false;
    v_update_required := false;
    v_latest := null;
  else
    v_update_available := v_current.version_code > installed_version_code;
    v_update_required :=
      (v_update_available and v_current.is_mandatory)
      or v_mandatory_pending;
    v_latest := jsonb_build_object(
      'version_name', v_current.version_name,
      'version_code', v_current.version_code,
      'release_notes', v_current.release_notes,
      'apk_size_bytes', v_current.apk_size_bytes,
      'published_at', v_current.published_at
    );
  end if;

  return jsonb_build_object(
    'update_available', v_update_available,
    'update_required', v_update_required,
    'latest', v_latest
  );
end;
$$;

revoke all on function public.get_app_update_status(integer) from public;
grant execute on function public.get_app_update_status(integer) to anon, authenticated;

-- ── get_latest_release_public — anon + authenticated (website) ─────────

create function public.get_latest_release_public()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_current public.releases;
begin
  v_current := private.current_release();
  if v_current is null then
    return null;
  end if;
  return jsonb_build_object(
    'version_name', v_current.version_name,
    'version_code', v_current.version_code,
    'release_notes', v_current.release_notes,
    'apk_size_bytes', v_current.apk_size_bytes,
    'published_at', v_current.published_at
  );
end;
$$;

revoke all on function public.get_latest_release_public() from public;
grant execute on function public.get_latest_release_public() to anon, authenticated;

-- ── record_app_activity — authenticated app users only (not admins) ────

create function public.record_app_activity(p_version_code integer, p_version_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'record_app_activity is only available to app users' using errcode = '42501';
  end if;
  if p_version_code is null or p_version_code <= 0 then
    raise exception 'version_code must be a positive integer' using errcode = '22023';
  end if;
  if p_version_name is null or p_version_name !~ '^\d+\.\d+\.\d+$' then
    raise exception 'version_name must look like 1.2.3' using errcode = '22023';
  end if;

  v_today := (now() at time zone private.metrics_timezone())::date;

  insert into public.app_activity_days
    (user_id, activity_date, first_seen_at, last_seen_at, app_version_code, app_version_name)
  values (v_uid, v_today, now(), now(), p_version_code, p_version_name)
  on conflict (user_id, activity_date) do update
    set last_seen_at = excluded.last_seen_at,
        app_version_code = excluded.app_version_code,
        app_version_name = excluded.app_version_name;

  update public.profiles
  set last_active_at = now(),
      last_app_version_code = p_version_code,
      last_app_version_name = p_version_name
  where id = v_uid;
end;
$$;

revoke all on function public.record_app_activity(integer, text) from public, anon;
grant execute on function public.record_app_activity(integer, text) to authenticated;

-- ── admin_touch — throttled last_active_at bump for the calling admin ──

create function public.admin_touch()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  perform private.require_active_admin();

  update public.admin_members
  set last_active_at = now()
  where user_id = v_uid
    and (last_active_at is null or last_active_at < now() - interval '5 minutes');
end;
$$;

revoke all on function public.admin_touch() from public, anon;
grant execute on function public.admin_touch() to authenticated;

-- ── admin_dashboard_metrics ──────────────────────────────────────────────

create function public.admin_dashboard_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text := private.metrics_timezone();
  v_today date := (now() at time zone v_tz)::date;
  v_current_release public.releases;
  v_daily_current bigint; v_daily_previous bigint;
  v_weekly_current bigint; v_weekly_previous bigint;
  v_monthly_current bigint; v_monthly_previous bigint;
  v_downloads_total bigint; v_downloads_today bigint; v_downloads_mtd bigint;
begin
  perform private.require_active_admin();

  v_current_release := private.current_release();

  select count(distinct user_id) into v_daily_current
    from public.app_activity_days where activity_date = v_today;
  select count(distinct user_id) into v_daily_previous
    from public.app_activity_days where activity_date = v_today - 1;

  select count(distinct user_id) into v_weekly_current
    from public.app_activity_days where activity_date between v_today - 6 and v_today;
  select count(distinct user_id) into v_weekly_previous
    from public.app_activity_days where activity_date between v_today - 13 and v_today - 7;

  select count(distinct user_id) into v_monthly_current
    from public.app_activity_days where activity_date between v_today - 29 and v_today;
  select count(distinct user_id) into v_monthly_previous
    from public.app_activity_days where activity_date between v_today - 59 and v_today - 30;

  select count(*) into v_downloads_total from public.release_downloads;
  select count(*) into v_downloads_today from public.release_downloads
    where (created_at at time zone v_tz)::date = v_today;
  select count(*) into v_downloads_mtd from public.release_downloads
    where (created_at at time zone v_tz)::date >= date_trunc('month', v_today)::date;

  return jsonb_build_object(
    'current_release', case when v_current_release is null then null else jsonb_build_object(
      'version_name', v_current_release.version_name,
      'version_code', v_current_release.version_code,
      'release_notes', v_current_release.release_notes,
      'published_at', v_current_release.published_at
    ) end,
    'active_users', jsonb_build_object(
      'daily', jsonb_build_object(
        'current', v_daily_current, 'previous', v_daily_previous,
        'percent_change', private.percent_change(v_daily_current, v_daily_previous)),
      'weekly', jsonb_build_object(
        'current', v_weekly_current, 'previous', v_weekly_previous,
        'percent_change', private.percent_change(v_weekly_current, v_weekly_previous)),
      'monthly', jsonb_build_object(
        'current', v_monthly_current, 'previous', v_monthly_previous,
        'percent_change', private.percent_change(v_monthly_current, v_monthly_previous))
    ),
    'downloads', jsonb_build_object(
      'total', v_downloads_total,
      'today', v_downloads_today,
      'month_to_date', v_downloads_mtd
    ),
    'computed_at', now()
  );
end;
$$;

revoke all on function public.admin_dashboard_metrics() from public, anon;
grant execute on function public.admin_dashboard_metrics() to authenticated;

-- ── admin_version_distribution ───────────────────────────────────────────

create function public.admin_version_distribution()
returns table (
  version_code integer,
  version_name text,
  user_count bigint,
  percent_of_monthly_active numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone private.metrics_timezone())::date;
begin
  perform private.require_active_admin();

  return query
  with latest as (
    select distinct on (a.user_id) a.user_id, a.app_version_code, a.app_version_name
    from public.app_activity_days a
    where a.activity_date between v_today - 29 and v_today
    order by a.user_id, a.activity_date desc
  ),
  total as (select count(*)::numeric as n from latest)
  select l.app_version_code, l.app_version_name, count(*)::bigint,
         case when total.n = 0 then null else round((count(*) / total.n) * 100, 1) end
  from latest l cross join total
  group by l.app_version_code, l.app_version_name, total.n
  order by l.app_version_code desc;
end;
$$;

revoke all on function public.admin_version_distribution() from public, anon;
grant execute on function public.admin_version_distribution() to authenticated;

-- ── admin_list_releases ───────────────────────────────────────────────────

create function public.admin_list_releases(p_limit integer default 20, p_offset integer default 0)
returns table (
  id uuid,
  version_name text,
  version_code integer,
  release_notes text,
  is_mandatory boolean,
  apk_file_name text,
  apk_size_bytes bigint,
  state public.release_state,
  display_status text,
  published_at timestamptz,
  archived_at timestamptz,
  download_count bigint,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_active_admin();

  if p_limit is null or p_limit <= 0 or p_limit > 200 then
    p_limit := 20;
  end if;
  if p_offset is null or p_offset < 0 then
    p_offset := 0;
  end if;

  return query
  select
    r.id, r.version_name, r.version_code, r.release_notes, r.is_mandatory,
    r.apk_file_name, r.apk_size_bytes, r.state,
    case
      when r.state = 'draft' then 'draft'
      when r.state = 'archived' then 'archived'
      when r.state = 'published'
        and r.version_code = max(r.version_code) filter (where r.state = 'published') over ()
        then 'live'
      else 'superseded'
    end as display_status,
    r.published_at, r.archived_at,
    coalesce(d.cnt, 0) as download_count,
    count(*) over ()::bigint as total_count
  from public.releases r
  left join (
    select release_id, count(*) as cnt from public.release_downloads group by release_id
  ) d on d.release_id = r.id
  order by r.version_code desc
  limit p_limit offset p_offset;
end;
$$;

revoke all on function public.admin_list_releases(integer, integer) from public, anon;
grant execute on function public.admin_list_releases(integer, integer) to authenticated;

-- ── admin_list_app_users ──────────────────────────────────────────────────
-- Reads auth.users (email only) inside a SECURITY DEFINER function — the
-- only place any admin-facing code is allowed to touch auth.users at all.

create function public.admin_list_app_users(p_search text default null, p_limit integer default 20, p_offset integer default 0)
returns table (
  user_id uuid,
  full_name text,
  email text,
  last_app_version_name text,
  joined_at timestamptz,
  last_active_at timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_pattern text;
begin
  perform private.require_active_admin();

  if p_limit is null or p_limit <= 0 or p_limit > 200 then
    p_limit := 20;
  end if;
  if p_offset is null or p_offset < 0 then
    p_offset := 0;
  end if;

  if p_search is not null and btrim(p_search) <> '' then
    v_pattern := '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  return query
  select
    p.id, p.full_name, u.email, p.last_app_version_name,
    p.created_at, p.last_active_at,
    count(*) over ()::bigint
  from public.profiles p
  join auth.users u on u.id = p.id
  where v_pattern is null
     or p.full_name ilike v_pattern escape '\'
     or u.email ilike v_pattern escape '\'
  order by p.created_at desc
  limit p_limit offset p_offset;
end;
$$;

revoke all on function public.admin_list_app_users(text, integer, integer) from public, anon;
grant execute on function public.admin_list_app_users(text, integer, integer) to authenticated;

-- ── admin_export_app_users — Super admin only, audited ──────────────────

create function public.admin_export_app_users()
returns table (
  user_id uuid,
  full_name text,
  email text,
  last_app_version_name text,
  joined_at timestamptz,
  last_active_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_active_super_admin();

  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
  values (auth.uid(), 'users.exported', 'app_users', null, jsonb_build_object('exported_at', now()));

  return query
  select p.id, p.full_name, u.email, p.last_app_version_name, p.created_at, p.last_active_at
  from public.profiles p
  join auth.users u on u.id = p.id
  order by p.created_at desc;
end;
$$;

revoke all on function public.admin_export_app_users() from public, anon;
grant execute on function public.admin_export_app_users() to authenticated;

-- ── admin_list_team ───────────────────────────────────────────────────────

create function public.admin_list_team()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_members jsonb;
  v_invites jsonb;
  v_super_admin_count bigint;
  v_admin_count bigint;
  v_pending_invites_count bigint;
begin
  perform private.require_active_admin();

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', m.user_id, 'full_name', m.full_name, 'email', u.email,
    'role', m.role, 'status', m.status, 'last_active_at', m.last_active_at
  ) order by m.created_at), '[]'::jsonb)
  into v_members
  from public.admin_members m
  join auth.users u on u.id = m.user_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id, 'full_name', i.full_name, 'email', i.email, 'role', i.role,
    'expires_at', i.expires_at, 'last_sent_at', i.last_sent_at
  ) order by i.created_at), '[]'::jsonb)
  into v_invites
  from public.admin_invites i
  where i.accepted_at is null and i.revoked_at is null and i.expires_at > now();

  select count(*) filter (where role = 'super_admin' and status = 'active')
  into v_super_admin_count from public.admin_members;

  select count(*) filter (where role = 'admin' and status = 'active')
  into v_admin_count from public.admin_members;

  select count(*) into v_pending_invites_count
  from public.admin_invites where accepted_at is null and revoked_at is null and expires_at > now();

  return jsonb_build_object(
    'members', v_members,
    'open_invites', v_invites,
    'counts', jsonb_build_object(
      'super_admins', v_super_admin_count,
      'admins', v_admin_count,
      'pending_invites', v_pending_invites_count
    )
  );
end;
$$;

revoke all on function public.admin_list_team() from public, anon;
grant execute on function public.admin_list_team() to authenticated;
