#!/usr/bin/env bash
# Local-only helper: rebuilds cue_dev, installs pgTAP + the test helpers,
# then runs every pgTAP file in supabase/tests/ with pg_prove.
# See docs/decisions.md ("Local development environment limitation") for
# why this exists instead of `supabase test db`.
set -euo pipefail

DB=cue_dev
PSQL="psql -v ON_ERROR_STOP=1 -d $DB"

su postgres -c "psql -v ON_ERROR_STOP=1 -c 'drop database if exists $DB;' -c 'create database $DB;'"
su postgres -c "$PSQL -f supabase/tests/_fixtures/auth_stub.sql"

for f in supabase/migrations/*.sql; do
  su postgres -c "$PSQL -f $f" > /dev/null
done

su postgres -c "$PSQL -c 'create extension if not exists pgtap;'"
su postgres -c "$PSQL -f supabase/tests/_fixtures/test_helpers.sql"

su postgres -c "pg_prove -d $DB --ext .sql supabase/tests/*.sql"
