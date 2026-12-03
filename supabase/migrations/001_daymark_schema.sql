-- Daymark Supabase Schema & Row Level Security Migration
-- Safe, idempotent PostgreSQL script for Supabase SQL Editor / CLI migrations.
-- Do not run destructive drops; creates tables, indexes, triggers, and RLS policies if missing.

create extension if not exists pgcrypto;

-- 1. Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Folios (Monograph Projects)
create table if not exists public.folios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  index_label text not null,
  title text not null check (char_length(trim(title)) > 0),
  subtitle text not null default '',
  category text not null default 'Editorial'
    check (category in ('Editorial', 'Studio', 'Research', 'Correspondence', 'Personal')),
  brief text not null default '',
  status text not null default 'Active'
    check (status in ('Active', 'In Review', 'Archived')),
  updated_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_folios_user_id
  on public.folios (user_id);

drop trigger if exists trg_folios_updated_at on public.folios;
create trigger trg_folios_updated_at
  before update on public.folios
  for each row
  execute function public.set_updated_at();

-- 3. Tasks (Daily Ledger Commitments)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  completed boolean not null default false,
  completed_at timestamptz,
  date date not null,
  priority text not null default 'standard'
    check (priority in ('primary', 'standard')),
  category text not null default 'Editorial'
    check (category in ('Editorial', 'Studio', 'Research', 'Correspondence', 'Personal')),
  folio_id uuid references public.folios(id) on delete set null,
  estimated_minutes integer not null default 30
    check (estimated_minutes >= 0 and estimated_minutes <= 1440),
  scheduled_time text,
  notes text not null default '',
  subtasks jsonb not null default '[]'::jsonb,
  focus_sessions integer not null default 0
    check (focus_sessions >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tasks_user_date
  on public.tasks (user_id, date);

create index if not exists idx_tasks_folio_id
  on public.tasks (folio_id);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row
  execute function public.set_updated_at();

-- 4. Agenda Anchors (Time-bound Appointments & Milestones)
create table if not exists public.agenda_anchors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  time text not null,
  end_time text,
  title text not null check (char_length(trim(title)) > 0),
  location text,
  completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_agenda_anchors_user_date
  on public.agenda_anchors (user_id, date);

-- 5. Daily Entries (Focal Intention & Evening Marginalia)
create table if not exists public.daily_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  intention text not null default '',
  reflection text not null default '',
  prompt_index integer not null default 0 check (prompt_index >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, date)
);

create index if not exists idx_daily_entries_user_date
  on public.daily_entries (user_id, date);

drop trigger if exists trg_daily_entries_updated_at on public.daily_entries;
create trigger trg_daily_entries_updated_at
  before update on public.daily_entries
  for each row
  execute function public.set_updated_at();

-- 6. Enable Row Level Security
alter table public.folios enable row level security;
alter table public.tasks enable row level security;
alter table public.agenda_anchors enable row level security;
alter table public.daily_entries enable row level security;

-- 7. Folios RLS Policies
drop policy if exists "folios_select_own" on public.folios;
create policy "folios_select_own"
  on public.folios for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "folios_insert_own" on public.folios;
create policy "folios_insert_own"
  on public.folios for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "folios_update_own" on public.folios;
create policy "folios_update_own"
  on public.folios for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "folios_delete_own" on public.folios;
create policy "folios_delete_own"
  on public.folios for delete
  to authenticated
  using (auth.uid() = user_id);

-- 8. Tasks RLS Policies (also verifies folio_id ownership if provided)
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (
      folio_id is null
      or exists (
        select 1 from public.folios f
        where f.id = folio_id and f.user_id = auth.uid()
      )
    )
  );

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      folio_id is null
      or exists (
        select 1 from public.folios f
        where f.id = folio_id and f.user_id = auth.uid()
      )
    )
  );

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  to authenticated
  using (auth.uid() = user_id);

-- 9. Agenda Anchors RLS Policies
drop policy if exists "anchors_select_own" on public.agenda_anchors;
create policy "anchors_select_own"
  on public.agenda_anchors for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "anchors_insert_own" on public.agenda_anchors;
create policy "anchors_insert_own"
  on public.agenda_anchors for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "anchors_update_own" on public.agenda_anchors;
create policy "anchors_update_own"
  on public.agenda_anchors for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "anchors_delete_own" on public.agenda_anchors;
create policy "anchors_delete_own"
  on public.agenda_anchors for delete
  to authenticated
  using (auth.uid() = user_id);

-- 10. Daily Entries RLS Policies
drop policy if exists "daily_entries_select_own" on public.daily_entries;
create policy "daily_entries_select_own"
  on public.daily_entries for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "daily_entries_insert_own" on public.daily_entries;
create policy "daily_entries_insert_own"
  on public.daily_entries for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "daily_entries_update_own" on public.daily_entries;
create policy "daily_entries_update_own"
  on public.daily_entries for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "daily_entries_delete_own" on public.daily_entries;
create policy "daily_entries_delete_own"
  on public.daily_entries for delete
  to authenticated
  using (auth.uid() = user_id);
