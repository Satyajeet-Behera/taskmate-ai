// Deterministic scheduling, priority, and metrics engine for Supabase Edge Function

export type TaskPriority = 'critical' | 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export interface DbTask {
  id: string;
  user_id: string;
  project_id: string | null;
  goal_id: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  due_time: string | null;
  estimated_minutes: number | null;
  category: string;
  created_at: string;
  started_time: string | null;
  completed_time: string | null;
}

export interface DbScheduleBlock {
  id: string;
  user_id: string;
  task_id: string | null;
  title: string;
  start_at: string;
  end_at: string;
  status: 'planned' | 'in_progress' | 'completed' | 'cancelled';
  source: 'copilot' | 'manual';
}

export interface DbPreferences {
  timezone: string;
  preferred_study_duration: number;
  preferred_break_duration: number;
  availability_windows: Array<{ day: string; start: string; end: string }>;
  preferred_working_times: { morning: boolean; afternoon: boolean; evening: boolean };
  preferred_scheduling_style: string;
  study_preferences_notes: string;
}

const PRIORITY_SCORE: Record<TaskPriority, number> = {
  critical: 40,
  high: 30,
  medium: 20,
  low: 10,
};

export const getLocalDateStr = (d: Date = new Date()): string => {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const isTaskOverdue = (task: DbTask, now: Date = new Date()): boolean => {
  if (task.status === 'completed' || !task.due_date) return false;
  const todayStr = getLocalDateStr(now);
  return task.due_date < todayStr;
};

export const intervalsOverlap = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  aStart < bEnd && aEnd > bStart;

export const generateDeterministicSchedule = (params: {
  tasks: DbTask[];
  existingBlocks: DbScheduleBlock[];
  preferences: DbPreferences;
  targetDateStr: string;
  windowStartHm?: string;
  windowEndHm?: string;
  taskIdsFilter?: string[];
}) => {
  const {
    tasks,
    existingBlocks,
    preferences,
    targetDateStr,
    windowStartHm = '09:00',
    windowEndHm = '21:00',
    taskIdsFilter,
  } = params;

  const parseDateHm = (dateStr: string, hm: string) => {
    const [h, m] = hm.split(':').map(Number);
    const d = new Date(`${dateStr}T00:00:00.000Z`);
    d.setUTCHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
    return d.getTime();
  };

  let cursorMs = parseDateHm(targetDateStr, windowStartHm);
  const windowEndMs = parseDateHm(targetDateStr, windowEndHm);
  const breakMs = Math.max(5, preferences.preferred_break_duration || 10) * 60000;
  const maxSessionMin = Math.max(20, preferences.preferred_study_duration || 50);

  const activeExisting = existingBlocks
    .filter(b => b.status === 'planned' || b.status === 'in_progress')
    .map(b => ({
      startMs: new Date(b.start_at).getTime(),
      endMs: new Date(b.end_at).getTime(),
    }))
    .sort((a, b) => a.startMs - b.startMs);

  const now = new Date();
  const todayStr = getLocalDateStr(now);

  let candidates = tasks.filter(t => t.status !== 'completed');
  if (taskIdsFilter && taskIdsFilter.length > 0) {
    const set = new Set(taskIdsFilter);
    candidates = candidates.filter(t => set.has(t.id));
  }

  candidates.sort((a, b) => {
    const score = (t: DbTask) => {
      let s = PRIORITY_SCORE[t.priority] || 20;
      if (isTaskOverdue(t, now)) s += 100;
      if (t.due_date && t.due_date <= todayStr) s += 35;
      if (t.goal_id) s += 10;
      if (t.status === 'in_progress') s += 15;
      return s;
    };
    return score(b) - score(a);
  });

  const blocks: Array<{
    tempId: string;
    taskId: string;
    title: string;
    startAt: string;
    endAt: string;
    priority: TaskPriority;
    conflict: string | null;
  }> = [];
  const unscheduledTaskTitles: string[] = [];

  for (const task of candidates) {
    const desiredMin = task.estimated_minutes && task.estimated_minutes > 0
      ? Math.min(task.estimated_minutes, maxSessionMin * 2)
      : Math.min(45, maxSessionMin);
    const durationMs = desiredMin * 60000;

    let placed = false;
    let searchStart = cursorMs;

    while (searchStart + durationMs <= windowEndMs) {
      const candidateEnd = searchStart + durationMs;
      const conflict = activeExisting.find(ex =>
        intervalsOverlap(searchStart, candidateEnd, ex.startMs, ex.endMs)
      );

      if (!conflict) {
        blocks.push({
          tempId: `sched-${task.id}-${searchStart}`,
          taskId: task.id,
          title: task.title,
          startAt: new Date(searchStart).toISOString(),
          endAt: new Date(candidateEnd).toISOString(),
          priority: task.priority,
          conflict: null,
        });
        activeExisting.push({ startMs: searchStart, endMs: candidateEnd });
        activeExisting.sort((a, b) => a.startMs - b.startMs);
        cursorMs = candidateEnd + breakMs;
        placed = true;
        break;
      } else {
        searchStart = conflict.endMs + breakMs;
      }
    }

    if (!placed) {
      unscheduledTaskTitles.push(task.title);
    }
  }

  return {
    blocks,
    unscheduledTaskTitles,
    explanation:
      blocks.length > 0
        ? `Scheduled ${blocks.length} focused session(s) with ${preferences.preferred_break_duration}m breaks and zero overlaps.`
        : 'No pending tasks fit into the requested time window without overlapping existing blocks.',
  };
};
