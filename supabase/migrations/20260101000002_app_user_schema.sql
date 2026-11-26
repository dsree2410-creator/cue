-- App user data: profiles, alert settings, saved places, one emergency
-- contact. Email is never duplicated here — it lives in auth.users only.
-- D8: alert log, recent destinations, pairing state, permissions and
-- practice progress stay device-local and have no table here.

create type public.alert_detail as enum ('brief', 'normal', 'detailed');

create type public.saved_place_icon as enum (
  'house', 'briefcase', 'train-front', 'stethoscope', 'coffee', 'map-pin'
);

-- ── profiles ─────────────────────────────────────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  terms_accepted_at timestamptz not null,
  last_active_at timestamptz,
  last_app_version_code integer,
  last_app_version_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_full_name_length check (char_length(full_name) between 1 and 120)
);

comment on table public.profiles is
  'One row per app user, created by trg_on_auth_user_created. Never created for admin accounts (raw_app_meta_data.account_type = ''admin'').';

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create function private.normalize_full_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.full_name = btrim(new.full_name);
  return new;
end;
$$;

create trigger trg_profiles_normalize_full_name
before insert or update on public.profiles
for each row execute function private.normalize_full_name();

-- ── user_settings ────────────────────────────────────────────────────────

create table public.user_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  alert_detail public.alert_detail not null default 'normal',
  spatial_tone boolean not null default true,
  duck_under_talkback boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_user_settings_updated_at
before update on public.user_settings
for each row execute function private.set_updated_at();

-- ── saved_places ─────────────────────────────────────────────────────────

create table public.saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null,
  icon public.saved_place_icon not null default 'map-pin',
  address_text text not null,
  latitude double precision not null,
  longitude double precision not null,
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint saved_places_label_length check (char_length(label) between 1 and 80),
  constraint saved_places_address_length check (char_length(address_text) between 1 and 200),
  constraint saved_places_note_length check (note is null or char_length(note) <= 160),
  constraint saved_places_latitude_range check (latitude between -90 and 90),
  constraint saved_places_longitude_range check (longitude between -180 and 180)
);

create index saved_places_user_id_idx on public.saved_places (user_id);
create index saved_places_user_sort_idx on public.saved_places (user_id, sort_order);

create trigger trg_saved_places_updated_at
before update on public.saved_places
for each row execute function private.set_updated_at();

create function private.normalize_saved_place()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.label = btrim(new.label);
  new.address_text = btrim(new.address_text);
  return new;
end;
$$;

create trigger trg_saved_places_normalize
before insert or update on public.saved_places
for each row execute function private.normalize_saved_place();

-- A "reasonable per-user maximum" per Section 5.1 (D10). The design shows 5
-- sample places; 20 gives real headroom without letting the table grow
-- unbounded for one user.
create function private.enforce_saved_places_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.saved_places where user_id = new.user_id) >= 20 then
    raise exception 'A Cue account can have at most 20 saved places.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_saved_places_limit
before insert on public.saved_places
for each row execute function private.enforce_saved_places_limit();

-- ── emergency_contacts ───────────────────────────────────────────────────

create table public.emergency_contacts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  name text not null,
  relationship text not null,
  phone_e164 text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint emergency_contacts_name_length check (char_length(name) between 1 and 80),
  constraint emergency_contacts_relationship_length check (char_length(relationship) between 1 and 40),
  constraint emergency_contacts_phone_e164_format check (phone_e164 ~ '^\+[1-9]\d{6,14}$')
);

create trigger trg_emergency_contacts_updated_at
before update on public.emergency_contacts
for each row execute function private.set_updated_at();

create function private.normalize_emergency_contact()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name = btrim(new.name);
  new.relationship = btrim(new.relationship);
  return new;
end;
$$;

create trigger trg_emergency_contacts_normalize
before insert or update on public.emergency_contacts
for each row execute function private.normalize_emergency_contact();

-- ── auth.users trigger: create profile + settings for app sign-ups only ──
--
-- Clients fully control raw_user_meta_data, so it is never trusted for
-- anything security-sensitive. It is only used here to seed a display name,
-- and the terms-acceptance flag is required to be explicitly true or the
-- signup itself is rejected (the checkbox in the design is mandatory).
-- Admin accounts (raw_app_meta_data.account_type = 'admin', set only by
-- admin-accept-invite using the service role) are skipped entirely.

create function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
begin
  if coalesce(new.raw_app_meta_data ->> 'account_type', '') = 'admin' then
    return new;
  end if;

  if coalesce((new.raw_user_meta_data ->> 'terms_accepted')::boolean, false) is not true then
    raise exception 'The terms and privacy notice must be accepted to create a Cue account.'
      using errcode = '23514';
  end if;

  v_full_name := btrim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  if v_full_name = '' then
    raise exception 'A name is required to create a Cue account.'
      using errcode = '23514';
  end if;
  if char_length(v_full_name) > 120 then
    v_full_name := left(v_full_name, 120);
  end if;

  insert into public.profiles (id, full_name, terms_accepted_at)
  values (new.id, v_full_name, now())
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger trg_on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_auth_user();
