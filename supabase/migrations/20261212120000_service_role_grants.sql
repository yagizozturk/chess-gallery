-- =============================================================================
-- service_role table privileges
--
-- New Supabase cloud projects no longer grant table privileges in public to the
-- API roles by default (default ACL gives service_role only Dxtm). anon and
-- authenticated already get explicit grants in the earlier migrations; the
-- service role, used only by the scripts (import-lichess, slice-painting), had
-- none, so every write from them failed with "permission denied". The local
-- stack still has the old defaults, so this is a no-op there.
-- =============================================================================

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Tables and sequences created by later migrations.
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges for role postgres in schema public
  grant usage, select on sequences to service_role;
