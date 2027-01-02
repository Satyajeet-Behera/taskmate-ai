import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { Type, type FunctionDeclaration } from 'npm:@google/genai';
import {
  generateDeterministicSchedule,
  getLocalDateStr,
  isTaskOverdue,
} from './planning.ts';
import type { UserCopilotContext } from './contextBuilder.ts';

export const COPILOT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_today_tasks',
    description: 'Get the student tasks due today or currently in progress.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'list_user_tasks',
    description: 'List pending tasks optionally filtered by priority or category.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        priority: { type: Type.STRING, description: 'Optional: critical, high, medium, low' },
        category: { type: Type.STRING, description: 'Optional category name' },
      },
    },
  },
  {
    name: 'get_projects_and_goals',
    description: 'Retrieve the student active projects and goals.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'get_productivity_summary',
    description: 'Get verified numerical productivity metrics from the database.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'start_task',
    description: 'Start a specific existing task by matching its title or ID, marking it in_progress and starting its timer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskQuery: { type: Type.STRING, description: 'Task ID or title substring to start' },
      },
      required: ['taskQuery'],
    },
  },
  {
    name: 'complete_task',
    description: 'Mark a specific existing task as completed and stop any active session timer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskQuery: { type: Type.STRING, description: 'Task ID or title substring to complete' },
      },
      required: ['taskQuery'],
    },
  },
  {
    name: 'propose_create_tasks',
    description: 'Propose one or more new tasks or a structured goal/project breakdown for user approval before saving.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        isBreakdown: { type: Type.BOOLEAN, description: 'True if decomposing a larger goal or project' },
        tasks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              priority: { type: Type.STRING, description: 'critical | high | medium | low' },
              dueDate: { type: Type.STRING, description: 'Optional YYYY-MM-DD' },
              estimatedMinutes: { type: Type.NUMBER },
              category: { type: Type.STRING },
              projectId: { type: Type.STRING },
              goalId: { type: Type.STRING },
            },
            required: ['title', 'priority'],
          },
        },
      },
      required: ['tasks'],
    },
  },
  {
    name: 'propose_schedule',
    description: 'Generate a deterministic, conflict-free schedule preview for a date and time window.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetDate: { type: Type.STRING, description: 'YYYY-MM-DD date to schedule' },
        windowStartHm: { type: Type.STRING, description: 'Start time HH:mm (24h)' },
        windowEndHm: { type: Type.STRING, description: 'End time HH:mm (24h)' },
        taskIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional list of specific task IDs to schedule',
        },
      },
      required: ['targetDate'],
    },
  },
  {
    name: 'propose_save_preference',
    description: 'Propose saving a persistent study or scheduling preference mentioned by the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING, description: 'Short summary of the preference to save' },
        preferredStudyDuration: { type: Type.NUMBER },
        preferredBreakDuration: { type: Type.NUMBER },
        studyPreferencesNotes: { type: Type.STRING },
      },
      required: ['summary'],
    },
  },
];

export interface ToolExecutionOutcome {
  result: Record<string, unknown>;
  structuredPayload?: Record<string, unknown>;
}

const VALID_PRIORITIES = new Set(['critical', 'high', 'medium', 'low']);

