import type {
  CopilotPreferences,
  CopilotReport,
  CopilotStructuredPayload,
  Goal,
  Project,
  ProposedTaskDraft,
  ScheduleBlock,
  Task,
  TaskPriority,
  TaskSession,
} from '../types';
import { getLocalDateString } from './dateUtils';
import {
  computePriorityRecommendations,
  computeProductivityMetrics,
  generateDeterministicSchedule,
} from './planningEngine';

export interface LocalCopilotResponse {
  replyText: string;
  structuredPayload: CopilotStructuredPayload | null;
  executeAction?:
    | { type: 'start_task'; taskId: string }
    | { type: 'complete_task'; taskId: string };
}

const parseNaturalDate = (lower: string, now: Date = new Date()): string | null => {
  if (lower.includes('today') || lower.includes('tonight')) {
    return getLocalDateString(now);
  }
  if (lower.includes('tomorrow')) {
    return getLocalDateString(new Date(now.getTime() + 86400000));
  }
  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  for (let i = 0; i < weekdays.length; i++) {
    if (lower.includes(weekdays[i])) {
      const diff = (i - now.getDay() + 7) % 7 || 7;
      return getLocalDateString(new Date(now.getTime() + diff * 86400000));
    }
  }
  return null;
};

const parseDurationMinutes = (lower: string): number | null => {
  const hrMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:hour|hours|hr|hrs)\b/);
  if (hrMatch) return Math.round(Number(hrMatch[1]) * 60);
  const wordHour = lower.match(/\b(one|two|three|four)\s+hours?\b/);
  if (wordHour) {
    const map: Record<string, number> = { one: 60, two: 120, three: 180, four: 240 };
    return map[wordHour[1]] ?? 60;
  }
  const minMatch = lower.match(/(\d+)\s*(?:min|mins|minute|minutes)\b/);
  if (minMatch) return Math.round(Number(minMatch[1]));
  return null;
};

const parsePriority = (lower: string): TaskPriority => {
  if (lower.includes('critical') || lower.includes('urgent')) return 'critical';
  if (lower.includes('high')) return 'high';
  if (lower.includes('low')) return 'low';
  return 'medium';
};

