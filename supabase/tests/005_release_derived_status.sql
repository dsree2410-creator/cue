-- D1/D2: derived current-release status. Exactly one "live" release at a
-- time; archiving it promotes the next-highest published release; restoring
-- brings it back; drafts are never visible through the public helpers.
begin;
select plan(9);

select tests.create_admin('status-admin@example.com', 'Status Admin', 'admin') as admin_id \gset

insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
values
  ('1.0.0', 100, 'r1', false, 'published', :'admin_id'::uuid, 'k1', 'cue-1.0.0-100.apk', 10, now(), :'admin_id'::uuid),
  ('1.1.0', 110, 'r2', false, 'published', :'admin_id'::uuid, 'k2', 'cue-1.1.0-110.apk', 10, now(), :'admin_id'::uuid),
  ('1.2.0', 120, 'r3', false, 'published', :'admin_id'::uuid, 'k3', 'cue-1.2.0-120.apk', 10, now(), :'admin_id'::uuid);

insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by)
values ('1.3.0', 130, 'r4 draft', false, 'draft', :'admin_id'::uuid);

select is(
  (select count(*)::int from public.releases_with_status where display_status = 'live'),
  1,
  'exactly one release is ever displayed as live'
);

select is(
  (select version_name from public.releases_with_status where display_status = 'live'),
  '1.2.0',
  'the live release is the highest-version_code published, non-archived release'
);

select is(
  (select array_agg(version_name order by version_name) from public.releases_with_status where display_status = 'superseded'),
  array['1.0.0', '1.1.0'],
  'every other published release displays as superseded'
);

select is(
  (select display_status from public.releases_with_status where version_name = '1.3.0'),
  'draft',
  'the draft release displays as draft'
);

select is((select (private.current_release()).version_name), '1.2.0', 'private.current_release() returns the live release');
select is((select public.get_latest_release_public() ->> 'version_name'), '1.2.0', 'get_latest_release_public() reflects the live release');

-- Archive the current release: the Edge Function's job is authorization and
-- the audit-log write; the state transition itself is a plain UPDATE.
update public.releases set state = 'archived', archived_by = :'admin_id'::uuid, archived_at = now()
where version_name = '1.2.0';

select is(
  (select version_name from public.releases_with_status where display_status = 'live'),
  '1.1.0',
  'archiving the current release promotes the next-highest published release'
);

-- Restore it.
update public.releases set state = 'published', archived_by = null, archived_at = null
where version_name = '1.2.0';

select is(
  (select version_name from public.releases_with_status where display_status = 'live'),
  '1.2.0',
  'restoring the archived release brings it back as live'
);

select is(
  (select public.get_app_update_status(90) -> 'latest' ->> 'version_name'),
  '1.2.0',
  'get_app_update_status only ever surfaces published, non-draft releases'
);

select * from finish();
rollback;
