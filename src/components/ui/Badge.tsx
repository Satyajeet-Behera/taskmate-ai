import React from 'react';
import type { TaskPriority, TaskStatus, GoalTimeframe } from '../../types';

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  critical: 'bg-red-500/12 text-red-600 dark:text-red-400 border-red-500/25',
  high: 'bg-orange-500/12 text-orange-600 dark:text-orange-400 border-orange-500/25',
  medium: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
  low: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const STATUS_STYLES: Record<TaskStatus, string> = {
  todo: 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-300 border-neutral-500/20',
  in_progress: 'bg-brand-500/12 text-brand-600 dark:text-brand-400 border-brand-500/25',
  completed: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  completed: 'Completed',
};

const TIMEFRAME_LABELS: Record<GoalTimeframe, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  long_term: 'Long-term',
};

export const PriorityBadge: React.FC<{ priority: TaskPriority }> = ({ priority }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${PRIORITY_STYLES[priority]}`}
  >
    {PRIORITY_LABELS[priority]}
  </span>
);

export const StatusBadge: React.FC<{ status: TaskStatus }> = ({ status }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border ${STATUS_STYLES[status]}`}
  >
    {STATUS_LABELS[status]}
  </span>
);

export const TimeframeBadge: React.FC<{ timeframe: GoalTimeframe }> = ({ timeframe }) => (
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
    {TIMEFRAME_LABELS[timeframe]}
  </span>
);
