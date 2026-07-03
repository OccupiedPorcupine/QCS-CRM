-- 0005_calendar_imports.sql — team-shared list of subscribed ICS calendars.
-- Replaces the single per-user ics_url on calendar_feeds: the committee
-- follows several external calendars at once, and imported events land on
-- the shared calendar anyway, so the subscription list is shared too.
-- (Table grants for authenticated arrive via 0004's default privileges.)

create table calendar_imports (
  id uuid primary key default gen_random_uuid (),
  url text not null unique,
  -- Display name; filled from the feed's X-WR-CALNAME on first sync.
  label text,
  last_synced_at timestamptz,
  created_by uuid references profiles (id),
  created_at timestamptz not null default now()
);

alter table calendar_imports enable row level security;

create policy "members read calendar_imports" on calendar_imports
  for select to authenticated using (true);

create policy "members insert calendar_imports" on calendar_imports
  for insert to authenticated with check (true);

create policy "members update calendar_imports" on calendar_imports
  for update to authenticated using (true) with check (true);

create policy "members delete calendar_imports" on calendar_imports
  for delete to authenticated using (true);

-- Carry over any URL saved under the old single-feed model, then retire it.
insert into calendar_imports (url, created_by)
select ics_url, user_id
from calendar_feeds
where ics_url is not null
on conflict (url) do nothing;

alter table calendar_feeds drop column ics_url;
