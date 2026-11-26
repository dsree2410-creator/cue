-- The DB-level half of admin-member-update (Section 7.3 #7): suspend,
-- restore, or change the role of an existing admin_members row, with every
-- guard from D4/Section 13 enforced here so it holds regardless of caller
-- and is directly testable with pgTAP (not just inside Edge Function code).
--
-- The Edge Function wraps this RPC and additionally revokes the target's
-- sessions via the Auth Admin API on suspend (not expressible in SQL) — see
-- supabase/functions/admin-member-update/index.ts.

create function public.admin_member_update(
  p_target_user_id uuid,
  p_action text, -- 'suspend' | 'restore' | 'change_role'
  p_new_role public.admin_role default null
)
returns public.admin_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_target public.admin_members;
  v_result public.admin_members;
begin
  perform private.require_active_super_admin();

  if p_action not in ('suspend', 'restore', 'change_role') then
    raise exception 'unknown action: %', p_action using errcode = '22023';
  end if;

  select * into v_target from public.admin_members where user_id = p_target_user_id;
  if not found then
    raise exception
      'target is not an existing admin member — invited users cannot be suspended, restored, or have their role changed (resend or revoke the invite instead)'
      using errcode = 'P0002';
  end if;

  if p_target_user_id = v_actor and p_action in ('suspend', 'change_role') then
    raise exception 'a super admin cannot % themselves', p_action using errcode = '42501';
  end if;

  if p_action = 'suspend' then
    if private.would_remove_last_active_super_admin(p_target_user_id) then
      raise exception 'cannot suspend the last active super admin' using errcode = '42501';
    end if;

    update public.admin_members set status = 'suspended'
    where user_id = p_target_user_id
    returning * into v_result;

    insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
    values (v_actor, 'admin.suspended', 'admin_member', p_target_user_id::text, '{}'::jsonb);

  elsif p_action = 'restore' then
    update public.admin_members set status = 'active'
    where user_id = p_target_user_id
    returning * into v_result;

    insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
    values (v_actor, 'admin.restored', 'admin_member', p_target_user_id::text, '{}'::jsonb);

  elsif p_action = 'change_role' then
    if p_new_role is null then
      raise exception 'p_new_role is required for the change_role action' using errcode = '22023';
    end if;
    if p_new_role = 'admin' and private.would_remove_last_active_super_admin(p_target_user_id) then
      raise exception 'cannot demote the last active super admin' using errcode = '42501';
    end if;

    update public.admin_members set role = p_new_role
    where user_id = p_target_user_id
    returning * into v_result;

    insert into public.admin_audit_log (actor_user_id, action, target_type, target_id, metadata)
    values (v_actor, 'admin.role_changed', 'admin_member', p_target_user_id::text,
            jsonb_build_object('previous_role', v_target.role, 'new_role', p_new_role));
  end if;

  return v_result;
end;
$$;

revoke all on function public.admin_member_update(uuid, text, public.admin_role) from public, anon;
grant execute on function public.admin_member_update(uuid, text, public.admin_role) to authenticated;
