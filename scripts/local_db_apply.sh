#!/usr/bin/env bash
# Local-only helper: rebuilds cue_dev from scratch using the auth_stub test
# fixture + every migration in order. This stands in for `supabase db reset`
# in sandboxes where `supabase start` cannot run (see docs/decisions.md).
# Never point this at anything but a throwaway local database.
set -euo pipefail

DB=cue_dev
PSQL="psql -v ON_ERROR_STOP=1 -d $DB"

su postgres -c "psql -v ON_ERROR_STOP=1 -c 'drop database if exists $DB;' -c 'create database $DB;'"

su postgres -c "$PSQL -f supabase/tests/_fixtures/auth_stub.sql"

for f in supabase/migrations/*.sql; do
  echo "== applying $f =="
  su postgres -c "$PSQL -f $f"
done

if [ "${WITH_SEED:-0}" = "1" ]; then
  echo "== applying seed.sql =="
  su postgres -c "$PSQL -f supabase/seed.sql"
fi

echo "== done =="
