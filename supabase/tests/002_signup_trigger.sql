-- The auth.users trigger: creates profile + settings for app sign-ups,
-- skips admin accounts, requires terms acceptance and a name.
begin;
select plan(7);

select lives_ok(
  $$insert into auth.users (email, raw_user_meta_data)
    values ('signup-ok@example.com', '{"full_name":"New User","terms_accepted":true}'::jsonb)$$,
  'signup with a name and accepted terms succeeds'
);

select is(
  (select full_name from public.profiles p join auth.users u on u.id = p.id where u.email = 'signup-ok@example.com'),
  'New User',
  'a profile row was created with the submitted name'
);

select is(
  (select count(*)::int from public.user_settings s join auth.users u on u.id = s.user_id where u.email = 'signup-ok@example.com'),
  1,
  'a user_settings row was created for the new app user'
);

select throws_ok(
  $$insert into auth.users (email, raw_user_meta_data)
    values ('signup-no-terms@example.com', '{"full_name":"No Terms","terms_accepted":false}'::jsonb)$$,
  '23514',
  null,
  'signup without accepting terms is rejected'
);

select throws_ok(
  $$insert into auth.users (email, raw_user_meta_data)
    values ('signup-no-name@example.com', '{"terms_accepted":true}'::jsonb)$$,
  '23514',
  null,
  'signup without a name is rejected'
);

select lives_ok(
  $$insert into auth.users (email, raw_app_meta_data)
    values ('new-admin@example.com', '{"account_type":"admin"}'::jsonb)$$,
  'creating an admin-flagged auth user succeeds'
);

select is(
  (select count(*)::int from public.profiles p join auth.users u on u.id = p.id where u.email = 'new-admin@example.com'),
  0,
  'no profile is created for an admin-flagged account'
);

select * from finish();
rollback;
