-- Analytics correctness against seeded activity/downloads, audit log
-- immutability, and the export RPC's admin-vs-super-admin distinction.
begin;
select plan(14);

select tests.create_admin('metrics-admin@example.com', 'Metrics Admin', 'admin') as admin_id \gset
select tests.create_admin('metrics-superadmin@example.com', 'Metrics Super Admin', 'super_admin') as super_admin_id \gset
select tests.create_app_user('metrics-u1@example.com', 'User One') as u1 \gset
select tests.create_app_user('metrics-u2@example.com', 'User Two') as u2 \gset

select ((now() at time zone (select value from private.app_config where key = 'metrics_timezone'))::date) as today \gset

-- Daily: today has 2 distinct active users, yesterday had 1 → percent_change = 1.0000
insert into public.app_activity_days (user_id, activity_date, app_version_code, app_version_name) values
  (:'u1'::uuid, :'today'::date, 110, '1.1.0'),
  (:'u2'::uuid, :'today'::date, 100, '1.0.0'),
  (:'u1'::uuid, (:'today'::date - 1), 100, '1.0.0');

insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
values ('1.1.0', 110, 'metrics release', false, 'published', :'admin_id'::uuid, 'k', 'cue-1.1.0-110.apk', 10, now(), :'admin_id'::uuid)
returning id as release_id \gset

-- Downloads: 2 today, 1 two months ago (outside both "today" and "month to date").
insert into public.release_downloads (release_id, source, created_at) values
  (:'release_id'::uuid, 'website', now()),
  (:'release_id'::uuid, 'in_app', now()),
  (:'release_id'::uuid, 'admin_link', now() - interval '2 months');

select tests.login_as(:'admin_id'::uuid);

select is(
  ((public.admin_dashboard_metrics() -> 'active_users' -> 'daily' ->> 'current')::int),
  2,
  'daily active users counts distinct users active today'
);
select is(
  ((public.admin_dashboard_metrics() -> 'active_users' -> 'daily' ->> 'previous')::int),
  1,
  'daily previous counts distinct users active yesterday'
);
select is(
  ((public.admin_dashboard_metrics() -> 'active_users' -> 'daily' ->> 'percent_change')::numeric),
  1.0000,
  'daily percent_change is (2-1)/1 = 1.0000'
);
select is(
  (public.admin_dashboard_metrics() -> 'active_users' -> 'weekly' -> 'percent_change'),
  'null'::jsonb,
  'weekly percent_change is null when the previous 7-day window has zero active users'
);
select is(
  (public.admin_dashboard_metrics() -> 'active_users' -> 'monthly' -> 'percent_change'),
  'null'::jsonb,
  'monthly percent_change is null when the previous 30-day window has zero active users'
);
select is(
  ((public.admin_dashboard_metrics() -> 'downloads' ->> 'total')::int),
  3,
  'total downloads counts every recorded download'
);
select is(
  ((public.admin_dashboard_metrics() -> 'downloads' ->> 'today')::int),
  2,
  'downloads today excludes the one from two months ago'
);
select is(
  ((public.admin_dashboard_metrics() -> 'downloads' ->> 'month_to_date')::int),
  2,
  'downloads month-to-date excludes the one from two months ago'
);

select is(
  (select user_count from public.admin_version_distribution() where version_code = 110),
  1::bigint,
  'version distribution counts each user under their most recent version'
);
select is(
  (select percent_of_monthly_active from public.admin_version_distribution() where version_code = 110),
  50.0,
  'version distribution percentage is share of monthly active users'
);

-- ── audit log is append-only ─────────────────────────────────────────────

select tests.login_as(:'super_admin_id'::uuid);
select public.admin_export_app_users();

select is(
  (select count(*)::int from public.admin_audit_log where action = 'users.exported'),
  1,
  'admin_export_app_users writes exactly one audit row'
);

select throws_ok(
  'update public.admin_audit_log set metadata = ''{}''::jsonb',
  '42501',
  null,
  'admin_audit_log rows cannot be updated by any application role'
);
select throws_ok(
  'delete from public.admin_audit_log',
  '42501',
  null,
  'admin_audit_log rows cannot be deleted by any application role'
);

select tests.login_as(:'admin_id'::uuid);
select throws_ok(
  'select public.admin_export_app_users()',
  '42501',
  null,
  'a plain admin is denied admin_export_app_users'
);

select tests.logout();
select * from finish();
rollback;
