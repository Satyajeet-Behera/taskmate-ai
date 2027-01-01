import type { DashboardStats, Task, TaskFilter, TaskPriority, TaskSortField, SortDirection } from '../types';
import { getLocalDateString } from './dateUtils';

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

/** Check if a non-completed task is past its due date (and optional due time). */
export const isTaskOverdue = (task: Task, now: Date = new Date()): boolean => {
  if (task.status === 'completed' || !task.dueDate) return false;
  const todayStr = getLocalDateString(now);
  if (task.dueDate < todayStr) return true;
  if (task.dueDate > todayStr) return false;
  if (task.dueTime) {
    const currentHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return task.dueTime < currentHm;
  }
  return false;
};

/** Check if a task is scheduled for today (due today, created today without due date, or in progress). */
export const isTaskForToday = (task: Task, now: Date = new Date()): boolean => {
  const todayStr = getLocalDateString(now);
  if (task.dueDate === todayStr) return true;
  if (task.status === 'in_progress') return true;
  if (task.status === 'completed' && task.completedTime) {
    return getLocalDateString(new Date(task.completedTime)) === todayStr;
  }
  if (!task.dueDate && task.createdDate) {
    return getLocalDateString(new Date(task.createdDate)) === todayStr;
  }
  return false;
};

/** Calculate completion percentage (0-100) for a set of tasks. */
export const calculateProgressPercentage = (tasks: Task[]): number => {
  if (tasks.length === 0) return 0;
  const done = tasks.filter(t => t.status === 'completed').length;
  return Math.round((done / tasks.length) * 100);
};

/** Find longest streak in descending sorted YYYY-MM-DD date strings. */
export const findLongestStreak = (sortedDatesDesc: string[]): number => {
  if (sortedDatesDesc.length === 0) return 0;
  let maxStreak = 1;
  let tempStreak = 1;
  let currentDate = new Date(`${sortedDatesDesc[0]}T00:00:00`);

  for (let i = 1; i < sortedDatesDesc.length; i++) {
    const nextDate = new Date(`${sortedDatesDesc[i]}T00:00:00`);
    const diffDays = Math.round((currentDate.getTime() - nextDate.getTime()) / 86400000);
    if (diffDays === 1) {
      tempStreak++;
    } else if (diffDays > 1) {
      maxStreak = Math.max(maxStreak, tempStreak);
      tempStreak = 1;
    }
    currentDate = nextDate;
  }
  return Math.max(maxStreak, tempStreak);
};

