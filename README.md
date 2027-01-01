# 🤖 TaskMate AI

TaskMate AI is a student-first intelligent productivity platform designed to help students organize tasks, manage projects and goals, and improve efficiency.

## 🚀 Live Demo

https://satyajeet-taskmate-ai.netlify.app

## ✨ Phase 1 Features

- **Overview Dashboard**: Personalized greeting, live daily statistics (total, completed, pending, overdue, completion %), today's priorities, today's task list, active goals with real progress, quick actions, and active task stopwatch.
- **Advanced Task Management**: Full CRUD, duplicate, reopen, priorities (`Critical`, `High`, `Medium`, `Low`), statuses (`To Do`, `In Progress`, `Completed`), due dates/times, estimated duration, categories, tags, subtasks, search/filtering/sorting, and both **List** and **Kanban Board** views.
- **Projects & Goals**: Create, edit, and archive projects with deadlines; create Daily, Weekly, Monthly, and Long-term goals; link tasks to projects and goals with automatic progress calculation.
- **Supabase Auth & Security**: Email/password sign-up, login, password recovery, session persistence, and Row Level Security (RLS) on all user-owned tables, with seamless local offline mode fallback when `.env` is not configured.
- **Settings & Personalisation**: Profile, daily target, dark/light theme persistence, first day of week, 12h/24h time format, default task view, and confirmation dialogs for destructive actions.

## 🛠️ Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS
- Supabase (PostgreSQL, Auth, RLS)
- Framer Motion + Lucide Icons
- Vitest + React Testing Library

## ⚙️ Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (optional — app runs in local offline mode without `.env`):
   ```bash
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Apply the Supabase schema migration in `supabase/migrations/001_phase1_schema.sql` (see `docs/DATABASE_MIGRATION.md`).
4. Start the dev server:
   ```bash
   npm run dev
   ```

## 🧪 Verification

```bash
npm run lint
npm run build
npm test
```

## 📸 Screenshots

### Dashboard

<img width="1915" height="907" alt="Screenshot 2026-06-13 131804" src="https://github.com/user-attachments/assets/4796a15d-ab9a-4718-8e85-0ee783e24df0" />

### AI Assistant

<img width="507" height="903" alt="Screenshot 2026-06-13 131847" src="https://github.com/user-attachments/assets/6effc88c-a423-435c-a686-1467dfae3e16" />

### Task Manager

<img width="366" height="502" alt="Screenshot 2026-06-13 131939" src="https://github.com/user-attachments/assets/031418dc-b5d7-4c80-a17b-0ca8a4af2275" />

## 🎯 Future Phases

- **Phase 2**: AI Intelligence (Gemini API copilot, natural-language task creation, smart scheduling)
- **Phase 3**: Student Success (Subject management, syllabus tracking, exam & revision planner)
- **Phase 4**: Focus & Wellbeing (Pomodoro timer, focus mode, digital wellbeing)
- **Phase 5**: Production Quality (Calendar sync, notifications, offline sync)

## 👨‍💻 Author

Satyajeet Behera
