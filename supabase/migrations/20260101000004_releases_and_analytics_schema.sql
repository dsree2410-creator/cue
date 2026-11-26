-- Releases, downloads, and the daily activity table analytics are computed
-- from. "Current" is always derived (releases_with_status view / the
-- private.current_release() helper) — never a stored, independently
-- editable flag (D1).

create type public.release_state as enum ('draft', 'published', 'archived');
create type public.download_source as enum ('website', 'in_app', 'admin_link');

-- ── releases ─────────────────────────────────────────────────────────────

create table public.releases (
  id uuid primary key default gen_random_uuid(),
  version_name text not null,
  version_code integer not null,
  release_notes text not null,
  is_mandatory boolean not null,
  apk_object_key text,
  apk_file_name text,
  apk_size_bytes bigint,
  apk_sha256 text,
  state public.release_state not null default 'draft',
  created_by uuid not null references public.admin_members (user_id),
  published_by uuid references public.admin_members (user_id),
  published_at timestamptz,
  archived_by uuid references public.admin_members (user_id),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint releases_version_name_format check (version_name ~ '^\d+\.\d+\.\d+$'),
  constraint releases_version_name_unique unique (version_name),
  constraint releases_version_code_unique unique (version_code),
  -- Android's maximum allowed versionCode.
  constraint releases_version_code_range check (version_code > 0 and version_code <= 2100000000),
  constraint releases_notes_not_blank check (char_length(release_notes) between 1 and 4000),
  constraint releases_file_name_format check (apk_file_name is null or apk_file_name ~* '\.apk$'),
  constraint releases_apk_size_limit check (apk_size_bytes is null or (apk_size_bytes > 0 and apk_size_bytes <= 200 * 1024 * 1024)),
  constraint releases_sha256_format check (apk_sha256 is null or apk_sha256 ~ '^[0-9a-f]{64}$'),
  -- A published or archived row must carry the upload metadata that proves
  -- admin-release-publish actually verified the object in R2.
  constraint releases_published_requires_object check (
    state = 'draft'
    or (
      apk_object_key is not null
      and apk_file_name is not null
      and apk_size_bytes is not null
      and published_at is not null
      and published_by is not null
    )
  ),
  -- Archived releases must have been published first (published_at is kept,
  -- never cleared, so this stays true across archive/restore cycles).
  constraint releases_archived_requires_published check (
    state <> 'archived' or published_at is not null
  )
);

create index releases_version_code_idx on public.releases (version_code desc);
create index releases_state_idx on public.releases (state);
create index releases_created_by_idx on public.releases (created_by);

create trigger trg_releases_updated_at
before update on public.releases
for each row execute function private.set_updated_at();

-- version_code must be greater than every version_code that has ever
-- existed for this app (including archived releases) — codes are never
-- reused. The unique constraint above catches an exact duplicate; this
-- trigger catches "not higher than the current maximum", both enforced at
-- the database level (not only in admin-release-create).
create function private.enforce_release_version_code_monotonic()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.releases r where r.version_code >= new.version_code) then
    raise exception
      'version_code % must be greater than every existing release version_code', new.version_code
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_releases_version_code_monotonic
before insert on public.releases
for each row execute function private.enforce_release_version_code_monotonic();

-- Derived display status, computed fresh on every read. `security_invoker`
-- means this view runs with the querying role's own privileges, so the same
-- RLS SELECT policy that protects public.releases protects this view too.
create view public.releases_with_status
with (security_invoker = true) as
select
  r.*,
  case
    when r.state = 'draft' then 'draft'
    when r.state = 'archived' then 'archived'
    when r.state = 'published' and r.version_code = (
      select max(r2.version_code) from public.releases r2 where r2.state = 'published'
    ) then 'live'
    else 'superseded'
  end as display_status
from public.releases r;

comment on view public.releases_with_status is
  'Adds the derived display_status (draft/live/superseded/archived). "live" is always the single published, non-archived release with the highest version_code — never a stored flag.';

-- Internal helper for the anon/authenticated-facing RPCs (get_app_update_status,
-- get_latest_release_public), which cannot read public.releases directly
-- (no SELECT grant for anon). security definer + owner bypass lets this
-- read across RLS safely, because it only ever returns published rows.
create function private.current_release()
returns public.releases
language sql
stable
security definer
set search_path = ''
as $$
  select r.* from public.releases r
  where r.state = 'published'
  order by r.version_code desc
  limit 1;
$$;

create function private.mandatory_update_pending(p_installed_version_code integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.releases r
    where r.state = 'published'
      and r.version_code > p_installed_version_code
      and r.is_mandatory
  );
$$;

revoke all on function private.current_release() from public, anon, authenticated;
revoke all on function private.mandatory_update_pending(integer) from public, anon, authenticated;

-- ── release_downloads ────────────────────────────────────────────────────
-- One row per successful download-redirect issue. Deliberately no IP
-- address, user agent, or device identifier (Section 5.3).

create table public.release_downloads (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references public.releases (id) on delete cascade,
  source public.download_source not null,
  user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index release_downloads_release_id_idx on public.release_downloads (release_id);
create index release_downloads_created_at_idx on public.release_downloads (created_at);
create index release_downloads_source_idx on public.release_downloads (source);

-- ── app_activity_days ────────────────────────────────────────────────────
-- The only activity data collected: one row per user per calendar day (in
-- the metrics timezone), upserted by record_app_activity().

create table public.app_activity_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  activity_date date not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  app_version_code integer not null,
  app_version_name text not null,

  primary key (user_id, activity_date)
);

create index app_activity_days_activity_date_idx on public.app_activity_days (activity_date);
create index app_activity_days_user_id_idx on public.app_activity_days (user_id);
