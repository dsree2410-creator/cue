-- Phase 4 fix: bootstrapping the first super admin failed against a real
-- hosted project with "The terms and privacy notice must be accepted to
-- create a Cue account." even though the Admin API call set
-- app_metadata.account_type = 'admin' — confirmed via Postgres logs that
-- this trigger's admin-detection branch (checking
-- new.raw_app_meta_data ->> 'account_type') never matched, meaning
-- raw_app_meta_data was not reliably visible to this AFTER INSERT
-- trigger for an admin.createUser() call on this platform, despite
-- Supabase's own docs showing exactly this pattern.
--
-- Fix: key off raw_user_meta_data instead — Supabase's own documented,
-- reliable mechanism for same-transaction AFTER INSERT triggers (their
-- own canonical handle_new_user example uses it the same way). Every
-- admin-created account (bootstrap script, admin-accept-invite) is
-- created with app_metadata only and never passes user_metadata, so an
-- empty raw_user_meta_data reliably means "not an app-user signup" —
-- skip profile creation silently instead of raising. A real signup
-- (apps/mobile's signUp()) always sends full_name/terms_accepted via
-- user_metadata, so the same validation as before still applies to it.
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
begin
  if coalesce(new.raw_user_meta_data, '{}'::jsonb) = '{}'::jsonb then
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
