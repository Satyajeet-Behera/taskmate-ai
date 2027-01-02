import React, { useState } from 'react';
import type {
  CopilotPreferences,
  CopilotStructuredPayload,
  PriorityRecommendation,
  ProposedScheduleBlockDraft,
  ProposedTaskDraft,
  TaskPriority,
} from '../../types';
import { PriorityBadge } from '../ui/Badge';
import {
  Check,
  X,
  Calendar,
  Clock,
  Sparkles,
  TrendingUp,
  RotateCcw,
  Trash2,
  Sliders,
} from 'lucide-react';
import { formatDuration } from '../../utils/dateUtils';

interface CopilotCardsProps {
  messageId: string;
  payload: CopilotStructuredPayload;
  onApproveTasks: (messageId: string, proposalId: string, drafts: ProposedTaskDraft[]) => Promise<void>;
  onApproveSchedule: (
    messageId: string,
    proposalId: string,
    blocks: ProposedScheduleBlockDraft[],
    unscheduled: string[],
    explanation: string
  ) => Promise<void>;
  onAcceptPriorities: (
    messageId: string,
    proposalId: string,
    recs: PriorityRecommendation[]
  ) => Promise<void>;
  onApprovePreference: (
    messageId: string,
    proposalId: string,
    summary: string,
    updates: Partial<CopilotPreferences>
  ) => Promise<void>;
  onReject: (messageId: string, payload: CopilotStructuredPayload) => Promise<void>;
  onUndo: (undoToken?: string) => Promise<void>;
}

const formatBlockTime = (iso: string) => {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
};

export const CopilotCards: React.FC<CopilotCardsProps> = ({
  messageId,
  payload,
  onApproveTasks,
  onApproveSchedule,
  onAcceptPriorities,
  onApprovePreference,
  onReject,
  onUndo,
}) => {
  const [busy, setBusy] = useState(false);

  if (payload.kind === 'task_proposals') {
    return (
      <TaskProposalsCard
        payload={payload}
        busy={busy}
        onApprove={async drafts => {
          setBusy(true);
          try {
            await onApproveTasks(messageId, payload.proposalId, drafts);
          } finally {
            setBusy(false);
          }
        }}
        onReject={async () => {
          setBusy(true);
          try {
            await onReject(messageId, payload);
          } finally {
            setBusy(false);
          }
        }}
      />
    );
  }

  if (payload.kind === 'schedule_proposal') {
    const isPending = payload.status === 'pending';
    return (
      <div className="mt-2.5 rounded-2xl border border-brand-500/25 bg-white/95 dark:bg-dark-900/90 p-3.5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-600 dark:text-brand-400 flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" /> Schedule Preview
          </span>
          <span className="text-[10px] font-bold uppercase text-neutral-400">{payload.status}</span>
        </div>

        <p className="text-xs text-neutral-600 dark:text-neutral-300">{payload.explanation}</p>

        <div className="space-y-1.5 max-h-52 overflow-y-auto">
          {payload.blocks.map(block => (
            <div
              key={block.tempId}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-neutral-100/80 dark:bg-dark-850/80 text-xs"
            >
              <div className="min-w-0">
                <p className="font-bold text-neutral-800 dark:text-neutral-100 truncate">
                  {block.title}
                </p>
                <p className="text-[11px] text-neutral-500">
                  {formatBlockTime(block.startAt)} – {formatBlockTime(block.endAt)}
                </p>
              </div>
              {block.priority && <PriorityBadge priority={block.priority} />}
            </div>
          ))}
        </div>

        {payload.unscheduledTaskTitles.length > 0 && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
            Could not fit: {payload.unscheduledTaskTitles.slice(0, 3).join(', ')}
          </p>
        )}

        {isPending && payload.blocks.length > 0 && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => onReject(messageId, payload)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-dark-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 cursor-pointer"
            >
              Reject
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onApproveSchedule(
                    messageId,
                    payload.proposalId,
                    payload.blocks,
                    payload.unscheduledTaskTitles,
                    payload.explanation
                  );
                } finally {
                  setBusy(false);
                }
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white flex items-center gap-1 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" /> Approve Schedule
            </button>
          </div>
        )}
      </div>
    );
  }

  if (payload.kind === 'priority_recommendations') {
    const isPending = payload.status === 'pending';
    return (
      <div className="mt-2.5 rounded-2xl border border-amber-500/25 bg-white/95 dark:bg-dark-900/90 p-3.5 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Priority Recommendations
          </span>
          <span className="text-[10px] font-bold uppercase text-neutral-400">{payload.status}</span>
        </div>

        <div className="space-y-2">
          {payload.recommendations.map(rec => (
            <div
              key={rec.taskId}
              className="p-2.5 rounded-xl bg-neutral-100/70 dark:bg-dark-850/70 space-y-1 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-neutral-800 dark:text-neutral-100 truncate">
                  {rec.taskTitle}
                </span>
                <PriorityBadge priority={rec.recommendedPriority} />
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{rec.reason}</p>
            </div>
          ))}
        </div>

        {isPending && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => onReject(messageId, payload)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-dark-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
            >
              Dismiss
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onAcceptPriorities(messageId, payload.proposalId, payload.recommendations);
                } finally {
                  setBusy(false);
                }
              }}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white cursor-pointer"
            >
              Apply Priorities
            </button>
          </div>
        )}
      </div>
    );
  }

  if (payload.kind === 'productivity_insight') {
    const m = payload.metrics;
    return (
      <div className="mt-2.5 rounded-2xl border border-emerald-500/25 bg-white/95 dark:bg-dark-900/90 p-3.5 space-y-3 shadow-sm">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
          <TrendingUp className="h-3.5 w-3.5" /> Productivity Report
        </span>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-neutral-100/70 dark:bg-dark-850/70">
            <p className="text-base font-extrabold text-neutral-900 dark:text-white">{m.completionRate}%</p>
            <p className="text-[10px] text-neutral-500">Completion</p>
          </div>
          <div className="p-2 rounded-xl bg-neutral-100/70 dark:bg-dark-850/70">
            <p className="text-base font-extrabold text-neutral-900 dark:text-white">{m.completedThisWeek}</p>
            <p className="text-[10px] text-neutral-500">Last 7d</p>
          </div>
          <div className="p-2 rounded-xl bg-neutral-100/70 dark:bg-dark-850/70">
            <p className="text-base font-extrabold text-neutral-900 dark:text-white">{m.overdueTasks}</p>
            <p className="text-[10px] text-neutral-500">Overdue</p>
          </div>
        </div>

        <ul className="space-y-1 text-xs text-neutral-600 dark:text-neutral-300 list-disc pl-4">
          {payload.highlights.map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ul>
      </div>
    );
  }

  if (payload.kind === 'preference_proposal') {
    const isPending = payload.status === 'pending';
    return (
      <div className="mt-2.5 rounded-2xl border border-brand-500/25 bg-white/95 dark:bg-dark-900/90 p-3.5 space-y-2.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-600 dark:text-brand-400 flex items-center gap-1.5">
            <Sliders className="h-3.5 w-3.5" /> Save Study Preference
          </span>
          <span className="text-[10px] font-bold uppercase text-neutral-400">{payload.status}</span>
        </div>
        <p className="text-xs text-neutral-700 dark:text-neutral-200">{payload.summary}</p>
        {isPending && (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onReject(messageId, payload)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-dark-800 text-neutral-600 dark:text-neutral-300 cursor-pointer"
            >
              Ignore
            </button>
            <button
              type="button"
              onClick={() =>
                onApprovePreference(messageId, payload.proposalId, payload.summary, payload.updates)
              }
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white cursor-pointer"
            >
              Save Preference
            </button>
          </div>
        )}
      </div>
    );
  }

  if (payload.kind === 'action_confirmation') {
    return (
      <div className="mt-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 flex items-center justify-between gap-2 text-xs">
        <div>
          <p className="font-bold text-emerald-600 dark:text-emerald-400">{payload.actionLabel}</p>
          <p className="text-[11px] text-neutral-600 dark:text-neutral-300">{payload.details}</p>
        </div>
        {payload.undoAvailable && payload.undoToken && (
          <button
            type="button"
            onClick={() => onUndo(payload.undoToken)}
            className="px-2.5 py-1 rounded-lg bg-white dark:bg-dark-850 border border-neutral-200/60 dark:border-white/10 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Undo
          </button>
        )}
      </div>
    );
  }

  return null;
};

