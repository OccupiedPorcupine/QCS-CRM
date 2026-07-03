-- 0004_grants.sql — explicit table-level grants for the API roles.
-- Newer Supabase stacks no longer grant table privileges to anon /
-- authenticated by default, so every query 403s with "permission denied"
-- even when an RLS policy allows it. Table grants open the door; the RLS
-- policies (0002, 0003) remain the real per-row access boundary.
-- anon gets nothing: no part of the app reads data before login.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete
  on all tables in schema public
  to authenticated, service_role;

-- Future tables created by migrations inherit the same grants.
alter default privileges in schema public
  grant select, insert, update, delete on tables
  to authenticated, service_role;
