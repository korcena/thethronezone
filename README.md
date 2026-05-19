# 💩 The Throne Zone

> "Every deposit counts."

A gamified poop tracking app with social features, streaks, achievements, and group leaderboards.

## Tech Stack

- **React** + **Vite**
- **Tailwind CSS**
- **Supabase** (Auth, Postgres, Realtime)
- **Recharts** (bar charts)
- **react-hot-toast** (notifications)
- **react-confetti** (badge unlock celebrations)
- **date-fns** (date utilities)

## Features

- 💩 One-tap poop logging with fun confirmation messages
- 🔥 Daily streaks with freeze protection (❄️)
- 🏆 Achievement badges at 5, 10, 25, 50, 75, 100-day streaks
- 👥 Friend groups with invite codes, leaderboards, and heat maps
- 📊 7-day bar chart + today's log timeline
- ⚡ XP system with 6 royal levels
- 🎯 Daily challenges with XP rewards
- 🌍 Global streak leaderboard

## Setup

### 1. Clone & Install

```bash
npm install
```

### 2. Create a Supabase project

Go to [supabase.com](https://supabase.com), create a new project, then run the SQL in `supabase/schema.sql` in the SQL editor.

### 3. Configure environment

```bash
cp .env.example .env
```

Fill in your Supabase URL and anon key from your project's Settings → API.

### 4. Run dev server

```bash
npm run dev
```

## Database Schema

See `supabase/schema.sql` for the full schema including:

- `users` — profile, XP, level, streak data
- `poop_logs` — each deposit with timestamp
- `badges` — earned achievements per year (resets Jan 1)
- `groups` / `group_members` — social groups with invite codes
- `daily_challenges` / `challenge_completions` — daily XP challenges

All tables have Row Level Security enabled.
