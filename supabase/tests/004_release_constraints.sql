-- Release constraints enforced at the database level (Definition of Done:
-- "invalid releases are rejected at the database level, not only in
-- functions").
begin;
select plan(9);

select tests.create_admin('rel-admin@example.com', 'Release Admin', 'admin') as admin_id \gset

select lives_ok(
  format(
    $$insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by)
      values ('1.0.0', 100, 'first', false, 'draft', %L)$$,
    :'admin_id'::text
  ),
  'a valid draft release can be created'
);

select throws_ok(
  format(
    $$insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by)
      values ('1.0.1', 100, 'dup code', false, 'draft', %L)$$,
    :'admin_id'::text
  ),
  null, null,
  'a duplicate version_code is rejected'
);

select throws_ok(
  format(
    $$insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by)
      values ('1.0.0', 101, 'dup name', false, 'draft', %L)$$,
    :'admin_id'::text
  ),
  '23505',
  null,
  'a duplicate version_name is rejected'
);

select throws_ok(
  format(
    $$insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by)
      values ('1.0.2', 99, 'lower code', false, 'draft', %L)$$,
    :'admin_id'::text
  ),
  '23514',
  null,
  'a version_code lower than an existing (even non-max) code is rejected'
);

select throws_ok(
  format(
    $$insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by)
      values ('not-semver', 200, 'bad format', false, 'draft', %L)$$,
    :'admin_id'::text
  ),
  '23514',
  null,
  'an invalid version_name format is rejected'
);

select throws_ok(
  format(
    $$insert into public.releases
        (version_name, version_code, release_notes, is_mandatory, state, created_by, published_at, published_by)
      values ('2.0.0', 200, 'no object', false, 'published', %L, now(), %L)$$,
    :'admin_id'::text, :'admin_id'::text
  ),
  '23514',
  null,
  'publishing without apk object metadata is rejected'
);

select throws_ok(
  format(
    $$insert into public.releases
        (version_name, version_code, release_notes, is_mandatory, state, created_by,
         apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
      values ('2.0.0', 200, 'too big', false, 'published', %L, 'k', 'cue-2.0.0-200.apk', 210 * 1024 * 1024, now(), %L)$$,
    :'admin_id'::text, :'admin_id'::text
  ),
  '23514',
  null,
  'an APK larger than 200MB is rejected'
);

select throws_ok(
  format(
    $$insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by)
      values ('2.0.0', 2100000001, 'code too high', false, 'draft', %L)$$,
    :'admin_id'::text
  ),
  '23514',
  null,
  'a version_code above Android''s maximum is rejected'
);

select lives_ok(
  format(
    $$insert into public.releases
        (version_name, version_code, release_notes, is_mandatory, state, created_by,
         apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
      values ('2.0.0', 200, 'valid publish', false, 'published', %L, 'k', 'cue-2.0.0-200.apk', 1000, now(), %L)$$,
    :'admin_id'::text, :'admin_id'::text
  ),
  'publishing with full object metadata succeeds'
);

select * from finish();
rollback;
