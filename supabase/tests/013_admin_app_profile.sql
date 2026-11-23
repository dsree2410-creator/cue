-- Admins in the phone app: ensure_app_profile gives an admin account an app
-- profile (after accepting the terms in the app); nobody else.
begin;
select plan(7);

select tests.create_admin('boss@example.com', 'Boss Admin', 'super_admin') as admin_id \gset
select tests.create_app_user('alice@example.com', 'Alice') as alice_id \gset

select tests.login_as(:'admin_id'::uuid);

select throws_ok(
  $$select public.ensure_app_profile(false)$$,
  '23514', null,
  'an admin must accept the terms first'
);

select lives_ok($$select public.ensure_app_profile(true)$$, 'an admin who accepted the terms gets an app profile');

select results_eq(
  $$select full_name from public.profiles where id = auth.uid()$$,
  $$values ('Boss Admin'::text)$$,
  'named as on the admin team'
);

select ok(exists(select 1 from public.user_settings where user_id = auth.uid()), 'with default settings');

select lives_ok($$select public.ensure_app_profile(true)$$, 'calling it again changes nothing');

-- A user who already has a profile: nothing happens.
select tests.login_as(:'alice_id'::uuid);
select lives_ok($$select public.ensure_app_profile(true)$$, 'an app user already has a profile: no-op');

select tests.login_as_anon();
select throws_ok($$select public.ensure_app_profile(true)$$, '42501', null, 'not callable without signing in');

select * from finish();
rollback;