const TaskProposalsCard: React.FC<{
  payload: Extract<CopilotStructuredPayload, { kind: 'task_proposals' }>;
  busy: boolean;
  onApprove: (drafts: ProposedTaskDraft[]) => Promise<void>;
  onReject: () => Promise<void>;
}> = ({ payload, busy, onApprove, onReject }) => {
  const [drafts, setDrafts] = useState<ProposedTaskDraft[]>(payload.tasks);
  const isPending = payload.status === 'pending';

  return (
    <div className="mt-2.5 rounded-2xl border border-brand-500/25 bg-white/95 dark:bg-dark-900/90 p-3.5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-600 dark:text-brand-400">
          {payload.isBreakdown ? 'Proposed Breakdown' : 'Proposed Task(s)'}
        </span>
        <span className="text-[10px] font-bold uppercase text-neutral-400">{payload.status}</span>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {drafts.map((draft, idx) => (
          <div
            key={draft.tempId}
            className="p-2.5 rounded-xl bg-neutral-100/75 dark:bg-dark-850/75 space-y-1.5"
          >
            <div className="flex items-center gap-2">
              {isPending && (
                <input
                  type="checkbox"
                  checked={draft.selected !== false}
                  onChange={(e) =>
                    setDrafts(prev =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, selected: e.target.checked } : item
                      )
                    )
                  }
                  aria-label={`Select ${draft.title}`}
                  className="rounded border-neutral-300"
                />
              )}
              <input
                type="text"
                value={draft.title}
                disabled={!isPending}
                onChange={(e) =>
                  setDrafts(prev =>
                    prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                  )
                }
                className="flex-1 bg-transparent text-xs font-bold text-neutral-800 dark:text-neutral-100 focus:outline-none"
              />
              {isPending && drafts.length > 1 && (
                <button
                  type="button"
                  onClick={() => setDrafts(prev => prev.filter((_, i) => i !== idx))}
                  aria-label={`Remove ${draft.title}`}
                  className="text-neutral-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
              {isPending ? (
                <select
                  value={draft.priority}
                  onChange={(e) =>
                    setDrafts(prev =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, priority: e.target.value as TaskPriority } : item
                      )
                    )
                  }
                  className="bg-white dark:bg-dark-800 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              ) : (
                <PriorityBadge priority={draft.priority} />
              )}
              {draft.dueDate && <span>Due {draft.dueDate}</span>}
              {draft.estimatedMinutes && (
                <span className="flex items-center gap-0.5">
                  <Clock className="h-3 w-3" /> {formatDuration(draft.estimatedMinutes)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {isPending && drafts.length > 0 && (
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onReject}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-dark-800 text-neutral-600 dark:text-neutral-300 flex items-center gap-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Reject
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onApprove(drafts)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white flex items-center gap-1 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" /> Approve &amp; Save
          </button>
        </div>
      )}
    </div>
  );
};
