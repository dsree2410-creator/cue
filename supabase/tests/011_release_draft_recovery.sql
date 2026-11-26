-- admin_release_discard_draft (Phase 4, A2) — closes the "a failed upload
-- strands a version_code" gap. Re-issuing a fresh presigned upload URL for
-- the same draft is the other half of this gap, but that needs real R2
-- access (the admin-release-reissue-upload Edge Function), so it isn't
-- pgTAP-testable here — see its own Deno tests instead.
begin;
select plan(9);

select tests.create_admin('draft-admin-a@example.com', 'Draft Admin A', 'admin') as admin_a \gset
select tests.create_admin('draft-admin-b@example.com', 'Draft Admin B', 'admin') as admin_b \gset
select tests.create_admin('draft-super@example.com', 'Draft Super', 'super_admin') as super_id \gset

select tests.login_as(:'admin_a'::uuid);
select public.admin_release_create_draft('9.0.0', 900, 'notes', false, 'cue-9.0.0-900.apk');
select (id::text) as own_draft_id from public.releases where version_code = 900 \gset

-- ── another admin cannot discard someone else's draft ───────────────────

select tests.login_as(:'admin_b'::uuid);
select throws_ok(
  format('select public.admin_release_discard_draft(%L)', :'own_draft_id'::text),
  '42501',
  null,
  'a different admin cannot discard another admin''s draft'
);

-- ── a super admin can discard any admin''s draft ─────────────────────────

select tests.login_as(:'super_id'::uuid);
select lives_ok(
  format('select public.admin_release_discard_draft(%L)', :'own_draft_id'::text),
  'a super admin can discard another admin''s draft'
);
select is(
  (select count(*)::int from public.releases where id = :'own_draft_id'::uuid),
  0,
  'the draft row is actually gone, not soft-archived'
);
select is(
  (select count(*)::int from public.admin_audit_log where action = 'release.discarded' and target_id = :'own_draft_id'::text),
  1,
  'discarding is audit-logged'
);

-- ── the freed version_code can be reused ─────────────────────────────────

select tests.login_as(:'admin_a'::uuid);
select lives_ok(
  'select public.admin_release_create_draft(''9.0.1'', 900, ''retry'', false, ''cue-9.0.1-900.apk'')',
  'once discarded, its version_code can be reused by a new draft'
);

-- ── the creator can discard their own draft ──────────────────────────────

select (id::text) as own_draft_id_2 from public.releases where version_code = 900 \gset
select lives_ok(
  format('select public.admin_release_discard_draft(%L)', :'own_draft_id_2'::text),
  'the creating admin can discard their own draft'
);

-- ── a published release cannot be discarded ──────────────────────────────

select public.admin_release_create_draft('9.0.2', 901, 'notes', false, 'cue-9.0.2-901.apk');
select (id::text) as to_publish_id from public.releases where version_code = 901 \gset
select public.admin_release_publish(:'to_publish_id'::uuid, 1000, repeat('a', 64));

select throws_ok(
  format('select public.admin_release_discard_draft(%L)', :'to_publish_id'::text),
  'P0002',
  null,
  'a published release cannot be discarded'
);

-- ── a nonexistent release id ──────────────────────────────────────────────

select throws_ok(
  format('select public.admin_release_discard_draft(%L)', gen_random_uuid()::text),
  'P0002',
  null,
  'discarding a nonexistent release id is rejected cleanly'
);

-- ── anon/unauthenticated cannot discard anything ─────────────────────────

select tests.login_as_anon();
select throws_ok(
  format('select public.admin_release_discard_draft(%L)', :'to_publish_id'::text),
  '42501',
  null,
  'anon cannot call admin_release_discard_draft at all'
);

select tests.logout();
select * from finish();
rollback;
