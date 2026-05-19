-- ================================================================
-- THE THRONE ZONE — Supabase Database Schema
-- Run this in the Supabase SQL editor to set up your database.
-- ================================================================

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- ================================================================
-- TABLES
-- ================================================================

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_emoji text not null default '💩',
  xp integer not null default 0,
  level integer not null default 1,
  streak_count integer not null default 0,
  streak_last_date date,
  streak_freezes_remaining integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.poop_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  logged_at timestamptz not null default now(),
  is_manual boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  badge_type text not null,
  earned_at timestamptz not null default now(),
  year integer not null default extract(year from now()),
  unique(user_id, badge_type, year)
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text unique not null,
  created_by uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique(group_id, user_id)
);

create table if not exists public.daily_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge_text text not null,
  xp_reward integer not null default 30,
  date date not null unique
);

create table if not exists public.challenge_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  challenge_id uuid not null references public.daily_challenges(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique(user_id, challenge_id)
);

-- ================================================================
-- INDEXES
-- ================================================================

create index if not exists poop_logs_user_id_idx on public.poop_logs(user_id);
create index if not exists poop_logs_logged_at_idx on public.poop_logs(logged_at);
create index if not exists badges_user_id_idx on public.badges(user_id);
create index if not exists group_members_group_id_idx on public.group_members(group_id);
create index if not exists group_members_user_id_idx on public.group_members(user_id);

-- ================================================================
-- ROW LEVEL SECURITY
-- ================================================================

alter table public.users enable row level security;
alter table public.poop_logs enable row level security;
alter table public.badges enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.challenge_completions enable row level security;

-- Users: anyone can read (for leaderboards), only owner can update
create policy "Users are publicly readable" on public.users for select using (true);
create policy "Users can insert own profile" on public.users for insert with check (auth.uid() = id);
create policy "Users can update own profile" on public.users for update using (auth.uid() = id);

-- Poop logs: public read for group features, own write
create policy "Poop logs are publicly readable" on public.poop_logs for select using (true);
create policy "Users can insert own poop logs" on public.poop_logs for insert with check (auth.uid() = user_id);
create policy "Users can delete own poop logs" on public.poop_logs for delete using (auth.uid() = user_id);

-- Badges: public read, own write
create policy "Badges are publicly readable" on public.badges for select using (true);
create policy "Users can insert own badges" on public.badges for insert with check (auth.uid() = user_id);
create policy "Users can upsert own badges" on public.badges for update using (auth.uid() = user_id);

-- Groups: anyone can read
create policy "Groups are publicly readable" on public.groups for select using (true);
create policy "Authenticated users can create groups" on public.groups for insert with check (auth.uid() = created_by);

-- Group members: anyone can read, members can join
create policy "Group members are publicly readable" on public.group_members for select using (true);
create policy "Authenticated users can join groups" on public.group_members for insert with check (auth.uid() = user_id);

-- Daily challenges: anyone can read
create policy "Daily challenges are publicly readable" on public.daily_challenges for select using (true);

-- Challenge completions: own read/write
create policy "Users can read own completions" on public.challenge_completions for select using (auth.uid() = user_id);
create policy "Users can insert own completions" on public.challenge_completions for insert with check (auth.uid() = user_id);

-- ================================================================
-- SEED DAILY CHALLENGES (next 30 days)
-- Run this to pre-populate challenges. You can add a cron job later.
-- ================================================================

do $$
declare
  challenges text[] := array[
    'Poop before 9am 🌅',
    'Log 2 poops today 💪',
    'Poop after 8pm 🌙',
    'Log a poop on your lunch break 🍽️',
    'Be the first in your group to poop today 🥇',
    'Poop between 10am and noon ☀️',
    'Log 3 poops today 🏆',
    'Poop before 8am 🌄',
    'Log a poop after dinner 🍜',
    'Make a royal deposit at a new location 🗺️'
  ];
  i integer;
  d date;
begin
  for i in 0..364 loop
    d := current_date + i;
    insert into public.daily_challenges (challenge_text, xp_reward, date)
    values (challenges[((i % array_length(challenges, 1)) + 1)], 30, d)
    on conflict (date) do nothing;
  end loop;
end $$;
