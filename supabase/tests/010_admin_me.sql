-- admin_me() (Phase 4, A2) — the "who am I" RPC the portal needs to render
-- its own identity and role-aware UI, since no such call existed in Phase 1.
begin;
select plan(7);

select tests.create_admin('me-admin@example.com', 'Me Admin', 'admin') as admin_id \gset
select tests.create_admin('me-super@example.com', 'Me Super', 'super_admin', 'suspended') as suspended_super_id \gset
select tests.create_app_user('me-appuser@example.com', 'Me App User') as app_user_id \gset

select tests.login_as(:'admin_id'::uuid);

select is(
  public.admin_me(),
  jsonb_build_object('user_id', :'admin_id'::uuid, 'full_name', 'Me Admin', 'email', 'me-admin@example.com', 'role', 'admin', 'status', 'active'),
  'an active admin gets back their own identity, role and status'
);

select tests.login_as(:'suspended_super_id'::uuid);

select is(
  (public.admin_me() ->> 'status'),
  'suspended',
  'a suspended super admin still gets their identity back — this is a lookup, not a gate'
);
select is(
  (public.admin_me() ->> 'role'),
  'super_admin',
  'role is reported accurately even while suspended'
);

select tests.login_as(:'app_user_id'::uuid);

select is(
  public.admin_me(),
  null,
  'an app user (not an admin_members row at all) gets null, not an error'
);

select tests.login_as_anon();

select throws_ok(
  'select public.admin_me()',
  '42501',
  null,
  'anon cannot call admin_me at all (no execute grant)'
);

select tests.logout();

select is(
  public.admin_me(),
  null,
  'no signed-in caller at all (auth.uid() is null) returns null cleanly, never an error'
);

-- A caller with no admin_members row and no profiles row either (neither
-- app user nor admin — shouldn't normally happen, but admin_me must not
-- assume one exists) still returns null cleanly.
select tests.create_admin('me-throwaway@example.com', 'Throwaway', 'admin') as throwaway_id \gset
delete from public.admin_members where user_id = :'throwaway_id'::uuid;
select tests.login_as(:'throwaway_id'::uuid);
select is(
  public.admin_me(),
  null,
  'a caller with no admin_members row at all returns null'
);

select tests.logout();
select * from finish();
rollback;
