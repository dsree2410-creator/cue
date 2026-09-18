-- Phase 4: Supabase's performance advisor (get_advisors) flagged these five
-- own-row RLS policies for re-evaluating auth.uid() once per row scanned
-- instead of once per query. Wrapping it as (select auth.uid()) lets
-- Postgres treat it as an InitPlan (evaluated once), per Supabase's own
-- guidance: https://supabase.com/docs/guides/database/postgres/row-level-security#call-functions-with-select
-- Same authorization semantics, drop+recreate only because Postgres has no
-- ALTER POLICY ... USING syntax.

drop policy profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

drop policy profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy user_settings_all_own on public.user_settings;
create policy user_settings_all_own on public.user_settings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy saved_places_all_own on public.saved_places;
create policy saved_places_all_own on public.saved_places
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy emergency_contacts_all_own on public.emergency_contacts;
create policy emergency_contacts_all_own on public.emergency_contacts
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
