-- Security audit (2026-11-26), LOW: release-download is public, and every
-- call adds a release_downloads row, so a script could inflate the download
-- counts and grow the table without limit. Downloads still always work;
-- only the counting is limited:
-- - the same signed-in user downloading the same release again within an
--   hour is not counted again;
-- - at most 500 downloads per release per hour are counted.
-- (The website calls release-download from its own server, so every website
-- download comes from the same few addresses: a per-address limit would
-- throttle real users, so there is none.)

create index if not exists release_downloads_release_created_idx
  on public.release_downloads (release_id, created_at);

create or replace function private.limit_release_download_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and exists (
    select 1 from public.release_downloads
     where release_id = new.release_id and user_id = new.user_id
       and created_at > now() - interval '1 hour'
  ) then
    return null;
  end if;
  if (select count(*) from public.release_downloads
       where release_id = new.release_id and created_at > now() - interval '1 hour') >= 500 then
    return null;
  end if;
  return new;
end;
$$;

revoke all on function private.limit_release_download_rows() from public, anon, authenticated;

create trigger release_downloads_limit
  before insert on public.release_downloads
  for each row execute function private.limit_release_download_rows();
