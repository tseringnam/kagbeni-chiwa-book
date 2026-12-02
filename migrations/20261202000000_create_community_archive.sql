create table public.community_access (
  user_id text primary key references auth."user"(id) on delete cascade,
  role text not null check (role in ('member', 'admin'))
);
alter table public.community_access enable row level security;
revoke all on public.community_access from public, anon, authenticated;
grant select on public.community_access to authenticated;
create policy read_own_access on public.community_access
  for select to authenticated using (user_id = (select auth.uid()));

create table public.event_years (
  id uuid primary key default gen_random_uuid(),
  year integer not null unique,
  title text not null,
  "startDate" date not null,
  "endDate" date not null check ("endDate" >= "startDate"),
  location text,
  notes text
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  "fullName" text not null,
  email text,
  phone text,
  "dateOfBirth" date,
  household text,
  notes text,
  active boolean not null default true
);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  "eventYear" integer not null,
  kind text not null check (kind in ('expense', 'income')),
  date date not null,
  description text not null,
  category text,
  amount numeric(14,2) not null check (amount >= 0),
  "paidBy" text,
  notes text
);

create table public.chiwa_assignments (
  id uuid primary key default gen_random_uuid(),
  "eventYear" integer not null,
  "memberId" uuid not null references public.members(id),
  role text not null,
  notes text
);

create table public.event_activities (
  id uuid primary key default gen_random_uuid(),
  "eventYear" integer not null,
  title text not null,
  "dayNumber" integer check ("dayNumber" between 1 and 4),
  date date,
  "startTime" text,
  location text,
  details text,
  done boolean not null default false
);

create table public.event_photos (
  id uuid primary key default gen_random_uuid(),
  "eventYear" integer not null,
  "dayNumber" integer not null check ("dayNumber" between 1 and 4),
  caption text,
  "takenAt" timestamptz,
  image_data text not null check (
    length(image_data) <= 700000
    and image_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'
  )
);

do $$
declare
  archive_table text;
begin
  foreach archive_table in array array[
    'event_years', 'members', 'ledger_entries', 'chiwa_assignments', 'event_activities', 'event_photos'
  ] loop
    execute format('alter table public.%I enable row level security', archive_table);
    execute format('revoke all on public.%I from public, anon, authenticated', archive_table);
    execute format('grant select, insert, update, delete on public.%I to authenticated', archive_table);
    execute format($policy$
      create policy approved_members_read on public.%I for select to authenticated
      using (exists (select 1 from public.community_access where user_id = (select auth.uid())))
    $policy$, archive_table);
    execute format($policy$
      create policy admins_write on public.%I for all to authenticated
      using (exists (select 1 from public.community_access where user_id = (select auth.uid()) and role = 'admin'))
      with check (exists (select 1 from public.community_access where user_id = (select auth.uid()) and role = 'admin'))
    $policy$, archive_table);
  end loop;
end $$;
