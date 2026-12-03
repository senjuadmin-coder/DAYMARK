# Daymark — Editorial Daily Planner & Studio

Daymark is a quiet, archival-stationery daily planner, task ledger, focus instrument, and monograph folio workspace built with React, TypeScript, Tailwind CSS, and Supabase.

## Features

- **Today Studio**: Daily broadsheet view with focal intention, priority-sorted commitment ledger, inline quick-add, evening reflection marginalia, mini month calendar, focus timer (`25m` / `50m` / `15m`), and agenda anchors.
- **Week Spread**: 7-day architectural ledger displaying commitments, anchors, and daily intentions with per-day quick capture.
- **Studio Folios**: Monograph project cards with discipline filters, editable briefs, progress tracking, and linked task ledgers.
- **Archival Ledger**: Searchable log of completed commitments and daily reflections with Markdown digest export (`.md`).
- **Quick Capture (`⌘K` / `Ctrl+K`)**: Keyboard-accessible modal for creating tasks or agenda anchors for any date.
- **Supabase Auth & Persistence**: Email/password authentication and full CRUD persistence backed by PostgreSQL and Row Level Security (`auth.uid() = user_id`).

---

## Prerequisites

- Node.js 22+
- A [Supabase](https://supabase.com/) project

---

## Installation

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables by copying `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Set your Supabase project credentials in `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

> **Security note:** Never place your Supabase `service_role` key in any `VITE_*` variable or frontend file.

---

## Supabase Database Setup

1. Open your Supabase project dashboard and navigate to **SQL Editor**.
2. Run the migration script located at:
   `supabase/migrations/001_daymark_schema.sql`
3. This creates the following tables with indexes, `updated_at` triggers, and strict Row Level Security (RLS) policies:
   - `public.folios`
   - `public.tasks`
   - `public.agenda_anchors`
   - `public.daily_entries`
4. Ensure **Email** provider is enabled under **Authentication → Providers** in your Supabase dashboard.

---

## Running the Application

Start the development server on port `3000`:

```bash
npm run dev
```

Type-check and build for production:

```bash
npm run lint
npm run build
```
