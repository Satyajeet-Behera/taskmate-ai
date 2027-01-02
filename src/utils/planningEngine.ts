import type {
  CopilotPreferences,
  Goal,
  PriorityRecommendation,
  ProductivityMetrics,
  ProposedScheduleBlockDraft,
  ScheduleBlock,
  Task,
  TaskPriority,
  TaskSession,
} from '../types';
import { getLocalDateString } from './dateUtils';
import { calculateProgressPercentage, isTaskOverdue } from './taskUtils';

export const DEFAULT_COPILOT_PREFERENCES: CopilotPreferences = {
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  preferredStudyDuration: 50,
  preferredBreakDuration: 10,
  availabilityWindows: [{ day: 'everyday', start: '09:00', end: '21:00' }],
  preferredWorkingTimes: { morning: true, afternoon: true, evening: true },
  preferredSchedulingStyle: 'balanced',
  studyPreferencesNotes: '',
};

const PRIORITY_SCORE: Record<TaskPriority, number> = {
  critical: 40,
  high: 30,
  medium: 20,
  low: 10,
};

/** Parse HH:mm on a given YYYY-MM-DD local date into a Date object. */
export const combineDateAndTime = (dateStr: string, timeHm: string): Date => {
  const [h, m] = timeHm.split(':').map(Number);
  const d = new Date(`${dateStr}T00:00:00`);
  d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
};

/** Check if two time intervals [aStart, aEnd) and [bStart, bEnd) overlap. */
export const intervalsOverlap = (
  aStartMs: number,
  aEndMs: number,
  bStartMs: number,
  bEndMs: number
): boolean => aStartMs < bEndMs && aEndMs > bStartMs;

/** Validate whether a candidate block overlaps any existing active schedule blocks. */
export const findScheduleConflict = (
  startAtIso: string,
  endAtIso: string,
  existingBlocks: ScheduleBlock[],
  ignoreBlockId?: string
): ScheduleBlock | null => {
  const startMs = new Date(startAtIso).getTime();
  const endMs = new Date(endAtIso).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return null;
  }

  for (const block of existingBlocks) {
    if (block.id === ignoreBlockId) continue;
    if (block.status !== 'planned' && block.status !== 'in_progress') continue;
    const bStart = new Date(block.startAt).getTime();
    const bEnd = new Date(block.endAt).getTime();
    if (intervalsOverlap(startMs, endMs, bStart, bEnd)) {
      return block;
    }
  }
  return null;
};

/** Rank pending tasks deterministically for scheduling & prioritisation. */
export const rankTasksForPlanning = (tasks: Task[], now: Date = new Date()): Task[] => {
  const todayStr = getLocalDateString(now);
  const soonDate = getLocalDateString(new Date(now.getTime() + 2 * 86400000));

  const scoreTask = (task: Task): number => {
    let score = PRIORITY_SCORE[task.priority];
    if (isTaskOverdue(task, now)) score += 100;
    if (task.dueDate) {
      if (task.dueDate <= todayStr) score += 35;
      else if (task.dueDate <= soonDate) score += 20;
    }
    if (task.goalId) score += 10;
    if (task.projectId) score += 5;
    if (task.status === 'in_progress') score += 15;
    return score;
  };

  return tasks
    .filter(t => t.status !== 'completed')
    .sort((a, b) => scoreTask(b) - scoreTask(a));
};

export interface ScheduleGenerationResult {
  blocks: ProposedScheduleBlockDraft[];
  unscheduledTaskTitles: string[];
  explanation: string;
}

