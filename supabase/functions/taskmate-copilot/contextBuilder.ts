import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { DbPreferences, DbScheduleBlock, DbTask } from './planning.ts';

export interface UserCopilotContext {
  profile: {
    display_name: string;
    daily_target: number;
    time_format: string;
  };
  preferences: DbPreferences;
  pendingTasks: DbTask[];
  recentCompletedCount: number;
  projects: Array<{ id: string; name: string; status: string; deadline: string | null }>;
  goals: Array<{ id: string; title: string; timeframe: string; target_date: string | null; status: string }>;
  upcomingSchedule: DbScheduleBlock[];
}

const DEFAULT_PREFS: DbPreferences = {
  timezone: 'UTC',
  preferred_study_duration: 50,
  preferred_break_duration: 10,
  availability_windows: [{ day: 'everyday', start: '09:00', end: '21:00' }],
  preferred_working_times: { morning: true, afternoon: true, evening: true },
  preferred_scheduling_style: 'balanced',
  study_preferences_notes: '',
};

/** Retrieve only relevant, authenticated-user-scoped context (never the full DB). */
export async function buildUserContext(
  supabase: SupabaseClient,
  userId: string
): Promise<UserCopilotContext> {
  const nowIso = new Date().toISOString();
  const weekAgoIso = new Date(Date.now() - 7 * 86400000).toISOString();

  const [profileRes, prefRes, tasksRes, completedCountRes, projectsRes, goalsRes, scheduleRes] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('display_name, daily_target, time_format')
        .eq('id', userId)
        .maybeSingle(),
      supabase
        .from('copilot_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('tasks')
        .select('id, user_id, project_id, goal_id, title, description, priority, status, due_date, due_time, estimated_minutes, category, created_at, started_time, completed_time')
        .eq('user_id', userId)
        .neq('status', 'completed')
        .order('due_date', { ascending: true, nullsFirst: false })
        .limit(40),
      supabase
        .from('tasks')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('status', 'completed')
        .gte('completed_time', weekAgoIso),
      supabase
        .from('projects')
        .select('id, name, status, deadline')
        .eq('user_id', userId)
        .neq('status', 'archived')
        .limit(20),
      supabase
        .from('goals')
        .select('id, title, timeframe, target_date, status')
        .eq('user_id', userId)
        .eq('status', 'active')
        .limit(20),
      supabase
        .from('schedule_blocks')
        .select('id, user_id, task_id, title, start_at, end_at, status, source')
        .eq('user_id', userId)
        .in('status', ['planned', 'in_progress'])
        .gte('end_at', nowIso)
        .order('start_at', { ascending: true })
        .limit(25),
    ]);

  return {
    profile: profileRes.data || { display_name: 'Student', daily_target: 5, time_format: '12h' },
    preferences: (prefRes.data as DbPreferences | null) || DEFAULT_PREFS,
    pendingTasks: (tasksRes.data as DbTask[] | null) || [],
    recentCompletedCount: completedCountRes.count ?? 0,
    projects: projectsRes.data || [],
    goals: goalsRes.data || [],
    upcomingSchedule: (scheduleRes.data as DbScheduleBlock[] | null) || [],
  };
}
