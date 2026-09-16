-- Admin authorization matrix (Section 6.2) across every identity the master
-- prompt calls out: anon, an app user, an active admin, an active super
-- admin, a suspended admin, an accepted-then-suspended super admin, and a
-- user with only an open (unaccepted) invite. Suspended/invited-only users
-- must be treated as "not an admin" everywhere, even on direct table SELECT.
begin;
select plan(24);

select tests.create_app_user('appuser@example.com', 'App User') as app_user_id \gset
select tests.create_admin('admin1@example.com', 'Admin One', 'admin') as admin_id \gset
select tests.create_admin('superadmin1@example.com', 'Super Admin One', 'super_admin') as super_admin_id \gset
select tests.create_admin('suspended-admin@example.com', 'Suspended Admin', 'admin', 'suspended') as suspended_admin_id \gset
select tests.create_admin('suspended-superadmin@example.com', 'Suspended Super', 'super_admin', 'suspended') as suspended_super_admin_id \gset
select tests.create_app_user('invited-only@example.com', 'Invited Only') as invited_only_id \gset

insert into public.admin_invites (email, full_name, role, token_hash, expires_at, invited_by)
values ('invited-only@example.com', 'Invited Only', 'admin', 'deadbeef', now() + interval '7 days', :'admin_id'::uuid);

-- a published release so releases-table visibility has something to hide/show
insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
values ('1.0.0', 100, 'first', false, 'published', :'admin_id'::uuid, 'k', 'cue-1.0.0-100.apk', 10, now(), :'admin_id'::uuid);

-- ── anon: no grant at all on any admin-facing table ─────────────────────

select tests.login_as_anon();
select throws_ok('select * from public.admin_members', '42501', null, 'anon has no SELECT grant on admin_members');
select throws_ok('select * from public.releases', '42501', null, 'anon has no SELECT grant on releases');
select throws_ok('select public.admin_dashboard_metrics()', null, null, 'anon cannot call admin_dashboard_metrics (no EXECUTE grant)');

-- ── app user: has no admin_members row → RLS filters to zero rows ──────

select tests.login_as(:'app_user_id'::uuid);
select is((select count(*)::int from public.admin_members), 0, 'app user sees zero admin_members rows');
select is((select count(*)::int from public.releases), 0, 'app user sees zero releases rows');
select throws_ok('select public.admin_dashboard_metrics()', '42501', null, 'app user is denied by admin_dashboard_metrics');
select throws_ok('select public.admin_list_team()', '42501', null, 'app user is denied by admin_list_team');
select lives_ok(
  format('select public.record_app_activity(%s, %L)', 100, '1.0.0'),
  'record_app_activity works for a real app user'
);

-- ── active admin ─────────────────────────────────────────────────────────

select tests.login_as(:'admin_id'::uuid);
select ok((select count(*)::int from public.admin_members) > 0, 'active admin sees admin_members rows');
select ok((select count(*)::int from public.releases) > 0, 'active admin sees releases rows');
select is((select count(*)::int from public.admin_audit_log), 0, 'a plain admin sees zero admin_audit_log rows (super admin only)');
select lives_ok('select public.admin_dashboard_metrics()', 'admin can call admin_dashboard_metrics');
select throws_ok('select public.admin_export_app_users()', '42501', null, 'a plain admin is denied admin_export_app_users (super admin only)');
select throws_ok(
  format('select public.record_app_activity(%s, %L)', 100, '1.0.0'),
  '42501',
  null,
  'record_app_activity is denied for an admin account (it has no profiles row)'
);

-- ── active super admin ───────────────────────────────────────────────────

select tests.login_as(:'super_admin_id'::uuid);
select ok((select count(*)::int from public.admin_audit_log) >= 0, 'super admin can query admin_audit_log without error');
select lives_ok('select public.admin_export_app_users()', 'super admin can call admin_export_app_users');

-- ── suspended admin: is_active_admin() must be false immediately ───────

select tests.login_as(:'suspended_admin_id'::uuid);
select is((select count(*)::int from public.admin_members), 0, 'a suspended admin sees zero admin_members rows');
select is((select count(*)::int from public.releases), 0, 'a suspended admin sees zero releases rows');
select throws_ok('select public.admin_dashboard_metrics()', '42501', null, 'a suspended admin is denied by admin_dashboard_metrics');

-- ── accepted-then-suspended super admin: same treatment ─────────────────

select tests.login_as(:'suspended_super_admin_id'::uuid);
select throws_ok('select public.admin_export_app_users()', '42501', null, 'a suspended super admin is denied admin_export_app_users');
select throws_ok('select public.admin_list_team()', '42501', null, 'a suspended super admin is denied admin_list_team');

-- ── a user with only an open, unaccepted invite ─────────────────────────

select tests.login_as(:'invited_only_id'::uuid);
select is((select count(*)::int from public.admin_members), 0, 'an invited-but-unaccepted user sees zero admin_members rows');
select throws_ok('select public.admin_dashboard_metrics()', '42501', null, 'an invited-but-unaccepted user is denied admin_dashboard_metrics');

select tests.login_as(:'super_admin_id'::uuid);
select throws_ok(
  format('select public.admin_member_update(%L, %L)', :'invited_only_id'::text, 'suspend'),
  'P0002',
  null,
  'a super admin cannot suspend an invited-but-unaccepted user (no admin_members row exists for them)'
);

select tests.logout();
select * from finish();
rollback;