/** Calculate current and longest completion streaks. */
export const calculateStreaks = (completedTasks: Task[], now: Date = new Date()): { currentStreak: number; longestStreak: number } => {
  if (completedTasks.length === 0) return { currentStreak: 0, longestStreak: 0 };

  const dates = Array.from(
    new Set(
      completedTasks
        .map(t => (t.completedTime ? getLocalDateString(new Date(t.completedTime)) : ''))
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  if (dates.length === 0) return { currentStreak: 0, longestStreak: 0 };

  const todayStr = getLocalDateString(now);
  const yesterdayStr = getLocalDateString(new Date(now.getTime() - 86400000));

  if (dates[0] !== todayStr && dates[0] !== yesterdayStr) {
    return { currentStreak: 0, longestStreak: findLongestStreak(dates) };
  }

  let currentStreak = 1;
  let currentDate = new Date(`${dates[0]}T00:00:00`);

  for (let i = 1; i < dates.length; i++) {
    const nextDate = new Date(`${dates[i]}T00:00:00`);
    const diffDays = Math.round((currentDate.getTime() - nextDate.getTime()) / 86400000);
    if (diffDays === 1) {
      currentStreak++;
      currentDate = nextDate;
    } else if (diffDays > 1) {
      break;
    }
  }

  return {
    currentStreak,
    longestStreak: Math.max(currentStreak, findLongestStreak(dates)),
  };
};

/** Compute all dashboard statistics from actual tasks. */
export const calculateDashboardStats = (
  tasks: Task[],
  dailyTarget: number,
  now: Date = new Date()
): DashboardStats => {
  const totalTasks = tasks.length;
  const completedList = tasks.filter(t => t.status === 'completed');
  const completedTasks = completedList.length;
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
  const pendingTasks = tasks.filter(t => t.status !== 'completed').length;
  const overdueTasks = tasks.filter(t => isTaskOverdue(t, now)).length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const todayStr = getLocalDateString(now);
  const tasksCompletedToday = completedList.filter(
    t => t.completedTime && getLocalDateString(new Date(t.completedTime)) === todayStr
  ).length;

  const dailyTargetProgress =
    dailyTarget > 0 ? Math.min(100, Math.round((tasksCompletedToday / dailyTarget) * 100)) : 0;

  const { currentStreak, longestStreak } = calculateStreaks(completedList, now);

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    inProgressTasks,
    overdueTasks,
    completionRate,
    currentStreak,
    longestStreak,
    tasksCompletedToday,
    dailyTargetProgress,
  };
};

/** Filter and sort tasks consistently. */
export const filterAndSortTasks = (
  tasks: Task[],
  filter: TaskFilter,
  sortField: TaskSortField,
  sortDirection: SortDirection,
  now: Date = new Date()
): Task[] => {
  const query = filter.search.trim().toLowerCase();

  const filtered = tasks.filter(task => {
    if (filter.status !== 'all' && task.status !== filter.status) return false;
    if (filter.priority !== 'all' && task.priority !== filter.priority) return false;
    if (filter.category !== 'all' && task.category !== filter.category) return false;
    if (filter.projectId !== 'all' && task.projectId !== filter.projectId) return false;
    if (filter.overdueOnly && !isTaskOverdue(task, now)) return false;
    if (filter.todayOnly && !isTaskForToday(task, now)) return false;

    if (query) {
      const hay = `${task.title} ${task.description} ${task.category} ${task.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const dir = sortDirection === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    if (sortField === 'priority') {
      return (PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]) * dir;
    }
    if (sortField === 'dueDate') {
      const aDate = a.dueDate || '9999-12-31';
      const bDate = b.dueDate || '9999-12-31';
      return aDate.localeCompare(bDate) * dir;
    }
    if (sortField === 'title') {
      return a.title.localeCompare(b.title) * dir;
    }
    return a.createdDate.localeCompare(b.createdDate) * dir;
  });
};

/** Get top priority tasks for today's dashboard section. */
export const getTodayPriorities = (tasks: Task[], limit = 5, now: Date = new Date()): Task[] => {
  const pending = tasks.filter(t => t.status !== 'completed');
  return [...pending]
    .sort((a, b) => {
      const aOverdue = isTaskOverdue(a, now) ? 1 : 0;
      const bOverdue = isTaskOverdue(b, now) ? 1 : 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue;

      const pDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
      if (pDiff !== 0) return pDiff;

      const aDue = a.dueDate || '9999-12-31';
      const bDue = b.dueDate || '9999-12-31';
      return aDue.localeCompare(bDue);
    })
    .slice(0, limit);
};

/** Migrate legacy localStorage tasks (status: Scheduled/Active/Completed, name) to Phase 1 Task shape. */
export const normalizeLegacyTask = (raw: Record<string, unknown>): Task => {
  const legacyStatus = raw.status as string | undefined;
  let status: Task['status'] = 'todo';
  if (legacyStatus === 'Active' || legacyStatus === 'in_progress') status = 'in_progress';
  else if (legacyStatus === 'Completed' || legacyStatus === 'completed') status = 'completed';

  const rawPriority = raw.priority as string | undefined;
  const priority: Task['priority'] =
    rawPriority === 'critical' || rawPriority === 'high' || rawPriority === 'medium' || rawPriority === 'low'
      ? rawPriority
      : 'medium';

  return {
    id: String(raw.id || Math.random().toString(36).substring(2, 10)),
    userId: raw.userId ? String(raw.userId) : undefined,
    projectId: raw.projectId ? String(raw.projectId) : null,
    goalId: raw.goalId ? String(raw.goalId) : null,
    title: String(raw.title || raw.name || 'Untitled Task'),
    description: String(raw.description || ''),
    priority,
    status,
    dueDate: raw.dueDate ? String(raw.dueDate) : null,
    dueTime: raw.dueTime ? String(raw.dueTime) : null,
    estimatedMinutes: typeof raw.estimatedMinutes === 'number' ? raw.estimatedMinutes : null,
    category: String(raw.category || 'General'),
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    subtasks: Array.isArray(raw.subtasks) ? (raw.subtasks as Task['subtasks']) : [],
    createdDate: String(raw.createdDate || new Date().toISOString()),
    startedTime: raw.startedTime ? String(raw.startedTime) : undefined,
    completedTime: raw.completedTime ? String(raw.completedTime) : undefined,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
  };
};
