# TaskMateAI — Supabase Database & Migration Guide

## Overview
TaskMateAI Phase 1 uses Supabase (PostgreSQL + Auth + Row Level Security) for cloud persistence, with automatic local-storage fallback when Supabase environment variables are not configured.

## Schema Summary
- `public.profiles`: User display name, daily target, and preferences (`first_day_of_week`, `time_format`, `default_task_view`, `theme`). Automatically provisioned on signup via `handle_new_user()`.
- `public.projects`: User-owned projects with status (`active`, `archived`, `completed`), color, and optional deadline.
- `public.goals`: User-owned goals (`daily`, `weekly`, `monthly`, `long_term`) optionally linked to a project. Progress is dynamically computed from linked tasks.
- `public.tasks`: User-owned tasks with priority (`critical`, `high`, `medium`, `low`), status (`todo`, `in_progress`, `completed`), due date/time, estimated duration, category, tags, subtasks, and optional `project_id` / `goal_id` foreign keys.

## Migration Procedure
1. Open your Supabase project dashboard -> **SQL Editor**.
2. Copy the contents of `supabase/migrations/001_phase1_schema.sql` and run it.
   - The script is **idempotent** (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `DROP POLICY IF EXISTS` before `CREATE POLICY`) and **non-destructive** (no `DROP TABLE` or `TRUNCATE`).
3. In **Authentication -> Providers -> Email**, ensure Email/Password sign-in is enabled.
4. Copy `.env.example` to `.env` and fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code or `.env` files prefixed with `VITE_`.

## Verifying Row Level Security (RLS)
1. Confirm RLS is enabled on all 4 tables (`profiles`, `projects`, `goals`, `tasks`) in **Table Editor** or **Authentication -> Policies**.
2. Sign in as User A and create a task/project/goal.
3. Sign in as User B and verify that User A's records are not returned and cannot be updated or deleted via direct REST calls.
