-- Phase 4 (A2) backend gap: the app has no way to verify what it downloaded.
-- apk_sha256 is computed and stored at publish time
-- (admin_release_publish, 20260101000010) but was never returned by
-- get_app_update_status's `latest` object, so the app could never compare
-- it against the bytes it actually received.
--
-- Enforcement posture (decided here, not left implicit): the app LOGS a
-- mismatch rather than blocking the install. Rationale: apk_sha256 can be
-- null for a release published before this field existed (nullable column,
-- 20260101000004), and refusing to install whenever it's merely absent
-- would turn a data-completeness gap into a hard update failure for no
-- security benefit — R2's own object storage and the ZIP-signature check
-- already verify the file arrived intact. A mismatch when the hash IS
-- present is still logged loudly (not silently ignored) since that would
-- indicate real corruption or tampering in transit; see
-- apps/mobile/src/services/contracts/backend.ts and the real update
-- service built on top of it for where this is consumed.
create or replace function public.get_app_update_status(installed_version_code integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_current public.releases;
  v_mandatory_pending boolean;
  v_update_available boolean;
  v_update_required boolean;
  v_latest jsonb;
begin
  if installed_version_code is null or installed_version_code <= 0 then
    raise exception 'installed_version_code must be a positive integer' using errcode = '22023';
  end if;

  v_current := private.current_release();
  v_mandatory_pending := private.mandatory_update_pending(installed_version_code);

  if v_current is null then
    v_update_available := false;
    v_update_required := false;
    v_latest := null;
  else
    v_update_available := v_current.version_code > installed_version_code;
    v_update_required :=
      (v_update_available and v_current.is_mandatory)
      or v_mandatory_pending;
    v_latest := jsonb_build_object(
      'version_name', v_current.version_name,
      'version_code', v_current.version_code,
      'release_notes', v_current.release_notes,
      'apk_size_bytes', v_current.apk_size_bytes,
      'apk_sha256', v_current.apk_sha256,
      'published_at', v_current.published_at
    );
  end if;

  return jsonb_build_object(
    'update_available', v_update_available,
    'update_required', v_update_required,
    'latest', v_latest
  );
end;
$$;

-- create or replace preserves the existing grants, but stating them again
-- here is cheap insurance against ever losing them to a future replace.
revoke all on function public.get_app_update_status(integer) from public;
grant execute on function public.get_app_update_status(integer) to anon, authenticated;
