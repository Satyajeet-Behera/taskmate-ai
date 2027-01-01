import { describe, it, expect } from 'vitest';
import type { Task } from '../types';
import {
  calculateDashboardStats,
  calculateProgressPercentage,
  filterAndSortTasks,
  getTodayPriorities,
  isTaskOverdue,
  normalizeLegacyTask,
} from '../utils/taskUtils';

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Sample Task',
  description: '',
  priority: 'medium',
  status: 'todo',
  category: 'General',
  tags: [],
  subtasks: [],
  createdDate: '2027-01-01T08:00:00.000Z',
  ...overrides,
});

describe('taskUtils', () => {
  it('detects overdue tasks accurately', () => {
    const now = new Date('2027-01-10T14:00:00');
    expect(isTaskOverdue(makeTask({ dueDate: '2027-01-09' }), now)).toBe(true);
    expect(isTaskOverdue(makeTask({ dueDate: '2027-01-10', dueTime: '12:00' }), now)).toBe(true);
    expect(isTaskOverdue(makeTask({ dueDate: '2027-01-10', dueTime: '16:00' }), now)).toBe(false);
    expect(isTaskOverdue(makeTask({ dueDate: '2027-01-09', status: 'completed' }), now)).toBe(false);
  });

  it('computes dashboard statistics from real tasks', () => {
    const now = new Date('2027-01-10T14:00:00');
    const tasks: Task[] = [
      makeTask({ id: '1', status: 'completed', completedTime: '2027-01-10T10:00:00' }),
      makeTask({ id: '2', status: 'in_progress', dueDate: '2027-01-09' }),
      makeTask({ id: '3', status: 'todo', dueDate: '2027-01-12' }),
      makeTask({ id: '4', status: 'todo' }),
    ];

    const stats = calculateDashboardStats(tasks, 4, now);
    expect(stats.totalTasks).toBe(4);
    expect(stats.completedTasks).toBe(1);
    expect(stats.pendingTasks).toBe(3);
    expect(stats.overdueTasks).toBe(1);
    expect(stats.completionRate).toBe(25);
    expect(stats.tasksCompletedToday).toBe(1);
    expect(stats.dailyTargetProgress).toBe(25);
    expect(stats.currentStreak).toBe(1);
  });

  it('calculates goal and project progress percentage accurately', () => {
    expect(calculateProgressPercentage([])).toBe(0);
    const linked = [
      makeTask({ id: '1', status: 'completed' }),
      makeTask({ id: '2', status: 'todo' }),
      makeTask({ id: '3', status: 'completed' }),
    ];
    expect(calculateProgressPercentage(linked)).toBe(67);
  });

  it('filters and sorts tasks by priority and search query', () => {
    const tasks = [
      makeTask({ id: '1', title: 'Read textbook', priority: 'low' }),
      makeTask({ id: '2', title: 'Submit lab report', priority: 'critical' }),
      makeTask({ id: '3', title: 'Revise calculus', priority: 'high' }),
    ];

    const result = filterAndSortTasks(
      tasks,
      {
        search: '',
        status: 'all',
        priority: 'all',
        category: 'all',
        projectId: 'all',
        overdueOnly: false,
        todayOnly: false,
      },
      'priority',
      'desc'
    );
    expect(result.map(t => t.id)).toEqual(['2', '3', '1']);
  });

  it('prioritizes overdue and critical tasks in getTodayPriorities', () => {
    const now = new Date('2027-01-10T14:00:00');
    const tasks = [
      makeTask({ id: '1', priority: 'low', dueDate: '2027-01-08' }),
      makeTask({ id: '2', priority: 'critical', dueDate: '2027-01-12' }),
      makeTask({ id: '3', priority: 'high', status: 'completed' }),
    ];
    const priorities = getTodayPriorities(tasks, 5, now);
    expect(priorities.map(t => t.id)).toEqual(['1', '2']);
  });

  it('normalizes legacy localStorage tasks', () => {
    const normalized = normalizeLegacyTask({
      id: 'legacy-1',
      name: 'Old Task',
      status: 'Active',
      createdDate: '2026-06-01T00:00:00.000Z',
    });
    expect(normalized.title).toBe('Old Task');
    expect(normalized.status).toBe('in_progress');
    expect(normalized.priority).toBe('medium');
  });
});
