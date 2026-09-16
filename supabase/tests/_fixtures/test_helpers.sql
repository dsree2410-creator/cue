-- TEST-ONLY helpers (not a migration). Simulates what PostgREST does per
-- request: set the `role` GUC and the `request.jwt.claim.*` GUCs that
-- auth.uid()/auth.role() read, for the duration of the current transaction.
-- Every pgTAP test wraps its body in BEGIN...ROLLBACK, so `set_config(...,
-- true)` (transaction-local) is enough and never leaks between tests.

create schema if not exists tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.login_as(p_user_id uuid, p_role text default 'authenticated')
returns void
language plpgsql
as $$
begin
  perform set_config('role', p_role, true);
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  perform set_config('request.jwt.claim.role', p_role, true);
end;
$$;

create function tests.login_as_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', 'anon', true);
end;
$$;

-- Back to the superuser that applied the migrations (this harness always
-- connects as `postgres`; see scripts/local_db_apply.sh).
create function tests.logout()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

-- Convenience: create an app user (auth.users row + trigger-created profile
-- and settings) and return its id.
create function tests.create_app_user(p_email text, p_full_name text default 'Test User')
returns uuid
language sql
as $$
  insert into auth.users (email, raw_user_meta_data)
  values (p_email, jsonb_build_object('full_name', p_full_name, 'terms_accepted', true))
  returning id;
$$;

-- Convenience: create an admin (auth.users row with account_type=admin, no
-- profile, plus the admin_members row).
create function tests.create_admin(p_email text, p_full_name text, p_role public.admin_role, p_status public.admin_status default 'active')
returns uuid
language plpgsql
as $$
declare
  v_id uuid;
begin
  insert into auth.users (email, raw_app_meta_data)
  values (p_email, jsonb_build_object('account_type', 'admin'))
  returning id into v_id;

  insert into public.admin_members (user_id, full_name, role, status)
  values (v_id, p_full_name, p_role, p_status);

  return v_id;
end;
$$;
