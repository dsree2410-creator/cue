-- Authorization helpers. Admin authority comes only from admin_members rows
-- with status = 'active', checked fresh on every call — never from JWT
-- custom claims, so suspension takes effect immediately even for a session
-- whose access token was issued before the suspension.
--
-- All are security definer + set search_path = '' + fully schema-qualified
-- references, per Section 6.1. EXECUTE is revoked from public/anon by
-- default and granted only to authenticated (these are meant to be called
-- from inside RLS policies and RPCs evaluated as the authenticated role).

create function private.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_members m
    where m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create function private.is_active_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_members m
    where m.user_id = auth.uid() and m.status = 'active' and m.role = 'super_admin'
  );
$$;

create function private.current_admin_role()
returns public.admin_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role from public.admin_members m
  where m.user_id = auth.uid() and m.status = 'active';
$$;

-- Used before suspending, demoting, or restoring-with-role-change so the
-- system is never left with zero active super admins.
create function private.would_remove_last_active_super_admin(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1 from public.admin_members m
      where m.user_id = p_user_id and m.role = 'super_admin' and m.status = 'active'
    )
    and not exists (
      select 1 from public.admin_members m2
      where m2.role = 'super_admin' and m2.status = 'active' and m2.user_id <> p_user_id
    );
$$;

revoke all on function private.is_active_admin() from public, anon;
revoke all on function private.is_active_super_admin() from public, anon;
revoke all on function private.current_admin_role() from public, anon;
revoke all on function private.would_remove_last_active_super_admin(uuid) from public, anon;

grant execute on function private.is_active_admin() to authenticated;
grant execute on function private.is_active_super_admin() to authenticated;
grant execute on function private.current_admin_role() to authenticated;
grant execute on function private.would_remove_last_active_super_admin(uuid) to authenticated;

-- RLS policies evaluate their USING/WITH CHECK expressions as the querying
-- role itself (not the function owner), so calling a schema-qualified
-- private.* helper from a policy requires USAGE on the private schema, in
-- addition to EXECUTE on the specific function granted above. This does not
-- expose anything else in `private` — authenticated still has no grants on
-- private.app_config or any other private object. anon never evaluates a
-- policy that calls these helpers (it has no direct table grants at all),
-- so it is deliberately left without USAGE here.
grant usage on schema private to authenticated;
