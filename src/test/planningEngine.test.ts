import { describe, it, expect } from 'vitest';
import type { Goal, ScheduleBlock, Task, TaskSession } from '../types';
import {
  computePriorityRecommendations,
  computeProductivityMetrics,
  DEFAULT_COPILOT_PREFERENCES,
  findScheduleConflict,
  generateDeterministicSchedule,
} from '../utils/planningEngine';

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Math Revision',
  description: '',
  priority: 'medium',
  status: 'todo',
  category: 'Study',
  tags: [],
  subtasks: [],
  estimatedMinutes: 60,
  createdDate: '2027-01-01T08:00:00.000Z',
  ...overrides,
});

describe('planningEngine', () => {
  it('generates non-overlapping schedule blocks respecting existing blocks and breaks', () => {
    const now = new Date('2027-01-10T08:00:00');
    const tasks: Task[] = [
      makeTask({ id: 't1', title: 'Task A', priority: 'high', estimatedMinutes: 60 }),
      makeTask({ id: 't2', title: 'Task B', priority: 'medium', estimatedMinutes: 45 }),
    ];

    const existingBlocks: ScheduleBlock[] = [
      {
        id: 'ex1',
        title: 'Lecture',
        startAt: new Date('2027-01-10T09:00:00').toISOString(),
        endAt: new Date('2027-01-10T10:00:00').toISOString(),
        status: 'planned',
        source: 'manual',
      },
    ];

    const result = generateDeterministicSchedule({
      tasks,
      existingBlocks,
      preferences: DEFAULT_COPILOT_PREFERENCES,
      targetDateStr: '2027-01-10',
      windowStartHm: '09:00',
      windowEndHm: '13:00',
      now,
    });

    expect(result.blocks).toHaveLength(2);
    expect(result.unscheduledTaskTitles).toHaveLength(0);

    // Neither block should overlap the 09:00-10:00 lecture
    for (const b of result.blocks) {
      expect(findScheduleConflict(b.startAt, b.endAt, existingBlocks)).toBeNull();
    }
    // Second block should start after first block + break
    const firstEnd = new Date(result.blocks[0].endAt).getTime();
    const secondStart = new Date(result.blocks[1].startAt).getTime();
    expect(secondStart - firstEnd).toBeGreaterThanOrEqual(
      DEFAULT_COPILOT_PREFERENCES.preferredBreakDuration * 60000
    );
  });

  it('flags tasks that do not fit in a tight availability window', () => {
    const now = new Date('2027-01-10T08:00:00');
    const tasks: Task[] = [
      makeTask({ id: 't1', title: 'Task 1', estimatedMinutes: 60 }),
      makeTask({ id: 't2', title: 'Task 2', estimatedMinutes: 60 }),
    ];

    const result = generateDeterministicSchedule({
      tasks,
      existingBlocks: [],
      preferences: DEFAULT_COPILOT_PREFERENCES,
      targetDateStr: '2027-01-10',
      windowStartHm: '09:00',
      windowEndHm: '10:15',
      now,
    });

    expect(result.blocks).toHaveLength(1);
    expect(result.unscheduledTaskTitles).toEqual(['Task 2']);
  });

  it('computes explainable priority recommendations for overdue and goal-linked tasks', () => {
    const now = new Date('2027-01-10T10:00:00');
    const tasks: Task[] = [
      makeTask({ id: 't1', title: 'Overdue Essay', priority: 'low', dueDate: '2027-01-08' }),
      makeTask({ id: 't2', title: 'Due Today Lab', priority: 'low', dueDate: '2027-01-10' }),
    ];
    const goals: Goal[] = [];

    const recs = computePriorityRecommendations(tasks, goals, now);
    expect(recs).toHaveLength(2);
    expect(recs[0].recommendedPriority).toBe('critical');
    expect(recs[1].recommendedPriority).toBe('high');
  });

  it('computes verifiable productivity metrics without fabricating missing history', () => {
    const now = new Date('2027-01-10T10:00:00');
    const tasks: Task[] = [
      makeTask({ id: 't1', status: 'completed', createdDate: '2027-01-08T08:00:00.000Z', completedTime: '2027-01-09T12:00:00.000Z', estimatedMinutes: 60 }),
      makeTask({ id: 't2', status: 'todo', createdDate: '2027-01-08T08:00:00.000Z', dueDate: '2027-01-08', estimatedMinutes: 30 }),
    ];
    const sessions: TaskSession[] = [
      { id: 's1', taskId: 't1', startedAt: '2027-01-09T11:00:00Z', durationMinutes: 50, status: 'completed' },
    ];

    const metrics = computeProductivityMetrics(tasks, [], sessions, now);
    expect(metrics.totalTasks).toBe(2);
    expect(metrics.completedTasks).toBe(1);
    expect(metrics.overdueTasks).toBe(1);
    expect(metrics.completionRate).toBe(50);
    expect(metrics.completedLastWeek).toBeNull();
    expect(metrics.averageActualMinutes).toBe(50);
    expect(metrics.averageEstimatedMinutes).toBe(45);
  });
});
