-- DB-level halves of admin-release-create / admin-release-publish /
-- admin-release-set-archived (Section 7.3 #1-3). Authorization, the
-- monotonic-version-code rule, the publish/archive state machine, and the
-- audit trail all live here so they're enforced regardless of caller and
-- directly testable with pgTAP. The Edge Functions wrap these for the work
-- SQL cannot do: presigning R2 URLs, verifying the uploaded object (HEAD +
-- byte-range signature check) before publish, and revoking sessions.

create function public.admin_release_create_draft(
  p_version_name text,
  p_version_code integer,
  p_release_notes text,
  p_is_mandatory boolean,
  p_apk_file_name text
)
returns public.releases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_object_key text;
  v_result public.releases;
begin
  perform private.require_active_admin();

  if p_apk_file_name is null or p_apk_file_name !~* '\.apk$' then
    raise exception 'apk_file_name must end in .apk' using errcode = '22023';
  end if;

  -- Immutable once published (Section 7.1): computed once, here, from the
  -- version identity — never renamed or reused later.
  v_object_key := format('android/releases/%s/cue-%s-%s.apk', p_version_code, p_version_name, p_version_code);

  insert into public.releases
    (version_name, version_code, release_notes, is_mandatory, apk_file_name, apk_object_key, state, created_by)
  values
    (p_version_name, p_version_code, p_release_notes, p_is_mandatory, p_apk_file_name, v_object_key, 'draft', v_actor)
  returning * into v_result;

  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
  values (v_actor, 'release.created', 'release', v_result.id::text,
          jsonb_build_object('version_name', p_version_name, 'version_code', p_version_code));

  return v_result;
end;
$$;

revoke all on function public.admin_release_create_draft(text, integer, text, boolean, text) from public, anon;
grant execute on function public.admin_release_create_draft(text, integer, text, boolean, text) to authenticated;

-- Called only after the Edge Function has confirmed with R2 that the
-- object exists, its size matches, and its first bytes are a valid
-- ZIP/APK signature — this function trusts the caller already did that.
create function public.admin_release_publish(
  p_release_id uuid,
  p_apk_size_bytes bigint,
  p_apk_sha256 text
)
returns public.releases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_result public.releases;
begin
  perform private.require_active_admin();

  update public.releases
  set state = 'published',
      apk_size_bytes = p_apk_size_bytes,
      apk_sha256 = p_apk_sha256,
      published_at = now(),
      published_by = v_actor
  where id = p_release_id and state = 'draft'
  returning * into v_result;

  if not found then
    raise exception 'release % is not a draft (already published/archived, or does not exist)', p_release_id
      using errcode = 'P0002';
  end if;

  insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
  values (v_actor, 'release.published', 'release', p_release_id::text,
          jsonb_build_object('version_name', v_result.version_name, 'version_code', v_result.version_code));

  return v_result;
end;
$$;

revoke all on function public.admin_release_publish(uuid, bigint, text) from public, anon;
grant execute on function public.admin_release_publish(uuid, bigint, text) to authenticated;

-- Super admin only (D4). p_archived = true archives a published release
-- (D2's rollback: the next-highest published release becomes current
-- automatically, since "current" is derived); false restores it.
create function public.admin_release_set_archived(p_release_id uuid, p_archived boolean)
returns public.releases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_result public.releases;
begin
  perform private.require_active_super_admin();

  if p_archived then
    update public.releases set state = 'archived', archived_by = v_actor, archived_at = now()
    where id = p_release_id and state = 'published'
    returning * into v_result;

    if not found then
      raise exception 'release % is not currently published', p_release_id using errcode = 'P0002';
    end if;

    insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
    values (v_actor, 'release.archived', 'release', p_release_id::text, '{}'::jsonb);
  else
    update public.releases set state = 'published', archived_by = null, archived_at = null
    where id = p_release_id and state = 'archived'
    returning * into v_result;

    if not found then
      raise exception 'release % is not currently archived', p_release_id using errcode = 'P0002';
    end if;

    insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
    values (v_actor, 'release.restored', 'release', p_release_id::text, '{}'::jsonb);
  end if;

  return v_result;
end;
$$;

revoke all on function public.admin_release_set_archived(uuid, boolean) from public, anon;
grant execute on function public.admin_release_set_archived(uuid, boolean) to authenticated;
