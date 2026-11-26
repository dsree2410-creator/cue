-- Phase 4 (A2) backend gap: no admin_me()-equivalent RPC existed. The
-- private.require_active_admin()/require_active_super_admin() helpers are
-- security definer functions in the `private` schema, revoked from
-- anon/public, granted only to authenticated for use *inside* other
-- functions — they are not PostgREST-callable and return void, not an
-- identity (docs/decisions.md, Phase 3 "Context verification" section 0).
-- The portal's sidebar identity and role-aware rendering need a real "who
-- am I" call; this is it.
--
-- Deliberately returns the identity regardless of active/suspended status
-- (unlike private.is_active_admin()) — the portal itself needs to
-- distinguish "signed in, not an admin at all" (null) from "signed in,
-- admin, but suspended" (a row with status = 'suspended') to render W11's
-- suspended-admin state. Authorization for actual mutations is still
-- enforced independently by every RPC's own require_active_admin()/
-- require_active_super_admin() call — this function grants no privilege,
-- it only reports identity.
create function public.admin_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin public.admin_members;
  v_email text;
begin
  select * into v_admin from public.admin_members where user_id = auth.uid();
  if not found then
    return null;
  end if;

  select email into v_email from auth.users where id = auth.uid();

  return jsonb_build_object(
    'user_id', v_admin.user_id,
    'full_name', v_admin.full_name,
    'email', v_email,
    'role', v_admin.role,
    'status', v_admin.status
  );
end;
$$;

revoke all on function public.admin_me() from public, anon;
grant execute on function public.admin_me() to authenticated;
