-- Phase 4: Supabase's performance advisor (get_advisors) flagged five
-- foreign keys with no covering index — harmless at today's near-empty
-- table sizes, but a real cost once admin_invites/admin_members/releases/
-- release_downloads grow (every FK-side delete/update does a sequential
-- scan of the referencing table to check for orphans without one). Purely
-- additive, no data or behavior change.

create index admin_invites_invited_by_idx on public.admin_invites (invited_by);
create index admin_members_invited_by_idx on public.admin_members (invited_by);
create index release_downloads_user_id_idx on public.release_downloads (user_id);
create index releases_archived_by_idx on public.releases (archived_by);
create index releases_published_by_idx on public.releases (published_by);
