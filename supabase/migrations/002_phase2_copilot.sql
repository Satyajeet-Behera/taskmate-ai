-- ============================================================================
-- TaskMateAI — Phase 2 Copilot, Scheduling & Productivity Intelligence Schema
-- ============================================================================
-- Safe, idempotent, non-destructive migration building on 001_phase1_schema.sql.
-- ============================================================================

-- 1. Copilot Conversations
CREATE TABLE IF NOT EXISTS public.copilot_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New Conversation',
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_copilot_conv_user ON public.copilot_conversations(user_id, last_message_at DESC);

DROP TRIGGER IF EXISTS trg_copilot_conv_updated_at ON public.copilot_conversations;
CREATE TRIGGER trg_copilot_conv_updated_at
  BEFORE UPDATE ON public.copilot_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Copilot Messages
CREATE TABLE IF NOT EXISTS public.copilot_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.copilot_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL DEFAULT '',
  structured_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_copilot_msg_conv ON public.copilot_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_copilot_msg_user ON public.copilot_messages(user_id);

-- 3. Copilot Preferences (extends Phase 1 profiles with scheduling & study context)
CREATE TABLE IF NOT EXISTS public.copilot_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  preferred_study_duration INTEGER NOT NULL DEFAULT 50 CHECK (preferred_study_duration >= 15 AND preferred_study_duration <= 240),
  preferred_break_duration INTEGER NOT NULL DEFAULT 10 CHECK (preferred_break_duration >= 5 AND preferred_break_duration <= 60),
  availability_windows JSONB NOT NULL DEFAULT '[{"day":"weekday","start":"09:00","end":"21:00"}]'::jsonb,
  preferred_working_times JSONB NOT NULL DEFAULT '{"morning":true,"afternoon":true,"evening":true}'::jsonb,
  preferred_scheduling_style TEXT NOT NULL DEFAULT 'balanced' CHECK (preferred_scheduling_style IN ('focused', 'balanced', 'flexible')),
  study_preferences_notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_copilot_pref_updated_at ON public.copilot_preferences;
CREATE TRIGGER trg_copilot_pref_updated_at
  BEFORE UPDATE ON public.copilot_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Copilot Action Proposals (with idempotency and single-use execution)
CREATE TABLE IF NOT EXISTS public.copilot_action_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.copilot_conversations(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  validated_payload JSONB NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired', 'executed')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  confirmed_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_copilot_prop_user_status ON public.copilot_action_proposals(user_id, status);

-- 5. Schedule Blocks (separate from task deadlines; supports multiple sessions per task)
CREATE TABLE IF NOT EXISTS public.schedule_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed', 'cancelled')),
  source TEXT NOT NULL DEFAULT 'copilot' CHECK (source IN ('copilot', 'manual')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_at > start_at)
);

CREATE INDEX IF NOT EXISTS idx_schedule_blocks_user_time ON public.schedule_blocks(user_id, start_at, end_at);

DROP TRIGGER IF EXISTS trg_schedule_blocks_updated_at ON public.schedule_blocks;
CREATE TRIGGER trg_schedule_blocks_updated_at
  BEFORE UPDATE ON public.schedule_blocks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Concurrency-safe overlap prevention trigger for planned/in_progress schedule blocks
CREATE OR REPLACE FUNCTION public.prevent_overlapping_schedule_blocks()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IN ('planned', 'in_progress') THEN
    IF EXISTS (
      SELECT 1 FROM public.schedule_blocks sb
      WHERE sb.user_id = NEW.user_id
        AND sb.id <> NEW.id
        AND sb.status IN ('planned', 'in_progress')
        AND sb.start_at < NEW.end_at
        AND sb.end_at > NEW.start_at
    ) THEN
      RAISE EXCEPTION 'Schedule block overlaps with an existing active session.'
        USING ERRCODE = '23P01';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_overlap_schedule_blocks ON public.schedule_blocks;
CREATE TRIGGER trg_prevent_overlap_schedule_blocks
  BEFORE INSERT OR UPDATE ON public.schedule_blocks
  FOR EACH ROW EXECUTE FUNCTION public.prevent_overlapping_schedule_blocks();

-- 6. Task Sessions (accurate stopwatch & actual duration tracking)
CREATE TABLE IF NOT EXISTS public.task_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'interrupted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_sessions_user_task ON public.task_sessions(user_id, task_id, started_at DESC);

-- 7. Copilot Productivity Reports (persisted daily & weekly summaries)
CREATE TABLE IF NOT EXISTS public.copilot_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL CHECK (report_type IN ('daily', 'weekly')),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  metrics JSONB NOT NULL,
  summary TEXT NOT NULL,
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_copilot_reports_user_type ON public.copilot_reports(user_id, report_type, created_at DESC);

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================
ALTER TABLE public.copilot_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copilot_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copilot_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copilot_action_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.copilot_reports ENABLE ROW LEVEL SECURITY;

-- copilot_conversations
DROP POLICY IF EXISTS "copilot_conv_own" ON public.copilot_conversations;
CREATE POLICY "copilot_conv_own" ON public.copilot_conversations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- copilot_messages
DROP POLICY IF EXISTS "copilot_msg_own" ON public.copilot_messages;
CREATE POLICY "copilot_msg_own" ON public.copilot_messages
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- copilot_preferences
DROP POLICY IF EXISTS "copilot_pref_own" ON public.copilot_preferences;
CREATE POLICY "copilot_pref_own" ON public.copilot_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- copilot_action_proposals
DROP POLICY IF EXISTS "copilot_prop_own" ON public.copilot_action_proposals;
CREATE POLICY "copilot_prop_own" ON public.copilot_action_proposals
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- schedule_blocks
DROP POLICY IF EXISTS "schedule_blocks_own" ON public.schedule_blocks;
CREATE POLICY "schedule_blocks_own" ON public.schedule_blocks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- task_sessions
DROP POLICY IF EXISTS "task_sessions_own" ON public.task_sessions;
CREATE POLICY "task_sessions_own" ON public.task_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- copilot_reports
DROP POLICY IF EXISTS "copilot_reports_own" ON public.copilot_reports;
CREATE POLICY "copilot_reports_own" ON public.copilot_reports
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
