-- admin_release_create_draft / admin_release_publish / admin_release_set_archived
begin;
select plan(11);

select tests.create_admin('rpc-admin@example.com', 'RPC Admin', 'admin') as admin_id \gset
select tests.create_admin('rpc-superadmin@example.com', 'RPC Super Admin', 'super_admin') as super_admin_id \gset

select tests.login_as(:'admin_id'::uuid);

select lives_ok(
  format('select public.admin_release_create_draft(%L, %s, %L, %L, %L)', '3.0.0', 300, 'notes', true, 'cue-3.0.0-300.apk'),
  'an admin can create a draft release'
);

select (id::text) as release_id from public.releases where version_code = 300 \gset

select is(
  (select apk_object_key from public.releases where id = :'release_id'::uuid),
  'android/releases/300/cue-3.0.0-300.apk',
  'the object key is computed deterministically from version name/code'
);

select is(
  (select state::text from public.releases where id = :'release_id'::uuid),
  'draft',
  'the new release starts in draft state'
);

select tests.login_as(:'super_admin_id'::uuid);
select is(
  (select count(*)::int from public.admin_audit_log where action = 'release.created' and target_id = :'release_id'::text),
  1,
  'release creation is audit-logged'
);
select tests.login_as(:'admin_id'::uuid);

select throws_ok(
  format('select public.admin_release_set_archived(%L, true)', :'release_id'::text),
  '42501',
  null,
  'a plain admin cannot archive a release (super admin only)'
);

select lives_ok(
  format('select public.admin_release_publish(%L, %s, %L)', :'release_id'::text, 1000, repeat('a', 64)),
  'an admin can publish a draft release once R2 upload is verified (simulated)'
);

select is(
  (select state::text from public.releases where id = :'release_id'::uuid),
  'published',
  'the release is now published'
);

select throws_ok(
  format('select public.admin_release_publish(%L, %s, %L)', :'release_id'::text, 1000, repeat('a', 64)),
  'P0002',
  null,
  'publishing a release that is no longer a draft is rejected'
);

select tests.login_as(:'super_admin_id'::uuid);

select lives_ok(
  format('select public.admin_release_set_archived(%L, true)', :'release_id'::text),
  'a super admin can archive a published release'
);

select is(
  (select display_status from public.releases_with_status where id = :'release_id'::uuid),
  'archived',
  'the release now displays as archived'
);

select lives_ok(
  format('select public.admin_release_set_archived(%L, false)', :'release_id'::text),
  'a super admin can restore an archived release'
);

select tests.logout();
select * from finish();
rollback;
