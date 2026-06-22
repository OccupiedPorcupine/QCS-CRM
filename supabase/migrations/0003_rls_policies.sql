-- 0003_rls_policies.sql — Row Level Security policies. This is the real access
-- boundary: the browser uses the anon key, so these policies (not app code)
-- decide what each authenticated user can read and write.
--
-- Model for Phase 0: the CRM is a shared team workspace. Any authenticated
-- member can read and write the shared context tables. Admin-only governance
-- (e.g. deletes, settings) will be tightened in a later migration once the
-- role matrix is finalised (see BUILD-PLAN open questions).

-- Helper: is the current user an admin?
create function is_admin () returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid () and role = 'admin'
  );
$$;

-- profiles: everyone reads; you may update only your own row.
create policy "profiles are readable by authenticated users"
  on profiles for select
  to authenticated
  using (true);

create policy "users update their own profile"
  on profiles for update
  to authenticated
  using (id = auth.uid ())
  with check (id = auth.uid ());

-- Shared context tables: authenticated members get full read/write.
-- Deletes are restricted to admins to protect the shared record.
do $$
declare
  t text;
begin
  foreach t in array array['organizations', 'partnerships', 'contacts', 'events']
  loop
    execute format(
      'create policy "members read %1$s" on %1$s for select to authenticated using (true);',
      t
    );
    execute format(
      'create policy "members insert %1$s" on %1$s for insert to authenticated with check (true);',
      t
    );
    execute format(
      'create policy "members update %1$s" on %1$s for update to authenticated using (true) with check (true);',
      t
    );
    execute format(
      'create policy "admins delete %1$s" on %1$s for delete to authenticated using (is_admin ());',
      t
    );
  end loop;
end;
$$;
