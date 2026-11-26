-- App user data RLS: own-row CRUD, cross-user isolation, and the
-- column-level restriction that limits profile updates to full_name.
begin;
select plan(15);

select tests.create_app_user('alice@example.com', 'Alice') as alice_id \gset
select tests.create_app_user('bob@example.com', 'Bob') as bob_id \gset

-- ── profiles ─────────────────────────────────────────────────────────────

select tests.login_as(:'alice_id'::uuid);

select is(
  (select full_name from public.profiles where id = :'alice_id'::uuid),
  'Alice',
  'app user can read their own profile'
);

select is(
  (select count(*)::int from public.profiles where id = :'bob_id'::uuid),
  0,
  'app user A cannot read app user B''s profile (RLS filters silently)'
);

select lives_ok(
  format('update public.profiles set full_name = %L where id = %L', 'Alice Renamed', :'alice_id'::text),
  'app user can update their own full_name'
);

select is(
  (select full_name from public.profiles where id = :'alice_id'::uuid),
  'Alice Renamed',
  'the full_name update was actually applied'
);

select throws_ok(
  format('update public.profiles set last_active_at = now() where id = %L', :'alice_id'::text),
  '42501',
  null,
  'app user cannot update any profile column other than full_name'
);

select results_eq(
  format('update public.profiles set full_name = %L where id = %L returning full_name', 'Hacked', :'bob_id'::text),
  'select null::text where false',
  'app user A updating app user B''s profile row affects zero rows'
);

-- ── user_settings ────────────────────────────────────────────────────────

select is(
  (select alert_detail::text from public.user_settings where user_id = :'alice_id'::uuid),
  'normal',
  'user_settings defaults to alert_detail = normal'
);

select lives_ok(
  format('update public.user_settings set alert_detail = %L where user_id = %L', 'detailed', :'alice_id'::text),
  'app user can update their own settings'
);

select is(
  (select count(*)::int from public.user_settings where user_id = :'bob_id'::uuid),
  0,
  'app user A cannot read app user B''s settings'
);

-- ── saved_places ─────────────────────────────────────────────────────────

select lives_ok(
  format(
    'insert into public.saved_places (user_id, label, address_text, latitude, longitude) values (%L, %L, %L, %s, %s)',
    :'alice_id'::text, 'Home', '221B Baker Street', 12.9716, 77.5946
  ),
  'app user can insert their own saved place'
);

select is(
  (select count(*)::int from public.saved_places where user_id = :'alice_id'::uuid),
  1,
  'the saved place was inserted for the right user'
);

select is(
  (select count(*)::int from public.saved_places where user_id = :'bob_id'::uuid),
  0,
  'app user A cannot see app user B''s saved places'
);

select throws_ok(
  format(
    'insert into public.saved_places (user_id, label, address_text, latitude, longitude) values (%L, %L, %L, %s, %s)',
    :'bob_id'::text, 'Injected', 'nowhere', 0, 0
  ),
  '42501',
  null,
  'app user A cannot insert a saved place for app user B (RLS with check)'
);

-- ── emergency_contacts ───────────────────────────────────────────────────

select lives_ok(
  format(
    'insert into public.emergency_contacts (user_id, priority, name, relationship, phone_e164) values (%L, 1, %L, %L, %L)',
    :'alice_id'::text, 'Priya', 'sister', '+919812345678'
  ),
  'app user can insert their own emergency contact'
);

select is(
  (select count(*)::int from public.emergency_contacts where user_id = :'bob_id'::uuid),
  0,
  'app user A cannot see app user B''s emergency contact'
);

select tests.logout();
select * from finish();
rollback;