export async function executeAllowlistedTool(params: {
  name: string;
  args: Record<string, unknown>;
  supabase: SupabaseClient;
  userId: string;
  conversationId: string;
  context: UserCopilotContext;
}): Promise<ToolExecutionOutcome> {
  const { name, args, supabase, userId, conversationId, context } = params;
  const todayStr = getLocalDateStr();

  switch (name) {
    case 'get_today_tasks': {
      const todayTasks = context.pendingTasks.filter(
        t => t.due_date === todayStr || t.status === 'in_progress'
      );
      return { result: { tasks: todayTasks } };
    }

    case 'list_user_tasks': {
      let list = context.pendingTasks;
      if (typeof args.priority === 'string' && VALID_PRIORITIES.has(args.priority)) {
        list = list.filter(t => t.priority === args.priority);
      }
      if (typeof args.category === 'string' && args.category.trim()) {
        const cat = args.category.trim().toLowerCase();
        list = list.filter(t => t.category.toLowerCase() === cat);
      }
      return { result: { tasks: list.slice(0, 25) } };
    }

    case 'get_projects_and_goals': {
      return { result: { projects: context.projects, goals: context.goals } };
    }

    case 'get_productivity_summary': {
      const overdueCount = context.pendingTasks.filter(t => isTaskOverdue(t)).length;
      return {
        result: {
          pendingCount: context.pendingTasks.length,
          overdueCount,
          completedLast7Days: context.recentCompletedCount,
          dailyTarget: context.profile.daily_target,
        },
      };
    }

    case 'start_task': {
      const query = String(args.taskQuery || '').trim().toLowerCase();
      if (!query) return { result: { error: 'Missing taskQuery' } };

      const matches = context.pendingTasks.filter(
        t => t.id === query || t.title.toLowerCase().includes(query)
      );
      if (matches.length === 0) {
        return { result: { found: false, message: `No pending task matched "${args.taskQuery}".` } };
      }
      if (matches.length > 1) {
        return {
          result: {
            ambiguous: true,
            matches: matches.slice(0, 5).map(m => ({ id: m.id, title: m.title })),
          },
        };
      }

      const target = matches[0];
      const alreadyRunning = context.pendingTasks.find(
        t => t.status === 'in_progress' && t.id !== target.id
      );
      if (alreadyRunning) {
        return {
          result: {
            conflictRunningTask: { id: alreadyRunning.id, title: alreadyRunning.title },
            targetTask: { id: target.id, title: target.title },
            message: `Task "${alreadyRunning.title}" is already in progress. Ask if the student wants to switch.`,
          },
        };
      }

      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from('tasks')
        .update({ status: 'in_progress', started_time: nowIso })
        .eq('id', target.id)
        .eq('user_id', userId);
      if (error) return { result: { error: error.message } };

      await supabase.from('task_sessions').insert({
        user_id: userId,
        task_id: target.id,
        started_at: nowIso,
        status: 'active',
      });

      return {
        result: { started: true, taskId: target.id, title: target.title },
        structuredPayload: {
          kind: 'action_confirmation',
          actionLabel: 'Task Started',
          details: `"${target.title}" is now In Progress and timing.`,
          undoAvailable: true,
          undoToken: `revert-todo:${target.id}`,
        },
      };
    }

    case 'complete_task': {
      const query = String(args.taskQuery || '').trim().toLowerCase();
      if (!query) return { result: { error: 'Missing taskQuery' } };

      const matches = context.pendingTasks.filter(
        t => t.id === query || t.title.toLowerCase().includes(query)
      );
      if (matches.length === 0) {
        return { result: { found: false, message: `No pending task matched "${args.taskQuery}".` } };
      }
      if (matches.length > 1) {
        return {
          result: {
            ambiguous: true,
            matches: matches.slice(0, 5).map(m => ({ id: m.id, title: m.title })),
          },
        };
      }

      const target = matches[0];
      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from('tasks')
        .update({ status: 'completed', completed_time: nowIso })
        .eq('id', target.id)
        .eq('user_id', userId);
      if (error) return { result: { error: error.message } };

      const durationMin = target.started_time
        ? Math.max(1, Math.round((Date.now() - new Date(target.started_time).getTime()) / 60000))
        : null;

      await supabase
        .from('task_sessions')
        .update({ ended_at: nowIso, duration_minutes: durationMin, status: 'completed' })
        .eq('task_id', target.id)
        .eq('user_id', userId)
        .eq('status', 'active');

      return {
        result: { completed: true, taskId: target.id, title: target.title, durationMinutes: durationMin },
        structuredPayload: {
          kind: 'action_confirmation',
          actionLabel: 'Task Completed',
          details: durationMin
            ? `"${target.title}" marked Completed (${durationMin}m logged).`
            : `"${target.title}" marked Completed.`,
          undoAvailable: true,
          undoToken: `reopen:${target.id}`,
        },
      };
    }

    case 'propose_create_tasks': {
      const rawTasks = Array.isArray(args.tasks) ? args.tasks : [];
      const sanitized = rawTasks.slice(0, 12).map((item: Record<string, unknown>, idx: number) => ({
        tempId: `draft-${Date.now()}-${idx}`,
        title: String(item.title || 'Untitled Task').slice(0, 160),
        description: String(item.description || ''),
        priority: VALID_PRIORITIES.has(String(item.priority)) ? String(item.priority) : 'medium',
        dueDate: typeof item.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate)
          ? item.dueDate
          : null,
        estimatedMinutes:
          typeof item.estimatedMinutes === 'number' && item.estimatedMinutes > 0
            ? Math.min(480, Math.round(item.estimatedMinutes))
            : 45,
        category: typeof item.category === 'string' ? item.category : 'General',
        projectId: typeof item.projectId === 'string' ? item.projectId : null,
        goalId: typeof item.goalId === 'string' ? item.goalId : null,
        selected: true,
      }));

      const idempotencyKey = `tasks-${conversationId}-${Date.now()}`;
      const { data: prop, error } = await supabase
        .from('copilot_action_proposals')
        .insert({
          user_id: userId,
          conversation_id: conversationId,
          action_type: 'create_tasks',
          validated_payload: { tasks: sanitized },
          idempotency_key: idempotencyKey,
          status: 'pending',
        })
        .select('id')
        .single();

      if (error || !prop) {
        return { result: { error: error?.message || 'Failed to save proposal' } };
      }

      return {
        result: { proposalId: prop.id, count: sanitized.length },
        structuredPayload: {
          kind: 'task_proposals',
          proposalId: prop.id,
          status: 'pending',
          tasks: sanitized,
          isBreakdown: Boolean(args.isBreakdown),
        },
      };
    }

    case 'propose_schedule': {
      const targetDate =
        typeof args.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.targetDate)
          ? args.targetDate
          : todayStr;
      const windowStartHm = typeof args.windowStartHm === 'string' ? args.windowStartHm : '09:00';
      const windowEndHm = typeof args.windowEndHm === 'string' ? args.windowEndHm : '21:00';
      const taskIds = Array.isArray(args.taskIds) ? args.taskIds.map(String) : undefined;

      const plan = generateDeterministicSchedule({
        tasks: context.pendingTasks,
        existingBlocks: context.upcomingSchedule,
        preferences: context.preferences,
        targetDateStr: targetDate,
        windowStartHm,
        windowEndHm,
        taskIdsFilter: taskIds,
      });

      const idempotencyKey = `schedule-${conversationId}-${Date.now()}`;
      const { data: prop, error } = await supabase
        .from('copilot_action_proposals')
        .insert({
          user_id: userId,
          conversation_id: conversationId,
          action_type: 'create_schedule',
          validated_payload: { blocks: plan.blocks },
          idempotency_key: idempotencyKey,
          status: 'pending',
        })
        .select('id')
        .single();

      if (error || !prop) {
        return { result: { error: error?.message || 'Failed to save schedule proposal' } };
      }

      return {
        result: {
          proposalId: prop.id,
          scheduledCount: plan.blocks.length,
          unscheduledCount: plan.unscheduledTaskTitles.length,
        },
        structuredPayload: {
          kind: 'schedule_proposal',
          proposalId: prop.id,
          status: 'pending',
          blocks: plan.blocks,
          unscheduledTaskTitles: plan.unscheduledTaskTitles,
          explanation: plan.explanation,
        },
      };
    }

    case 'propose_save_preference': {
      const updates: Record<string, unknown> = {};
      if (typeof args.preferredStudyDuration === 'number') {
        updates.preferred_study_duration = Math.min(240, Math.max(15, Math.round(args.preferredStudyDuration)));
      }
      if (typeof args.preferredBreakDuration === 'number') {
        updates.preferred_break_duration = Math.min(60, Math.max(5, Math.round(args.preferredBreakDuration)));
      }
      if (typeof args.studyPreferencesNotes === 'string') {
        updates.study_preferences_notes = args.studyPreferencesNotes.slice(0, 500);
      }

      const idempotencyKey = `pref-${conversationId}-${Date.now()}`;
      const { data: prop, error } = await supabase
        .from('copilot_action_proposals')
        .insert({
          user_id: userId,
          conversation_id: conversationId,
          action_type: 'save_preference',
          validated_payload: updates,
          idempotency_key: idempotencyKey,
          status: 'pending',
        })
        .select('id')
        .single();

      if (error || !prop) {
        return { result: { error: error?.message || 'Failed to save preference proposal' } };
      }

      return {
        result: { proposalId: prop.id },
        structuredPayload: {
          kind: 'preference_proposal',
          proposalId: prop.id,
          status: 'pending',
          summary: String(args.summary || 'Save study preference'),
          updates: {
            preferredStudyDuration: updates.preferred_study_duration as number | undefined,
            preferredBreakDuration: updates.preferred_break_duration as number | undefined,
            studyPreferencesNotes: updates.study_preferences_notes as string | undefined,
          },
        },
      };
    }

    default:
      return { result: { error: `Unknown or unauthorized tool: ${name}` } };
  }
}
