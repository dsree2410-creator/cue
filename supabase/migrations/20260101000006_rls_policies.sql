-- Row-Level Security: the full access matrix from Section 6.2. RLS is
-- enabled on every table. Where an operation is not allowed for a role, no
-- policy is created for it and no privilege is granted for it — the tests
-- in supabase/tests prove both the allowed and the denied paths.
--
-- Nothing here grants anything to `anon` on an application table: anon-
-- reachable data is exposed only through the SECURITY DEFINER RPCs in the
-- next migration (get_app_update_status, get_latest_release_public).

grant usage on schema public to anon, authenticated, service_role;

-- ── profiles ─────────────────────────────────────────────────────────────

alter table public.profiles enable row level security;

grant select on public.profiles to authenticated;
-- Column-level grant: authenticated may only ever SET full_name. Trying to
-- UPDATE any other column (last_active_at, terms_accepted_at, ...) fails
-- with a permission error before RLS is even evaluated.
grant update (full_name) on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ── user_settings ────────────────────────────────────────────────────────

alter table public.user_settings enable row level security;

grant select, insert, update, delete on public.user_settings to authenticated;

create policy user_settings_all_own on public.user_settings
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ── saved_places ─────────────────────────────────────────────────────────

alter table public.saved_places enable row level security;

grant select, insert, update, delete on public.saved_places to authenticated;

create policy saved_places_all_own on public.saved_places
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ── emergency_contacts ───────────────────────────────────────────────────

alter table public.emergency_contacts enable row level security;

grant select, insert, update, delete on public.emergency_contacts to authenticated;

create policy emergency_contacts_all_own on public.emergency_contacts
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ── admin_members ────────────────────────────────────────────────────────
-- Read-only for active admins/super admins; every write (invite accept,
-- suspend, restore, role change) happens through Edge Functions using the
-- service role, which bypasses RLS and performs its own authorization.

alter table public.admin_members enable row level security;

grant select on public.admin_members to authenticated;

create policy admin_members_select_admins on public.admin_members
  for select to authenticated
  using (private.is_active_admin());

-- ── admin_invites ────────────────────────────────────────────────────────

alter table public.admin_invites enable row level security;

grant select on public.admin_invites to authenticated;

create policy admin_invites_select_admins on public.admin_invites
  for select to authenticated
  using (private.is_active_admin());

-- ── admin_audit_log ──────────────────────────────────────────────────────
-- Append-only: no INSERT/UPDATE/DELETE policy exists for any application
-- role. Only the service role (used exclusively inside Edge Functions,
-- which own writing audit rows) can write here, by bypassing RLS entirely.

alter table public.admin_audit_log enable row level security;

grant select on public.admin_audit_log to authenticated;

create policy admin_audit_log_select_super_admin on public.admin_audit_log
  for select to authenticated
  using (private.is_active_super_admin());

-- ── releases ─────────────────────────────────────────────────────────────
-- Both admin roles can read full rows (including object keys); creating,
-- publishing, archiving and restoring only happen through Edge Functions.

alter table public.releases enable row level security;

grant select on public.releases to authenticated;

create policy releases_select_admins on public.releases
  for select to authenticated
  using (private.is_active_admin());

-- Views are separate relations from Postgres's privilege-checking point of
-- view: SELECT on the base table does not imply SELECT on a view over it,
-- even a security_invoker one. releases_with_status re-uses the same RLS
-- policy above because it runs with the querying role's own privileges.
grant select on public.releases_with_status to authenticated;

-- ── release_downloads ────────────────────────────────────────────────────
-- No direct grants to anon or authenticated at all: writes happen only via
-- the release-download Edge Function (service role); reads happen only via
-- the admin metrics RPCs (SECURITY DEFINER, bypass RLS deliberately).

alter table public.release_downloads enable row level security;

-- ── app_activity_days ────────────────────────────────────────────────────
-- Same shape: written only by record_app_activity() (SECURITY DEFINER),
-- read only by the admin metrics RPCs.

alter table public.app_activity_days enable row level security;