const parseTimeWindow = (lower: string): { startHm: string; endHm: string } | null => {
  const match = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|-|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) return null;

  const to24 = (hStr: string, mStr: string | undefined, mer?: string) => {
    let h = Number(hStr);
    const m = mStr ? Number(mStr) : 0;
    if (mer?.toLowerCase() === 'pm' && h < 12) h += 12;
    if (mer?.toLowerCase() === 'am' && h === 12) h = 0;
    return `${String(Math.min(23, Math.max(0, h))).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  return {
    startHm: to24(match[1], match[2], match[3] || match[6]),
    endHm: to24(match[4], match[5], match[6] || match[3]),
  };
};

const extractTaskTitle = (text: string): string => {
  return text
    .replace(/^(?:please\s+)?(?:add|create|make|new)\s+(?:a\s+)?(?:(?:critical|high|medium|low)[-\s]*priority\s+)?(?:task\s+(?:to\s+)?)?/i, '')
    .replace(/\b(?:by|for|on)\s+(?:today|tomorrow|tonight|sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?:\s+(?:morning|afternoon|evening))?/gi, '')
    .replace(/\b(?:it\s+should\s+take|for|taking)\s+(?:\d+(?:\.\d+)?|one|two|three|four)\s*(?:hours?|hrs?|minutes?|mins?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, '') || 'New Study Task';
};

const buildBreakdownDrafts = (topic: string, now: Date): ProposedTaskDraft[] => {
  const cleanTopic = topic
    .replace(/^(?:break\s*down|plan|i\s+want\s+to\s+build|help\s+me\s+build|create\s+tasks\s+for)\s+/i, '')
    .replace(/[.!?]+$/, '')
    .trim() || 'Project';

  const baseSteps = [
    { suffix: 'Scope & requirements', min: 30, priority: 'high' as TaskPriority },
    { suffix: 'Outline & architecture', min: 45, priority: 'high' as TaskPriority },
    { suffix: 'Core implementation', min: 90, priority: 'medium' as TaskPriority },
    { suffix: 'Review, testing & polish', min: 45, priority: 'medium' as TaskPriority },
  ];

  return baseSteps.map((step, idx) => ({
    tempId: `bd-${Date.now()}-${idx}`,
    title: `${cleanTopic}: ${step.suffix}`,
    description: `Step ${idx + 1} for ${cleanTopic}`,
    priority: step.priority,
    estimatedMinutes: step.min,
    dueDate: getLocalDateString(new Date(now.getTime() + (idx + 1) * 86400000)),
    category: 'Project',
    selected: true,
  }));
};

/** Deterministic local Copilot fallback when offline or Gemini is unavailable. */
export const runLocalCopilotFallback = (params: {
  message: string;
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  scheduleBlocks: ScheduleBlock[];
  preferences: CopilotPreferences;
  sessions: TaskSession[];
  now?: Date;
}): LocalCopilotResponse => {
  const {
    message,
    tasks,
    projects,
    goals,
    scheduleBlocks,
    preferences,
    sessions,
    now = new Date(),
  } = params;

  const text = message.trim();
  const lower = text.toLowerCase();
  const pending = tasks.filter(t => t.status !== 'completed');

  // 1. Start task command
  if (/^(?:start|begin|resume)\b/.test(lower)) {
    const query = lower.replace(/^(?:start|begin|resume)\s+(?:my\s+)?(?:task\s+)?/i, '').trim();
    const matches = pending.filter(t => !query || t.title.toLowerCase().includes(query));
    if (matches.length === 0) {
      return {
        replyText: `I couldn't find a pending task matching "${query}". Would you like to create it first?`,
        structuredPayload: null,
      };
    }
    if (matches.length > 1 && query) {
      return {
        replyText: `Multiple tasks match "${query}": ${matches.slice(0, 4).map(m => `"${m.title}"`).join(', ')}. Which one should I start?`,
        structuredPayload: null,
      };
    }
    const target = matches[0];
    const running = pending.find(t => t.status === 'in_progress' && t.id !== target.id);
    if (running) {
      return {
        replyText: `"${running.title}" is currently in progress. Finish or pause it before starting "${target.title}".`,
        structuredPayload: null,
      };
    }
    return {
      replyText: `Started "${target.title}" and activated your focus timer.`,
      structuredPayload: {
        kind: 'action_confirmation',
        actionLabel: 'Task Started',
        details: `"${target.title}" is now In Progress.`,
        undoAvailable: true,
        undoToken: `revert-todo:${target.id}`,
      },
      executeAction: { type: 'start_task', taskId: target.id },
    };
  }

  // 2. Complete task command
  if (/^(?:finish|complete|done)\b/.test(lower)) {
    const query = lower.replace(/^(?:finish|complete|done)\s+(?:my\s+|with\s+)?(?:task\s+)?/i, '').trim();
    const matches = pending.filter(t => !query || t.title.toLowerCase().includes(query));
    if (matches.length === 0) {
      return {
        replyText: `I couldn't find an active or pending task matching "${query}".`,
        structuredPayload: null,
      };
    }
    const target = matches[0];
    return {
      replyText: `Marked "${target.title}" as Completed.`,
      structuredPayload: {
        kind: 'action_confirmation',
        actionLabel: 'Task Completed',
        details: `"${target.title}" is now Completed.`,
        undoAvailable: true,
        undoToken: `reopen:${target.id}`,
      },
      executeAction: { type: 'complete_task', taskId: target.id },
    };
  }

  // 3. Preference detection
  if (lower.includes('i prefer studying') || lower.includes('prefer working')) {
    return {
      replyText: 'I noticed a study preference. Would you like me to save this for future schedules?',
      structuredPayload: {
        kind: 'preference_proposal',
        proposalId: `local-pref-${Date.now()}`,
        status: 'pending',
        summary: text,
        updates: {
          studyPreferencesNotes: text,
          preferredWorkingTimes: {
            morning: lower.includes('morning'),
            afternoon: lower.includes('afternoon'),
            evening: lower.includes('evening') || lower.includes('night'),
          },
        },
      },
    };
  }

  // 4. Smart Scheduling
  if (
    lower.includes('plan my day') ||
    lower.includes('schedule') ||
    lower.includes('i am free') ||
    lower.includes("i'm free")
  ) {
    const targetDateStr = parseNaturalDate(lower, now) || getLocalDateString(now);
    const window = parseTimeWindow(lower);
    const plan = generateDeterministicSchedule({
      tasks,
      existingBlocks: scheduleBlocks,
      preferences,
      targetDateStr,
      windowStartHm: window?.startHm,
      windowEndHm: window?.endHm,
      now,
    });

    return {
      replyText: `Here is a conflict-free schedule proposal for ${targetDateStr}. Review and approve to save it to your calendar.`,
      structuredPayload: {
        kind: 'schedule_proposal',
        proposalId: `local-sched-${Date.now()}`,
        status: 'pending',
        blocks: plan.blocks,
        unscheduledTaskTitles: plan.unscheduledTaskTitles,
        explanation: plan.explanation,
      },
    };
  }

  // 5. Natural-language task creation (checked before general prioritisation so "high-priority" isn't misrouted)
  if (
    /^(?:add|create|make|remind me)\b/.test(lower) &&
    !lower.includes('create tasks from my goals')
  ) {
    const title = extractTaskTitle(text);
    const priority = parsePriority(lower);
    const dueDate = parseNaturalDate(lower, now);
    const estimatedMinutes = parseDurationMinutes(lower) || 45;

    return {
      replyText: 'I extracted the task details below. Edit any field if needed and approve to save.',
      structuredPayload: {
        kind: 'task_proposals',
        proposalId: `local-task-${Date.now()}`,
        status: 'pending',
        tasks: [
          {
            tempId: `draft-${Date.now()}`,
            title,
            description: '',
            priority,
            dueDate,
            estimatedMinutes,
            category: lower.includes('assignment') ? 'Assignment' : lower.includes('study') ? 'Study' : 'General',
            selected: true,
          },
        ],
        isBreakdown: false,
      },
    };
  }

  // 6. Prioritisation / What should I prioritise
  if (
    lower.includes('prioritise') ||
    lower.includes('prioritize') ||
    lower.includes('what should i do') ||
    lower.includes('analyse my pending')
  ) {
    const recs = computePriorityRecommendations(tasks, goals, now);
    if (recs.length > 0) {
      return {
        replyText: `I analysed your ${pending.length} pending tasks and found ${recs.length} priority adjustment(s) based on deadlines and active goals.`,
        structuredPayload: {
          kind: 'priority_recommendations',
          proposalId: `local-prio-${Date.now()}`,
          status: 'pending',
          recommendations: recs,
        },
      };
    }
    const top = pending.slice(0, 3).map((t, i) => `${i + 1}. ${t.title} (${t.priority})`).join('\n');
    return {
      replyText: pending.length > 0
        ? `Your current priorities look well-aligned. Top pending tasks:\n${top}`
        : 'You have no pending tasks right now. Add a task or goal to get started.',
      structuredPayload: null,
    };
  }

  // 6. Productivity review / reports
  if (lower.includes('productivity') || lower.includes('report') || lower.includes('review')) {
    const metrics = computeProductivityMetrics(tasks, goals, sessions, now);
    const highlights: string[] = [
      `${metrics.completedTasks} of ${metrics.totalTasks} tasks completed (${metrics.completionRate}%).`,
      `${metrics.completedThisWeek} task(s) completed in the last 7 days.`,
    ];
    if (metrics.overdueTasks > 0) {
      highlights.push(`${metrics.overdueTasks} task(s) are currently overdue.`);
    }
    if (metrics.postponedTaskTitles.length > 0) {
      highlights.push(`Consider breaking down long-pending task: "${metrics.postponedTaskTitles[0]}".`);
    }

    const report: CopilotReport = {
      id: `rep-${Date.now()}`,
      reportType: lower.includes('weekly') ? 'weekly' : 'daily',
      periodStart: getLocalDateString(new Date(now.getTime() - 6 * 86400000)),
      periodEnd: getLocalDateString(now),
      metrics,
      summary: `Completion rate is ${metrics.completionRate}% with ${metrics.pendingTasks} pending tasks.`,
      recommendations: highlights,
      createdAt: now.toISOString(),
    };

    return {
      replyText: 'Here is your data-backed productivity summary based on your actual task history.',
      structuredPayload: {
        kind: 'productivity_insight',
        metrics,
        highlights,
        report,
      },
    };
  }

  // 7. Task breakdown / goal decomposition / exam prep / academic overload
  if (
    lower.includes('break down') ||
    lower.includes('breakdown') ||
    lower.includes('build a') ||
    lower.includes('exam') ||
    lower.includes('overload') ||
    lower.includes('postpon') ||
    lower.includes('create tasks from my goals')
  ) {
    const drafts =
      lower.includes('create tasks from my goals') && goals.length > 0
        ? goals.slice(0, 4).map((g, idx) => ({
            tempId: `goal-task-${idx}-${Date.now()}`,
            title: `Work on: ${g.title}`,
            description: g.description || 'Action step toward active goal',
            priority: 'high' as TaskPriority,
            dueDate: g.targetDate || null,
            estimatedMinutes: 45,
            goalId: g.id,
            projectId: g.projectId || null,
            selected: true,
          }))
        : buildBreakdownDrafts(text, now);

    const isProblem = lower.includes('exam') || lower.includes('overload') || lower.includes('postpon');
    return {
      replyText: isProblem
        ? `I hear you—when multiple deadlines compete, starting with a small, concrete sequence helps most. You currently have ${pending.length} pending task(s) and ${projects.length} project(s). Here is a manageable breakdown you can edit and approve:`
        : 'Here is a step-by-step breakdown. You can edit, uncheck, or approve the tasks below:',
      structuredPayload: {
        kind: 'task_proposals',
        proposalId: `local-bd-${Date.now()}`,
        status: 'pending',
        tasks: drafts,
        isBreakdown: true,
      },
    };
  }

  // Default contextual guidance
  return {
    replyText:
      `You currently have ${pending.length} pending task(s) across ${projects.length} project(s) and ${goals.filter(g => g.status === 'active').length} active goal(s). ` +
      `Ask me to plan your day, break down a project, prioritise tasks, or create/start/complete a task.`,
    structuredPayload: null,
  };
};
