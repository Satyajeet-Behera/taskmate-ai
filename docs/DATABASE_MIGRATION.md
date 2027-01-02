# TaskMateAI — Supabase Database & Migration Guide

## Overview
TaskMateAI uses Supabase (PostgreSQL + Auth + Row Level Security) for cloud persistence, with automatic local-storage fallback when Supabase environment variables are not configured.

## Schema Summary
### Phase 1 (`001_phase1_schema.sql`)
- `public.profiles`: User display name, daily target, and preferences (`first_day_of_week`, `time_format`, `default_task_view`, `theme`).
- `public.projects`: User-owned projects with status, color, and optional deadline.
- `public.goals`: User-owned goals (`daily`, `weekly`, `monthly`, `long_term`) optionally linked to a project.
- `public.tasks`: User-owned tasks with priority, status, due date/time, estimated duration, category, tags, subtasks, and optional `project_id` / `goal_id` foreign keys.

### Phase 2 (`002_phase2_copilot.sql`)
- `public.copilot_conversations` & `public.copilot_messages`: Persistent multi-turn Copilot conversations and structured UI payloads.
- `public.copilot_preferences`: Timezone, preferred study/break durations, availability windows, working times, scheduling style, and study notes.
- `public.copilot_action_proposals`: Idempotent, expiring action proposals (`pending`, `approved`, `rejected`, `expired`, `executed`) preventing duplicate writes.
- `public.schedule_blocks`: Planned study sessions separate from task deadlines, protected by a concurrency-safe overlap prevention trigger (`prevent_overlapping_schedule_blocks`).
- `public.task_sessions`: Accurate stopwatch session records (`started_at`, `ended_at`, `duration_minutes`).
- `public.copilot_reports`: Persisted daily and weekly productivity reports.

## Migration Procedure
1. Open your Supabase project dashboard -> **SQL Editor**.
2. Run `supabase/migrations/001_phase1_schema.sql`.
3. Run `supabase/migrations/002_phase2_copilot.sql`.
   - Both scripts are **idempotent** and **non-destructive**.
4. Configure frontend `.env` (copy `.env.example` -> `.env`):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

## Gemini Edge Function Secret Configuration (Production & Local)
- **Never** expose `GEMINI_API_KEY` in frontend `.env` or `VITE_*` variables.
- **Local Edge Function development**: copy `supabase/functions/.env.example` to `supabase/functions/.env` and set:
  ```env
  GEMINI_API_KEY=your-actual-key
  GEMINI_MODEL=gemini-2.5-flash
  ```
- **Production deployment**:
  ```bash
  supabase secrets set GEMINI_API_KEY=your-actual-key GEMINI_MODEL=gemini-2.5-flash
  supabase functions deploy taskmate-copilot
  ```
