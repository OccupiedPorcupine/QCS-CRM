-- 0001_init.sql — core context schema for the QCS Team CRM.
-- Tables: organizations, partnerships, contacts, events.
-- RLS is enabled here but the policies live in 0003_rls_policies.sql.

-- Roles for team members. 'admin' (exec) governs team-level settings.
create type member_role as enum ('admin', 'member');

-- Partnership relationship health.
create type partnership_temperature as enum (
  'hot',
  'warm',
  'in_talks',
  'cold',
  'dormant'
);

-- Event lifecycle stage.
create type event_stage as enum (
  'idea',
  'planning',
  'confirmed',
  'done',
  'cancelled'
);

-- Per-user profile, keyed to Supabase auth.users.
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role member_role not null default 'member',
  created_at timestamptz not null default now()
);

-- An external club / company / body QCS deals with.
create table organizations (
  id uuid primary key default gen_random_uuid (),
  name text not null,
  kind text,
  website text,
  -- Multi-valued fields kept as arrays so merge can union them losslessly.
  emails text[] not null default '{}',
  phones text[] not null default '{}',
  notes text,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The relationship between QCS and an organization.
create table partnerships (
  id uuid primary key default gen_random_uuid (),
  organization_id uuid not null references organizations (id) on delete cascade,
  title text not null,
  temperature partnership_temperature not null default 'cold',
  owner_id uuid references profiles (id),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A person, optionally attached to an organization.
create table contacts (
  id uuid primary key default gen_random_uuid (),
  organization_id uuid references organizations (id) on delete set null,
  full_name text not null,
  title text,
  emails text[] not null default '{}',
  phones text[] not null default '{}',
  notes text,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A collaboration / activity, optionally tied to a partnership.
create table events (
  id uuid primary key default gen_random_uuid (),
  partnership_id uuid references partnerships (id) on delete set null,
  title text not null,
  stage event_stage not null default 'idea',
  event_date date,
  notes text,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on partnerships (organization_id);
create index on contacts (organization_id);
create index on events (partnership_id);

-- New auth users get a profile row automatically.
create function handle_new_user () returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function handle_new_user ();

-- Turn on RLS now; policies follow in 0003.
alter table profiles enable row level security;
alter table organizations enable row level security;
alter table partnerships enable row level security;
alter table contacts enable row level security;
alter table events enable row level security;
