-- get_app_update_status (D3), every case Section 13 calls out. Version
-- codes must always increase, so a "skipped mandatory intermediate release"
-- has to be created BEFORE the current one, not after.
begin;
select plan(13);

select tests.create_admin('upd-admin@example.com', 'Update Admin', 'admin') as admin_id \gset

-- ── no releases at all ───────────────────────────────────────────────────

select is(
  public.get_app_update_status(50),
  '{"latest": null, "update_required": false, "update_available": false}'::jsonb,
  'no releases: nothing available, nothing required'
);

savepoint sp_only_current;

insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
values ('1.0.0', 100, 'r1', false, 'published', :'admin_id'::uuid, 'k1', 'cue-1.0.0-100.apk', 10, now(), :'admin_id'::uuid);

-- ── installed equals latest ──────────────────────────────────────────────

select is(
  (public.get_app_update_status(100) -> 'update_available')::boolean,
  false,
  'installed == latest: no update available'
);
select is(
  (public.get_app_update_status(100) -> 'update_required')::boolean,
  false,
  'installed == latest: no update required'
);

-- ── installed above latest ───────────────────────────────────────────────

select is(
  (public.get_app_update_status(999) -> 'update_available')::boolean,
  false,
  'installed above latest: no update available'
);

-- ── optional update available (current not mandatory) ───────────────────

select is(
  (public.get_app_update_status(50) -> 'update_available')::boolean,
  true,
  'installed below a non-mandatory current release: update available'
);
select is(
  (public.get_app_update_status(50) -> 'update_required')::boolean,
  false,
  'installed below a non-mandatory current release: not required'
);

-- ── A2 (Phase 4): apk_sha256 is exposed in `latest`, null until published
--    with a real hash, then echoed exactly once set ──────────────────────

select is(
  public.get_app_update_status(50) -> 'latest' -> 'apk_sha256',
  'null'::jsonb,
  'apk_sha256 is null when the release predates it (nullable column, never backfilled)'
);

update public.releases set apk_sha256 = repeat('a', 64) where version_code = 100;

select is(
  public.get_app_update_status(50) -> 'latest' ->> 'apk_sha256',
  repeat('a', 64),
  'apk_sha256 is echoed back once the release has one'
);

savepoint sp_mandatory_current;

-- ── current release is itself mandatory ──────────────────────────────────

update public.releases set is_mandatory = true where version_code = 100;

select is(
  (public.get_app_update_status(50) -> 'update_required')::boolean,
  true,
  'a mandatory current release forces update_required'
);

rollback to savepoint sp_mandatory_current;
rollback to savepoint sp_only_current;

-- ── current optional, but an earlier, lower-code mandatory release was
--    skipped: created BEFORE the current one, since codes only increase ──

insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
values ('0.9.0', 90, 'mandatory intermediate', true, 'published', :'admin_id'::uuid, 'k0', 'cue-0.9.0-90.apk', 10, now(), :'admin_id'::uuid);

insert into public.releases (version_name, version_code, release_notes, is_mandatory, state, created_by, apk_object_key, apk_file_name, apk_size_bytes, published_at, published_by)
values ('1.0.0', 100, 'r1 (now current, optional)', false, 'published', :'admin_id'::uuid, 'k1', 'cue-1.0.0-100.apk', 10, now(), :'admin_id'::uuid);

select is(
  (public.get_app_update_status(50) -> 'update_required')::boolean,
  true,
  'a skipped mandatory release below the (non-mandatory) current one still forces update_required'
);

-- ── that same mandatory release, now archived, no longer forces it ──────

update public.releases set state = 'archived', archived_by = :'admin_id'::uuid, archived_at = now()
where version_code = 90;

select is(
  (public.get_app_update_status(50) -> 'update_required')::boolean,
  false,
  'an archived mandatory release no longer forces update_required'
);
select is(
  (public.get_app_update_status(50) -> 'update_available')::boolean,
  true,
  'update is still available (current release 1.0.0 is still ahead)'
);

-- ── anon caller ───────────────────────────────────────────────────────────

select tests.login_as_anon();
select lives_ok('select public.get_app_update_status(1)', 'anon can call get_app_update_status');
select tests.logout();

select * from finish();
rollback;
