import type { TaskPriority } from './task';

export type ProposalStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'executed';

export type SchedulingStyle = 'focused' | 'balanced' | 'flexible';

export interface AvailabilityWindow {
  day: 'everyday' | 'weekday' | 'weekend' | string;
  start: string; // HH:mm
  end: string;   // HH:mm
}

export interface CopilotPreferences {
  timezone: string;
  preferredStudyDuration: number;
  preferredBreakDuration: number;
  availabilityWindows: AvailabilityWindow[];
  preferredWorkingTimes: {
    morning: boolean;
    afternoon: boolean;
    evening: boolean;
  };
  preferredSchedulingStyle: SchedulingStyle;
  studyPreferencesNotes: string;
  updatedAt?: string;
}

export type ScheduleBlockStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';

export interface ScheduleBlock {
  id: string;
  userId?: string;
  taskId?: string | null;
  title: string;
  startAt: string; // ISO
  endAt: string;   // ISO
  status: ScheduleBlockStatus;
  source: 'copilot' | 'manual';
  createdAt?: string;
  updatedAt?: string;
}

export interface TaskSession {
  id: string;
  taskId: string;
  startedAt: string;
  endedAt?: string;
  durationMinutes?: number;
  status: 'active' | 'completed' | 'interrupted';
}

export interface ProposedTaskDraft {
  tempId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate?: string | null;
  dueTime?: string | null;
  estimatedMinutes?: number | null;
  category?: string;
  projectId?: string | null;
  goalId?: string | null;
  selected?: boolean;
  dependencies?: string[];
}

export interface ProposedScheduleBlockDraft {
  tempId: string;
  taskId?: string | null;
  title: string;
  startAt: string; // ISO
  endAt: string;   // ISO
  priority?: TaskPriority;
  conflict?: string | null;
}

export interface PriorityRecommendation {
  taskId: string;
  taskTitle: string;
  currentPriority: TaskPriority;
  recommendedPriority: TaskPriority;
  reason: string;
  dueDate?: string | null;
}

export interface ProductivityMetrics {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  completionRate: number;
  completedThisWeek: number;
  completedLastWeek: number | null;
  averageActualMinutes: number | null;
  averageEstimatedMinutes: number | null;
  postponedTaskTitles: string[];
  activeGoalsCount: number;
  averageGoalProgress: number;
}

export interface CopilotReport {
  id: string;
  reportType: 'daily' | 'weekly';
  periodStart: string;
  periodEnd: string;
  metrics: ProductivityMetrics;
  summary: string;
  recommendations: string[];
  createdAt: string;
}

export type CopilotStructuredPayload =
  | {
      kind: 'task_proposals';
      proposalId: string;
      status: ProposalStatus;
      tasks: ProposedTaskDraft[];
      isBreakdown?: boolean;
    }
  | {
      kind: 'schedule_proposal';
      proposalId: string;
      status: ProposalStatus;
      blocks: ProposedScheduleBlockDraft[];
      unscheduledTaskTitles: string[];
      explanation: string;
    }
  | {
      kind: 'priority_recommendations';
      proposalId: string;
      status: ProposalStatus;
      recommendations: PriorityRecommendation[];
    }
  | {
      kind: 'productivity_insight';
      metrics: ProductivityMetrics;
      highlights: string[];
      report?: CopilotReport;
    }
  | {
      kind: 'preference_proposal';
      proposalId: string;
      status: ProposalStatus;
      summary: string;
      updates: Partial<CopilotPreferences>;
    }
  | {
      kind: 'action_confirmation';
      actionLabel: string;
      details: string;
      undoAvailable?: boolean;
      undoToken?: string;
    };

export interface CopilotMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  structuredPayload?: CopilotStructuredPayload | null;
  createdAt: string;
}

export interface CopilotConversation {
  id: string;
  title: string;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}
