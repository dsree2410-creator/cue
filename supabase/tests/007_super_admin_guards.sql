-- D4 guards: cannot suspend/demote self, cannot leave zero active super
-- admins, cannot suspend an invited-but-unaccepted user.
--
-- Note on reachability: admin_member_update requires the caller to already
-- be an active super admin. That means whenever the caller acts on a
-- DIFFERENT admin, the caller themselves is always one active super admin
-- who is not the target — so the "would leave zero" condition can only
-- ever be true when the caller targets themselves, which the separate
-- self-guard already blocks first. The count guard is still real
-- (defense-in-depth against any future code path that calls
-- private.would_remove_last_active_super_admin() without a self-check —
-- e.g. a future bulk operation), so it is tested directly here at the data
-- layer rather than indirectly re-deriving the same self-suspend case.
begin;
select plan(9);

select tests.create_admin('sa-one@example.com', 'Super Admin One', 'super_admin') as sa1 \gset
select tests.create_admin('plain-admin@example.com', 'Plain Admin', 'admin') as plain_admin \gset

select tests.login_as(:'sa1'::uuid);

select throws_ok(
  format('select public.admin_member_update(%L, %L)', :'sa1'::text, 'suspend'),
  '42501',
  null,
  'a super admin cannot suspend themselves'
);

select throws_ok(
  format('select public.admin_member_update(%L, %L, %L)', :'sa1'::text, 'change_role', 'admin'),
  '42501',
  null,
  'a super admin cannot demote themselves'
);

select ok(
  (select private.would_remove_last_active_super_admin(:'sa1'::uuid)),
  'would_remove_last_active_super_admin() is true for the sole active super admin'
);

select tests.logout();
select tests.create_admin('sa-two@example.com', 'Super Admin Two', 'super_admin') as sa2 \gset

select ok(
  not (select private.would_remove_last_active_super_admin(:'sa1'::uuid)),
  'would_remove_last_active_super_admin() is false once a second active super admin exists'
);

select tests.login_as(:'sa1'::uuid);

select lives_ok(
  format('select public.admin_member_update(%L, %L)', :'sa2'::text, 'suspend'),
  'sa1 can suspend sa2 while sa1 itself remains an active super admin'
);

select is(
  (select status::text from public.admin_members where user_id = :'sa2'::uuid),
  'suspended',
  'the target admin_members row reflects the suspension'
);

select is(
  (select count(*)::int from public.admin_audit_log where action = 'admin.suspended' and target_id = :'sa2'::text),
  1,
  'the suspension was audit-logged'
);

select ok(
  (select private.would_remove_last_active_super_admin(:'sa1'::uuid)),
  'sa1 is once again the sole active super admin after sa2''s suspension'
);

-- A plain admin cannot call admin_member_update at all.
select tests.login_as(:'plain_admin'::uuid);
select throws_ok(
  format('select public.admin_member_update(%L, %L)', :'sa1'::text, 'restore'),
  '42501',
  null,
  'a plain admin cannot call admin_member_update (super admin only)'
);

select tests.logout();
select * from finish();
rollback;