/** Deterministically schedule pending tasks into non-overlapping slots within an available window. */
export const generateDeterministicSchedule = (params: {
  tasks: Task[];
  existingBlocks: ScheduleBlock[];
  preferences: CopilotPreferences;
  targetDateStr: string;
  windowStartHm?: string;
  windowEndHm?: string;
  now?: Date;
}): ScheduleGenerationResult => {
  const {
    tasks,
    existingBlocks,
    preferences,
    targetDateStr,
    windowStartHm,
    windowEndHm,
    now = new Date(),
  } = params;

  const fallbackWindow = preferences.availabilityWindows[0] || { start: '09:00', end: '21:00' };
  const startHm = windowStartHm || fallbackWindow.start;
  const endHm = windowEndHm || fallbackWindow.end;

  let cursorMs = combineDateAndTime(targetDateStr, startHm).getTime();
  const windowEndMs = combineDateAndTime(targetDateStr, endHm).getTime();

  // If scheduling for today, don't schedule in the past
  const todayStr = getLocalDateString(now);
  if (targetDateStr === todayStr && cursorMs < now.getTime()) {
    const rounded = new Date(now.getTime() + 5 * 60000);
    rounded.setSeconds(0, 0);
    cursorMs = Math.max(cursorMs, rounded.getTime());
  }

  if (windowEndMs <= cursorMs) {
    return {
      blocks: [],
      unscheduledTaskTitles: tasks.filter(t => t.status !== 'completed').map(t => t.title),
      explanation: 'No remaining available time in the requested window.',
    };
  }

  const breakMs = Math.max(5, preferences.preferredBreakDuration) * 60000;
  const maxSessionMin = Math.max(20, preferences.preferredStudyDuration);

  const activeExisting = existingBlocks
    .filter(b => b.status === 'planned' || b.status === 'in_progress')
    .map(b => ({
      startMs: new Date(b.startAt).getTime(),
      endMs: new Date(b.endAt).getTime(),
    }))
    .sort((a, b) => a.startMs - b.startMs);

  const ranked = rankTasksForPlanning(tasks, now);
  const proposed: ProposedScheduleBlockDraft[] = [];
  const unscheduled: string[] = [];

  for (const task of ranked) {
    const desiredMin = task.estimatedMinutes && task.estimatedMinutes > 0
      ? Math.min(task.estimatedMinutes, maxSessionMin * 2)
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
        proposed.push({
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
      unscheduled.push(task.title);
    }
  }

  const explanation =
    proposed.length > 0
      ? `Scheduled ${proposed.length} focused ${proposed.length === 1 ? 'session' : 'sessions'} with ${preferences.preferredBreakDuration}m breaks while avoiding existing conflicts.`
      : 'None of the pending tasks could fit into the available time window without overlapping existing sessions.';

  return { blocks: proposed, unscheduledTaskTitles: unscheduled, explanation };
};

/** Generate explainable priority recommendations without mutating tasks. */
export const computePriorityRecommendations = (
  tasks: Task[],
  goals: Goal[],
  now: Date = new Date()
): PriorityRecommendation[] => {
  const todayStr = getLocalDateString(now);
  const twoDaysStr = getLocalDateString(new Date(now.getTime() + 2 * 86400000));
  const goalMap = new Map(goals.map(g => [g.id, g]));
  const recs: PriorityRecommendation[] = [];

  for (const task of tasks) {
    if (task.status === 'completed') continue;

    const overdue = isTaskOverdue(task, now);
    const goal = task.goalId ? goalMap.get(task.goalId) : undefined;
    let recommended: TaskPriority = task.priority;
    const reasons: string[] = [];

    if (overdue) {
      recommended = 'critical';
      reasons.push('is currently overdue');
    } else if (task.dueDate && task.dueDate <= todayStr) {
      if (task.priority === 'low' || task.priority === 'medium') {
        recommended = 'high';
      }
      reasons.push('is due today');
    } else if (task.dueDate && task.dueDate <= twoDaysStr && task.priority === 'low') {
      recommended = 'medium';
      reasons.push('has an upcoming deadline within 48 hours');
    }

    if (goal && goal.status === 'active' && recommended === 'low') {
      recommended = 'medium';
      reasons.push(`supports your active goal "${goal.title}"`);
    }

    if (recommended !== task.priority && reasons.length > 0) {
      recs.push({
        taskId: task.id,
        taskTitle: task.title,
        currentPriority: task.priority,
        recommendedPriority: recommended,
        reason: `This task ${reasons.join(' and ')}.`,
        dueDate: task.dueDate,
      });
    }
  }

  return recs.slice(0, 5);
};

/** Compute verifiable numerical productivity metrics from actual application data. */
export const computeProductivityMetrics = (
  tasks: Task[],
  goals: Goal[],
  sessions: TaskSession[],
  now: Date = new Date()
): ProductivityMetrics => {
  const totalTasks = tasks.length;
  const completedList = tasks.filter(t => t.status === 'completed');
  const completedTasks = completedList.length;
  const pendingTasks = tasks.filter(t => t.status !== 'completed').length;
  const overdueTasks = tasks.filter(t => isTaskOverdue(t, now)).length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const oneWeekAgoMs = now.getTime() - 7 * 86400000;
  const twoWeeksAgoMs = now.getTime() - 14 * 86400000;

  const completedThisWeek = completedList.filter(
    t => t.completedTime && new Date(t.completedTime).getTime() >= oneWeekAgoMs
  ).length;

  const hasOlderHistory = tasks.some(t => new Date(t.createdDate).getTime() < oneWeekAgoMs);
  const completedLastWeek = hasOlderHistory
    ? completedList.filter(t => {
        if (!t.completedTime) return false;
        const ms = new Date(t.completedTime).getTime();
        return ms >= twoWeeksAgoMs && ms < oneWeekAgoMs;
      }).length
    : null;

  const finishedSessions = sessions.filter(s => typeof s.durationMinutes === 'number' && s.durationMinutes > 0);
  const averageActualMinutes =
    finishedSessions.length > 0
      ? Math.round(
          finishedSessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0) / finishedSessions.length
        )
      : null;

  const tasksWithEstimates = tasks.filter(t => typeof t.estimatedMinutes === 'number' && t.estimatedMinutes > 0);
  const averageEstimatedMinutes =
    tasksWithEstimates.length > 0
      ? Math.round(
          tasksWithEstimates.reduce((acc, t) => acc + (t.estimatedMinutes || 0), 0) / tasksWithEstimates.length
        )
      : null;

  const fiveDaysAgoMs = now.getTime() - 5 * 86400000;
  const postponedTaskTitles = tasks
    .filter(
      t =>
        t.status !== 'completed' &&
        (isTaskOverdue(t, now) || new Date(t.createdDate).getTime() < fiveDaysAgoMs)
    )
    .slice(0, 5)
    .map(t => t.title);

  const activeGoals = goals.filter(g => g.status === 'active');
  const averageGoalProgress =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((sum, g) => {
            const linked = tasks.filter(t => t.goalId === g.id);
            return sum + calculateProgressPercentage(linked);
          }, 0) / activeGoals.length
        )
      : 0;

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    completionRate,
    completedThisWeek,
    completedLastWeek,
    averageActualMinutes,
    averageEstimatedMinutes,
    postponedTaskTitles,
    activeGoalsCount: activeGoals.length,
    averageGoalProgress,
  };
};
