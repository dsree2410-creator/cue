# Security and Row-Level Security

## Principles (Section 6.1 of the master prompt)

- RLS is enabled on **every** table in the `public` schema.
- Where an operation is not allowed for a role, there is **no policy** for it and **no grant**
  for it — both, deliberately, so a bug in one layer doesn't silently expose data through the
  other. `supabase/tests/*.sql` proves both the allowed and the denied paths for every table.
- Admin authority comes **only** from `admin_members.status = 'active'`, checked fresh on every
  request via `private.is_active_admin()` / `private.is_active_super_admin()` /
  `private.current_admin_role()`. Nothing reads a JWT custom claim for authorization. This means
  suspending an admin takes effect on their very next request, even mid-session.
- All authorization helper functions live in the `private` schema (never exposed via
  PostgREST — see `api.schemas` in `supabase/config.toml`), are `SECURITY DEFINER`, and set
  `search_path = ''` with every reference fully schema-qualified, per current Postgres
  security guidance for `SECURITY DEFINER` functions (prevents a search-path hijack from a
  role that can create objects in a schema earlier in a caller's search path).
- `EXECUTE` on every `private` function is revoked from `PUBLIC`/`anon` by default and granted
  only to the specific role(s) that need it. `USAGE` on the `private` schema itself is granted to
  `authenticated` (required for RLS policies that call a schema-qualified `private.*` helper —
  see the comment in `20260101000005_authorization_helpers.sql` for why this is necessary even
  when `EXECUTE` is already granted) but **not** to `anon`, which never evaluates a policy that
  needs it.
- `public.releases_with_status` is declared `security_invoker = true`, so it runs with the
  querying role's own privileges and is covered by exactly the same RLS policy as the
  `releases` table it wraps — not a separate, easier-to-forget policy surface. (It still needs
  its own `GRANT SELECT`, since Postgres treats a view as a distinct relation from its base
  table for privilege-checking purposes — an easy trap that a pgTAP test in
  `009_admin_release_rpcs.sql` caught during development.)
- No client ever receives the service-role key. It exists only as an Edge Function secret.

## Access matrix

The exact matrix from Section 6.2 of the master prompt is implemented in
`supabase/migrations/20260101000006_rls_policies.sql`. Summary:

| Resource | anon | App user | Admin | Super admin |
| --- | --- | --- | --- | --- |
| Own `profiles` row | — | read; update `full_name` only (column-level grant) | — | — |
| Own `user_settings` / `saved_places` / `emergency_contacts` | — | full CRUD, own rows only | — | — |
| `admin_members`, `admin_invites` | — | — | read | read |
| `admin_audit_log` | — | — | denied | read |
| `releases` (full rows) | — | — | read | read |
| Create/publish a release | — | — | via `admin_release_create_draft` / `admin_release_publish` RPCs | same |
| Archive/restore a release | — | — | denied | via `admin_release_set_archived` RPC |
| Public release info | `get_app_update_status`, `get_latest_release_public` | same | same | same |
| `release_downloads`, `app_activity_days` | — | — (write only via RPC) | via metrics RPCs | same |
| Invite / suspend / restore / change role | — | — | denied | via `admin_member_update` RPC (+ Edge Function for session revocation) |

Suspended admins and unaccepted-invite "admins" are `is_active_admin() = false` in every one of
these checks — there is no separate code path for "not yet accepted" vs. "suspended", they both
just fail the same `status = 'active'` test.

## The `profiles.full_name`-only update, concretely

Rather than trying to express "you may update this row, but only this one column" purely in an
RLS `WITH CHECK` expression (which sees the whole row, not which columns changed), this uses
Postgres's own column-level privileges:

```sql
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
```

An `UPDATE ... SET last_active_at = ...` from an app user's own session fails with
`permission denied for table profiles` (`42501`) **before** RLS is even evaluated — it's a
privilege error, not a silently-filtered zero-row update. Tested in
`supabase/tests/001_app_user_data_rls.sql`.

## Append-only audit log

`admin_audit_log` has a `SELECT` policy for super admins only, and **no** `INSERT`/`UPDATE`/
`DELETE` policy for any application role at all. Every write goes through a `SECURITY DEFINER`
RPC (or, for `admin.invited`/`admin.invite_resent`, the `admin-invite` Edge Function using the
service role) — never a direct client-side `INSERT`. The service role's own table privileges are
broad (Section 7.3 explains why: it performs its own authorization in code), so "append-only" is
enforced by *nothing in this codebase ever calling UPDATE/DELETE on this table*, not by a grant
that would also have to be denied to the service role. This is documented here explicitly because
it's the one place "no one can write except through the approved path" rests on code discipline
rather than a database-level impossibility for every possible connection.

## Things this phase could not verify against a real Supabase project

- **Supabase security/performance advisors** (`get_advisors` via the Supabase CLI or MCP) require
  a running local or hosted project; this sandbox never had one. The RLS/grant design above was
  reviewed manually against Supabase's own documented `SECURITY DEFINER` guidance instead. Run
  the advisors before shipping and fix or justify every finding, per Section 13.
- **Rate limiting behavior** (sign-in, OTP send/verify) is configured in `supabase/config.toml`
  but its *enforcement* is a GoTrue behavior this sandbox never exercised live.
