-- ============================================================================
-- LOCAL DEVELOPMENT ONLY. This file recreates the design bundle's sample
-- data (marked "Sample data" throughout the portal) so the app/website/
-- portal have something realistic to render against a local Supabase
-- stack. It is loaded only by `supabase db reset` locally and must NEVER be
-- run against a hosted (staging/production) project — there is no admin
-- email or password here that should exist in a real environment.
--
-- Every seeded account uses the password 'cue-dev-password-only' (bcrypt
-- hashed below) purely for local sign-in convenience; this is not a secret
-- worth protecting since it only ever exists in a throwaway local database.
-- ============================================================================

do $$
declare
  v_password_hash text := crypt('cue-dev-password-only', gen_salt('bf'));

  v_amara uuid; v_ravin uuid; v_shani uuid; v_dilan uuid; v_hasini uuid;

  v_u1 uuid; v_u2 uuid; v_u3 uuid; v_u4 uuid; v_u5 uuid; v_u6 uuid; v_u7 uuid; v_u8 uuid;

  v_r201 uuid; v_r210 uuid; v_r220 uuid; v_r230 uuid; v_r231 uuid; v_r240 uuid;
begin
  -- ── Admins (design's ADMINS constant) ────────────────────────────────────

  insert into auth.users (email, encrypted_password, raw_app_meta_data, email_confirmed_at)
  values ('amara@cue.app', v_password_hash, '{"account_type":"admin"}'::jsonb, now())
  returning id into v_amara;
  insert into public.admin_members (user_id, full_name, role, status, last_active_at)
  values (v_amara, 'Amara Dias', 'super_admin', 'active', now() - interval '2 hours');

  insert into auth.users (email, encrypted_password, raw_app_meta_data, email_confirmed_at)
  values ('ravin@cue.app', v_password_hash, '{"account_type":"admin"}'::jsonb, now())
  returning id into v_ravin;
  insert into public.admin_members (user_id, full_name, role, status, last_active_at, invited_by)
  values (v_ravin, 'Ravin Fernando', 'super_admin', 'active', now() - interval '1 day', v_amara);

  insert into auth.users (email, encrypted_password, raw_app_meta_data, email_confirmed_at)
  values ('shani@cue.app', v_password_hash, '{"account_type":"admin"}'::jsonb, now())
  returning id into v_shani;
  insert into public.admin_members (user_id, full_name, role, status, last_active_at, invited_by)
  values (v_shani, 'Shani Peiris', 'admin', 'active', now() - interval '4 days', v_amara);

  insert into auth.users (email, encrypted_password, raw_app_meta_data, email_confirmed_at)
  values ('dilan@cue.app', v_password_hash, '{"account_type":"admin"}'::jsonb, now())
  returning id into v_dilan;
  insert into public.admin_members (user_id, full_name, role, status, last_active_at, invited_by)
  values (v_dilan, 'Dilan Rathnayake', 'admin', 'active', now() - interval '8 days', v_amara);

  insert into auth.users (email, encrypted_password, raw_app_meta_data, email_confirmed_at)
  values ('hasini@cue.app', v_password_hash, '{"account_type":"admin"}'::jsonb, now())
  returning id into v_hasini;
  insert into public.admin_members (user_id, full_name, role, status, last_active_at, invited_by)
  values (v_hasini, 'Hasini Silva', 'admin', 'suspended', now() - interval '18 days', v_ravin);

  -- Nadia Perera: open invite only, per the design's "Invited" row —
  -- deliberately no admin_members row (matches D5: invited users cannot be
  -- suspended because they aren't members yet).
  -- The raw token is >=32 chars — admin_accept_invite's own input schema
  -- (packages/shared/src/schemas.ts) requires that of a real token, and a
  -- seed value shorter than that couldn't be used through the real
  -- accept-invite flow at all (caught building Phase 3's accept-invite
  -- screen against this exact seed row).
  insert into public.admin_invites (email, full_name, role, token_hash, expires_at, invited_by, last_sent_at)
  values ('nadia@cue.app', 'Nadia Perera', 'admin', encode(digest('seed-invite-not-a-real-token-do-not-use', 'sha256'), 'hex'), now() + interval '7 days', v_amara, now() - interval '1 day');

  -- ── Releases (design's RELEASES constant) ────────────────────────────────
  -- version_code must increase in creation order — this is also historical
  -- chronological order, so no monotonic-check conflict.

  insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, apk_sha256, published_by, published_at, archived_by, archived_at, created_at)
  values ('2.0.1', 201, 'Crash fix on Android 12 devices.', true, 'archived', v_amara,
          'android/releases/201/cue-2.0.1-201.apk', 'cue-2.0.1-201.apk', 36808704, repeat('a', 64),
          v_amara, timestamptz '2026-06-14 08:30:00+00', v_ravin, timestamptz '2026-08-01 00:00:00+00', timestamptz '2026-06-14 08:00:00+00')
  returning id into v_r201;

  insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, apk_sha256, published_by, published_at, archived_by, archived_at, created_at)
  values ('2.1.0', 210, 'Battery use reduced during continuous guiding.', false, 'archived', v_amara,
          'android/releases/210/cue-2.1.0-210.apk', 'cue-2.1.0-210.apk', 37539020, repeat('b', 64),
          v_amara, timestamptz '2026-06-30 11:50:00+00', v_ravin, timestamptz '2026-08-15 00:00:00+00', timestamptz '2026-06-30 11:30:00+00')
  returning id into v_r210;

  insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, apk_sha256, published_by, published_at, created_at)
  values ('2.2.0', 220, 'Saved places and route history.', false, 'published', v_ravin,
          'android/releases/220/cue-2.2.0-220.apk', 'cue-2.2.0-220.apk', 37958451, repeat('c', 64),
          v_ravin, timestamptz '2026-07-21 09:15:00+00', timestamptz '2026-07-21 09:00:00+00')
  returning id into v_r220;

  insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, apk_sha256, published_by, published_at, created_at)
  values ('2.3.0', 230, 'Adds brief, normal and detailed alert levels.', false, 'published', v_amara,
          'android/releases/230/cue-2.3.0-230.apk', 'cue-2.3.0-230.apk', 39430963, repeat('d', 64),
          v_amara, timestamptz '2026-08-09 16:42:00+00', timestamptz '2026-08-09 16:20:00+00')
  returning id into v_r230;

  insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, apk_sha256, published_by, published_at, created_at)
  values ('2.3.1', 231, 'Fixes repeated alerts when standing still.', true, 'published', v_amara,
          'android/releases/231/cue-2.3.1-231.apk', 'cue-2.3.1-231.apk', 39745536, repeat('e', 64),
          v_amara, timestamptz '2026-08-28 10:05:00+00', timestamptz '2026-08-28 09:45:00+00')
  returning id into v_r231;

  -- Live (D1: the only one that is really live — the design's sample data
  -- shows both 2.4.0 and 2.3.1 as "Live", which docs/decisions.md records
  -- as a sample-data bug, not something to reproduce).
  insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, apk_sha256, published_by, published_at, created_at)
  values ('2.4.0', 240, 'Faster obstacle detection and clearer voice alerts.', false, 'published', v_ravin,
          'android/releases/240/cue-2.4.0-240.apk', 'cue-2.4.0-240.apk', 40265318, repeat('f', 64),
          v_ravin, timestamptz '2026-09-12 14:20:00+00', timestamptz '2026-09-12 14:00:00+00')
  returning id into v_r240;

  -- ── App users (design's USERS constant) ──────────────────────────────────

  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('tharindu.j@gmail.com', v_password_hash, '{"full_name":"Tharindu Jayasuriya","terms_accepted":true}'::jsonb, now()) returning id into v_u1;
  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('ishara.w@gmail.com', v_password_hash, '{"full_name":"Ishara Weerasinghe","terms_accepted":true}'::jsonb, now()) returning id into v_u2;
  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('menaka.g@outlook.com', v_password_hash, '{"full_name":"Menaka Gunawardena","terms_accepted":true}'::jsonb, now()) returning id into v_u3;
  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('sanjaya.herath@gmail.com', v_password_hash, '{"full_name":"Sanjaya Herath","terms_accepted":true}'::jsonb, now()) returning id into v_u4;
  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('nethmi.w@gmail.com', v_password_hash, '{"full_name":"Nethmi Wickramasinghe","terms_accepted":true}'::jsonb, now()) returning id into v_u5;
  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('kasun.bandara@yahoo.com', v_password_hash, '{"full_name":"Kasun Bandara","terms_accepted":true}'::jsonb, now()) returning id into v_u6;
  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('dulmini.r@gmail.com', v_password_hash, '{"full_name":"Dulmini Rajapaksa","terms_accepted":true}'::jsonb, now()) returning id into v_u7;
  insert into auth.users (email, encrypted_password, raw_user_meta_data, email_confirmed_at)
  values ('pasindu.alwis@gmail.com', v_password_hash, '{"full_name":"Pasindu Alwis","terms_accepted":true}'::jsonb, now()) returning id into v_u8;

  update public.profiles set created_at = timestamptz '2026-09-02', last_active_at = now(), last_app_version_code = 240, last_app_version_name = '2.4.0' where id = v_u1;
  update public.profiles set created_at = timestamptz '2026-08-28', last_active_at = now() - interval '90 minutes', last_app_version_code = 240, last_app_version_name = '2.4.0' where id = v_u2;
  update public.profiles set created_at = timestamptz '2026-08-21', last_active_at = now() - interval '1 day', last_app_version_code = 240, last_app_version_name = '2.4.0' where id = v_u3;
  update public.profiles set created_at = timestamptz '2026-08-14', last_active_at = now() - interval '1 day', last_app_version_code = 231, last_app_version_name = '2.3.1' where id = v_u4;
  update public.profiles set created_at = timestamptz '2026-08-09', last_active_at = now() - interval '3 days', last_app_version_code = 231, last_app_version_name = '2.3.1' where id = v_u5;
  update public.profiles set created_at = timestamptz '2026-07-31', last_active_at = now() - interval '4 days', last_app_version_code = 240, last_app_version_name = '2.4.0' where id = v_u6;
  update public.profiles set created_at = timestamptz '2026-07-23', last_active_at = now() - interval '6 days', last_app_version_code = 230, last_app_version_name = '2.3.0' where id = v_u7;
  update public.profiles set created_at = timestamptz '2026-07-18', last_active_at = now() - interval '12 days', last_app_version_code = 220, last_app_version_name = '2.2.0' where id = v_u8;

  -- A little saved-place / settings / emergency-contact data on the first
  -- user so the app screens have something real to render locally.
  insert into public.saved_places (user_id, label, icon, address_text, latitude, longitude, note, sort_order) values
    (v_u1, 'Home', 'house', '221B Baker Street, Colombo', 6.9271, 79.8612, null, 0),
    (v_u1, 'Office', 'briefcase', 'World Trade Center, Colombo', 6.9339, 79.8428, null, 1),
    (v_u1, 'Clinic', 'stethoscope', 'Asiri Hospital, Colombo', 6.9077, 79.8636, 'Dr Rao · Wednesdays', 2);
  insert into public.emergency_contacts (user_id, priority, name, relationship, phone_e164) values
    (v_u1, 1, 'Priya', 'sister', '+94771234567'),
    (v_u1, 2, 'Ravi', 'brother', '+94771234568');

  -- ── Activity, for the last 30 days, so admin_dashboard_metrics and
  --    admin_version_distribution return something non-trivial locally ───

  insert into public.app_activity_days (user_id, activity_date, app_version_code, app_version_name)
  select u.id, d::date, u.version_code, u.version_name
  from (values
    (v_u1, 240, '2.4.0'), (v_u2, 240, '2.4.0'), (v_u3, 240, '2.4.0'),
    (v_u4, 231, '2.3.1'), (v_u5, 231, '2.3.1'), (v_u6, 240, '2.4.0'),
    (v_u7, 230, '2.3.0'), (v_u8, 220, '2.2.0')
  ) as u(id, version_code, version_name)
  cross join generate_series(current_date - 6, current_date, interval '1 day') as d
  on conflict (user_id, activity_date) do nothing;

  -- ── Downloads spread over the last 40 days across sources ───────────────
  -- (The design's large per-release counts — e.g. 4,812 for 2.4.0 — are
  -- cosmetic sample data on the prototype, not something worth reproducing
  -- as literal rows; this seeds enough real rows to exercise the metrics
  -- queries locally.)

  insert into public.release_downloads (release_id, source, created_at)
  select r.id, s.source::public.download_source, now() - (n || ' days')::interval - (random() * interval '20 hours')
  from (values (v_r240), (v_r231), (v_r230)) as r(id)
  cross join (values ('website'), ('in_app'), ('admin_link')) as s(source)
  cross join generate_series(0, 39) as n
  where random() < 0.4;

end $$;
