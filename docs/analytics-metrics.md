# Analytics and metric definitions

Confirmed defaults per Section 9 of the master prompt. All calendar-day boundaries use the
configured metrics timezone (`private.app_config['metrics_timezone']`, currently
`Asia/Kolkata` — D12), read via `private.metrics_timezone()`, never hardcoded inline in a query.

## What is collected, and nothing more

- **`app_activity_days`** — at most one row per user per calendar day, upserted by
  `record_app_activity(version_code, version_name)` (called by the app on cold start and on
  returning to the foreground). No IP address, device identifier, or precise timestamp history
  beyond `first_seen_at`/`last_seen_at` for that one day.
- **`release_downloads`** — one row per successful download redirect issued by the
  `release-download` Edge Function. No IP address, user agent, or device identifier.

## Definitions

- **Active user**: an app user (a row in `profiles` — admins never count) with at least one
  `app_activity_days` row in the relevant window.
- **Daily active**: distinct active users where `activity_date = today`, compared against
  `activity_date = yesterday`. "Today" is necessarily partial while the day is still in progress.
- **Weekly active**: distinct active users over the last 7 calendar days *including* today
  (`today - 6` .. `today`), compared against the 7 days before that (`today - 13` .. `today - 7`).
- **Monthly active**: distinct active users over the last 30 calendar days including today
  (`today - 29` .. `today`), compared against the 30 days before that
  (`today - 59` .. `today - 30`). This is also the window `admin_version_distribution` uses.
- **Version distribution**: monthly active users grouped by the **most recent** version each of
  them reported activity on within that 30-day window (`distinct on (user_id) ... order by
  activity_date desc`) — a user who upgraded mid-window is counted under their newest version
  only, not double-counted.
- **Download**: one successful issue of a 302 redirect by `release-download`. This counts
  download *starts*, not completed downloads or successful installs, and is **not**
  deduplicated (the same person re-downloading counts again each time) — stated plainly because
  the dashboard's raw download counters should never be read as "distinct users who installed."
- **Total downloads**: every `release_downloads` row, ever. **Downloads today**: today in the
  metrics timezone. **Downloads this month**: from the first of the current calendar month
  (metrics timezone) through now — genuinely month-to-date, not a trailing 30 days.
- **Percent change**: `(current − previous) / previous`, returned as `null` (not infinity or an
  error) when `previous = 0`. Tested explicitly in `supabase/tests/008_metrics_and_audit.sql`
  with a scenario where the previous window is provably empty.

## Where these live

All of the above is implemented once, in `public.admin_dashboard_metrics()` and
`public.admin_version_distribution()` (see
`supabase/migrations/20260101000008_rpcs.sql`), both `SECURITY DEFINER`, both gated by
`private.require_active_admin()`. There is no separate "metrics service" — the numbers the
portal's dashboard renders are computed fresh, from the same tables everything else reads,
on every call.

## Verified locally, not yet at scale

`supabase/tests/008_metrics_and_audit.sql` seeds a small, hand-controlled set of activity and
download rows and asserts the exact expected daily/weekly/monthly counts, the exact
percent-change value, and the exact null-when-zero case. It does **not** exercise these queries
against a realistically large table (the seed data in `supabase/seed.sql` is a few hundred rows
at most) — query performance at real scale (e.g., whether `admin_version_distribution`'s
`DISTINCT ON` needs a covering index as the user base grows) should be revisited once real usage
numbers exist, ideally informed by the Supabase performance advisor once a real project exists to
run it against (see `docs/security-and-rls.md`, "Things this phase could not verify").
