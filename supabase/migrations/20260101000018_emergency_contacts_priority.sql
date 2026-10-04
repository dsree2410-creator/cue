-- PS7 (docs/decisions.md): up to four emergency contacts per app user, each
-- with a priority (1 is called first). Previously one row per user, keyed by
-- user_id.

alter table public.emergency_contacts
  add column priority smallint not null default 1;

-- Existing rows become each user's priority-1 contact.
alter table public.emergency_contacts
  alter column priority drop default;

alter table public.emergency_contacts
  drop constraint emergency_contacts_pkey;

-- user_id stays the leading column, so this key still indexes the foreign key.
alter table public.emergency_contacts
  add constraint emergency_contacts_pkey primary key (user_id, priority);

alter table public.emergency_contacts
  add constraint emergency_contacts_priority_range check (priority between 1 and 4);

-- ── set_emergency_contacts — replace the caller's whole list at once ──────
--
-- Reordering means every row's priority changes; done row by row it would
-- collide on (user_id, priority) halfway through. One function call is one
-- transaction. Security invoker: the table's own RLS (own rows only) and
-- check constraints still apply to everything it does.
--
-- p_contacts: a JSON array, highest priority first, of
--   {"name": ..., "relationship": ..., "phone_e164": ...}
-- An empty array removes every contact.

create function public.set_emergency_contacts(p_contacts jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_contacts is null or jsonb_typeof(p_contacts) <> 'array' then
    raise exception 'contacts must be a JSON array' using errcode = '22023';
  end if;
  if jsonb_array_length(p_contacts) > 4 then
    raise exception 'at most 4 emergency contacts' using errcode = '22023';
  end if;

  delete from public.emergency_contacts where user_id = v_uid;

  insert into public.emergency_contacts (user_id, priority, name, relationship, phone_e164)
  select v_uid, e.ord::smallint, e.contact ->> 'name', e.contact ->> 'relationship', e.contact ->> 'phone_e164'
  from jsonb_array_elements(p_contacts) with ordinality as e(contact, ord);
end;
$$;

revoke all on function public.set_emergency_contacts(jsonb) from public, anon;
grant execute on function public.set_emergency_contacts(jsonb) to authenticated;
