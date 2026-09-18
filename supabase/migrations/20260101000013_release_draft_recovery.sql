-- Phase 4 (A2) backend gap: "a failed upload strands a version_code until
-- some cleanup happens" — version_code is enforced strictly monotonic
-- (20260101000004's trigger) and never reused once burned, so an admin
-- whose upload failed partway through had no way to retry or free that
-- code for a corrected release. This RPC closes half of that gap (discard);
-- the other half (re-issuing a fresh presigned upload URL for the same
-- still-draft object key) needs R2 access and lives in the
-- admin-release-reissue-upload Edge Function instead, since SQL cannot
-- presign a URL.
--
-- Deleting the row is deliberate, not a soft-archive: a draft was never
-- published, so it was never "a version" anyone could have installed —
-- D1/D2's "codes are never reused" principle protects published history,
-- not an abandoned reservation. Deleting it is what actually frees the
-- version_code for reuse (the monotonic trigger only compares against rows
-- that still exist).
create function public.admin_release_discard_draft(p_release_id uuid)
returns public.releases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_is_super boolean;
  v_target public.releases;
begin
  perform private.require_active_admin();
  v_actor_is_super := private.is_active_super_admin();

  select * into v_target from public.releases where id = p_release_id;
  if not found then
    raise exception 'release % does not exist', p_release_id using errcode = 'P0002';
  end if;

  if v_target.state <> 'draft' then
    raise exception 'release % is not a draft (already published or archived)', p_release_id
      using errcode = 'P0002';
  end if;

  if v_target.created_by <> v_actor and not v_actor_is_super then
    raise exception 'only the admin who created this draft, or a super admin, may discard it'
      using errcode = '42501';
  end if;

  delete from public.releases where id = p_release_id;

  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
  values (v_actor, 'release.discarded', 'release', p_release_id::text,
          jsonb_build_object('version_name', v_target.version_name, 'version_code', v_target.version_code));

  return v_target;
end;
$$;

revoke all on function public.admin_release_discard_draft(uuid) from public, anon;
grant execute on function public.admin_release_discard_draft(uuid) to authenticated;
