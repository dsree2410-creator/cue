-- Admins in the phone app (2026-11-23, product decision): the same email
-- should work in the admin portal and in the phone app.
--
-- Admin accounts are created without an app profile (see
-- 20260101000017: no user_metadata, so handle_new_auth_user skips them),
-- and every app screen needs one, so signing into the app with an admin
-- email failed at its first profile read. The app now calls this after a
-- sign-in finds no profile: for an admin only, it creates the profile
-- (named as on the admin team) and the default settings.
--
-- Terms: the app only lets anyone sign in after they tick "I accept the
-- terms and privacy notice"; p_terms_accepted carries that, and
-- terms_accepted_at records it, as signup does for everyone else.
create or replace function public.ensure_app_profile(p_terms_accepted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if exists (select 1 from public.profiles where id = v_uid) then
    return;
  end if;
  -- Only admins are ever without a profile; nobody else gets one this way.
  select btrim(full_name) into v_name from public.admin_members where user_id = v_uid;
  if v_name is null then
    raise exception 'ensure_app_profile is only for admin accounts' using errcode = '42501';
  end if;
  if coalesce(p_terms_accepted, false) is not true then
    raise exception 'The terms and privacy notice must be accepted to use Cue.' using errcode = '23514';
  end if;
  if v_name = '' then
    v_name := 'Cue admin';
  end if;

  insert into public.profiles (id, full_name, terms_accepted_at)
  values (v_uid, left(v_name, 120), now())
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function public.ensure_app_profile(boolean) from public, anon;
grant execute on function public.ensure_app_profile(boolean) to authenticated;
