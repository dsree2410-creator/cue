-- Phase 4 (A2) backend gap: draft release recovery. This migration only
-- adds the new audit action value — Postgres will not let a newly added
-- enum value be used in the same transaction that added it, so the RPC
-- that references 'release.discarded' lives in the next migration file
-- instead (20260101000013_release_draft_recovery.sql).
alter type public.admin_audit_action add value 'release.discarded';
