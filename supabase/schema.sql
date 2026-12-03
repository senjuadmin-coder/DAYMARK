-- Daymark Editorial Studio Schema for Supabase (PostgreSQL)
-- Run this script in the Supabase SQL Editor to provision tables, indexes, and RLS policies.

-- 1. Folios (Monograph Projects)
create table if not exists public.folios (
  id text primary key default gen_random_uuid()::text,
  index_label text not null,
  title text not null,
  subtitle text not null default '',
  category text not null check (category in ('Editorial', 'Studio', 'Research', 'Personal', 'Correspondence')),
  brief text not null default '',
  status text not null default 'Active' check (status in ('Active', 'In Review', 'Archived')),
  updated_at text not null,
  created_at timestamptz not null default now()
);

-- 2. Tasks (Daily Ledger Commitments)
create table if not exists public.tasks (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  completed boolean not null default false,
  completed_at text,
  date text not null,
  priority text not null default 'standard' check (priority in ('primary', 'standard')),
  category text not null default 'Editorial' check (category in ('Editorial', 'Studio', 'Research', 'Personal', 'Correspondence')),
  folio_id text references public.folios(id) on delete set null,
  estimated_minutes integer not null default 30,
  scheduled_time text,
  notes text not null default '',
  subtasks jsonb not null default '[]'::jsonb,
  focus_sessions integer not null default 0,
  created_at text not null
);

-- 3. Agenda Anchors (Scheduled Milestones & Appointments)
create table if not exists public.anchors (
  id text primary key default gen_random_uuid()::text,
  date text not null,
  time text not null,
  end_time text,
  title text not null,
  location text,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Daily Entries (Focal Intention & Evening Marginalia)
create table if not exists public.daily_entries (
  date text primary key,
  intention text not null default '',
  reflection text not null default '',
  prompt_index integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Indexes for fast date and folio lookups
create index if not exists idx_tasks_date on public.tasks(date);
create index if not exists idx_tasks_folio_id on public.tasks(folio_id);
create index if not exists idx_anchors_date on public.anchors(date);

-- Enable Row Level Security (RLS)
alter table public.folios enable row level security;
alter table public.tasks enable row level security;
alter table public.anchors enable row level security;
alter table public.daily_entries enable row level security;

-- Studio Workspace Policies (compatible with Supabase Publishable Key & Anon Key)
-- Note: If you add Supabase Auth later, replace `using (true)` with `using (auth.uid() = user_id)`.
drop policy if exists "Allow studio access on folios" on public.folios;
create policy "Allow studio access on folios"
  on public.folios
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow studio access on tasks" on public.tasks;
create policy "Allow studio access on tasks"
  on public.tasks
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow studio access on anchors" on public.anchors;
create policy "Allow studio access on anchors"
  on public.anchors
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Allow studio access on daily_entries" on public.daily_entries;
create policy "Allow studio access on daily_entries"
  on public.daily_entries
  for all
  to anon, authenticated
  using (true)
  with check (true);
