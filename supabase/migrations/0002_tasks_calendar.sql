-- 0002_tasks_calendar.sql — planning calendar, team members, per-member
-- tasks, and Google Calendar feed settings.
-- Runs before 0003_rls_policies.sql, so the policies for these tables live
-- here and deliberately avoid helpers defined in later migrations.

-- Where a calendar event came from: entered here, or imported from Google.
create type calendar_source as enum ('local', 'google');

create type task_status as enum ('open', 'done');

-- A person on the QCS team. Separate from profiles: members can be recorded
-- before (or without) them ever having a login. profile_id links the two
-- when the person does have an account.
create table members (
  id uuid primary key default gen_random_uuid (),
  profile_id uuid references profiles (id) on delete set null,
  full_name text not null,
  role_title text,
  emails text[] not null default '{}',
  notes text,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- An actionable item owned by a member — the per-person todo list.
-- Opt-in and low-stakes (see CONTEXT.md): assignee + title is the minimum.
create table tasks (
  id uuid primary key default gen_random_uuid (),
  member_id uuid not null references members (id) on delete cascade,
  title text not null,
  status task_status not null default 'open',
  due_date date,
  notes text,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A dated entry on the shared planning calendar. A visibility tool, not a
-- scheduler: no invites, RSVPs, or time zones (single campus).
create table calendar_events (
  id uuid primary key default gen_random_uuid (),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  notes text,
  source calendar_source not null default 'local',
  -- ICS UID of an imported event; the dedupe key for re-syncs. Unique but
  -- nullable — local events never carry one, and NULLs don't collide.
  external_uid text unique,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Per-user Google Calendar import feed (the "secret address" ICS URL) plus
-- the token that authenticates our own outgoing feed. Kept out of profiles
-- because profiles are team-readable and these values are private.
create table calendar_feeds (
  user_id uuid primary key references profiles (id) on delete cascade,
  ics_url text,
  feed_token uuid not null default gen_random_uuid (),
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on tasks (member_id);
create index on tasks (due_date);
create index on calendar_events (starts_at);

alter table members enable row level security;
alter table tasks enable row level security;
alter table calendar_events enable row level security;
alter table calendar_feeds enable row level security;

-- Members, tasks, and calendar entries are operational data, not shared
-- history: any authenticated member gets full CRUD, including delete
-- (todos and calendar entries are routinely removed, unlike the context
-- tables in 0003 where deletes are admin-only).
do $$
declare
  t text;
begin
  foreach t in array array['members', 'tasks', 'calendar_events']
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
      'create policy "members delete %1$s" on %1$s for delete to authenticated using (true);',
      t
    );
  end loop;
end;
$$;

-- calendar_feeds is strictly per-user: nobody reads another member's secret
-- Google URL or feed token. (The ICS export route validates feed_token with
-- the service-role key, which bypasses RLS server-side.)
create policy "own feed read" on calendar_feeds
  for select to authenticated using (user_id = auth.uid ());

create policy "own feed insert" on calendar_feeds
  for insert to authenticated with check (user_id = auth.uid ());

create policy "own feed update" on calendar_feeds
  for update to authenticated
  using (user_id = auth.uid ())
  with check (user_id = auth.uid ());

create policy "own feed delete" on calendar_feeds
  for delete to authenticated using (user_id = auth.uid ());
