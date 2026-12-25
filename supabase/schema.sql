-- Phase 2 schema. Run this once in your Supabase project's SQL editor
-- (Dashboard -> SQL Editor -> New query -> paste -> Run).
--
-- Design: one row per signed-in user per table, guarded by Row Level
-- Security so a user can only read/write their own rows. Auth is handled
-- by Supabase Auth (email magic link) — see lib/supabaseClient.js.

create table if not exists public.user_progress (
  user_id uuid references auth.users(id) on delete cascade primary key,
  unlocked_lesson_ids text[] not null default '{"lesson-1"}',
  completed_lesson_ids text[] not null default '{}',
  scores jsonb not null default '{}',
  weak_line_ids text[] not null default '{}',
  streak_count int not null default 0,
  streak_last_active date,
  dark_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  ref_type text not null, -- 'qaida_line' | 'ayah'
  ref_id text not null,   -- e.g. 'l1-3' or '1:1'
  label text,
  created_at timestamptz not null default now(),
  unique (user_id, ref_type, ref_id)
);

alter table public.user_progress enable row level security;
alter table public.bookmarks enable row level security;

create policy "user reads own progress" on public.user_progress
  for select using (auth.uid() = user_id);
create policy "user writes own progress" on public.user_progress
  for insert with check (auth.uid() = user_id);
create policy "user updates own progress" on public.user_progress
  for update using (auth.uid() = user_id);

create policy "user reads own bookmarks" on public.bookmarks
  for select using (auth.uid() = user_id);
create policy "user writes own bookmarks" on public.bookmarks
  for insert with check (auth.uid() = user_id);
create policy "user deletes own bookmarks" on public.bookmarks
  for delete using (auth.uid() = user_id);
