-- The service role is used exclusively inside Edge Functions (Section 6.1)
-- and performs its own authorization in application code before touching
-- any table directly, so it gets broad access here plus BYPASSRLS (already
-- true of Supabase's real service_role; set explicitly on the test-fixture
-- role in supabase/tests/_fixtures/auth_stub.sql for parity).

grant usage on schema private to service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
grant execute on all functions in schema private to service_role;

-- Keep future tables/functions covered automatically.
alter default privileges in schema public grant all privileges on tables to service_role;
alter default privileges in schema public grant all privileges on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
alter default privileges in schema private grant execute on functions to service_role;
