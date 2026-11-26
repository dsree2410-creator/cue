-- Admin authorization model: who can sign in to the portal, what they can
-- do, and an append-only audit trail. Admin authority comes ONLY from an
-- `admin_members` row with status = 'active', looked up fresh on every
-- request (never from JWT claims), so suspension takes effect immediately
-- even for an already-issued session.

create type public.admin_role as enum ('admin', 'super_admin');
create type public.admin_status as enum ('active', 'suspended');

create type public.admin_audit_action as enum (
  'release.created',
  'release.published',
  'release.archived',
  'release.restored',
  'admin.invited',
  'admin.invite_resent',
  'admin.suspended',
  'admin.restored',
  'admin.role_changed',
  'users.exported'
);

-- ── admin_members ────────────────────────────────────────────────────────

create table public.admin_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  role public.admin_role not null,
  status public.admin_status not null default 'active',
  last_active_at timestamptz,
  invited_by uuid references public.admin_members (user_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint admin_members_full_name_length check (char_length(full_name) between 1 and 120)
);

create index admin_members_role_idx on public.admin_members (role);
create index admin_members_status_idx on public.admin_members (status);

create trigger trg_admin_members_updated_at
before update on public.admin_members
for each row execute function private.set_updated_at();

-- ── admin_invites ────────────────────────────────────────────────────────
-- D5: a custom invite table (not Supabase's built-in invite email) so
-- invites can have their own 7-day expiry independent of the 30-minute
-- password-recovery OTP/link expiry, which is a single project-wide
-- setting. The raw token is never stored — only its SHA-256 hash.

create table public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null,
  role public.admin_role not null,
  token_hash text not null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  invited_by uuid not null references public.admin_members (user_id),
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),

  constraint admin_invites_email_format check (email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint admin_invites_email_lowercase check (email = lower(email)),
  constraint admin_invites_full_name_length check (char_length(full_name) between 1 and 120)
);

-- Only one OPEN (not accepted, not revoked) invite per email at a time.
-- An expired-but-still-open invite is re-sent via rotation (admin-invite's
-- "resend" action updates this same row), not replaced by a new row.
create unique index admin_invites_open_email_idx on public.admin_invites (email)
  where accepted_at is null and revoked_at is null;

create index admin_invites_token_hash_idx on public.admin_invites (token_hash);
create index admin_invites_expires_at_idx on public.admin_invites (expires_at);
create index admin_invites_email_idx on public.admin_invites (email);

create function private.normalize_admin_invite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.email = lower(btrim(new.email));
  new.full_name = btrim(new.full_name);
  return new;
end;
$$;

create trigger trg_admin_invites_normalize
before insert or update on public.admin_invites
for each row execute function private.normalize_admin_invite();

-- ── admin_audit_log ──────────────────────────────────────────────────────
-- Append-only by construction: no UPDATE/DELETE policy is ever granted to
-- any application role (see the RLS migration), and no application code
-- path issues those statements against this table.

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users (id),
  action public.admin_audit_action not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),

  constraint admin_audit_log_target_type_length check (char_length(target_type) between 1 and 60)
);

create index admin_audit_log_actor_idx on public.admin_audit_log (actor_user_id);
create index admin_audit_log_action_idx on public.admin_audit_log (action);
create index admin_audit_log_created_at_idx on public.admin_audit_log (created_at);
create index admin_audit_log_target_idx on public.admin_audit_log (target_type, target_id);
