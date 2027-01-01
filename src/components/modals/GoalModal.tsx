import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import type { Goal, GoalStatus, GoalTimeframe } from '../../types';
import { validateGoalInput } from '../../utils/validation';

interface GoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingGoal?: Goal | null;
}

export const GoalModal: React.FC<GoalModalProps> = ({
  isOpen,
  onClose,
  editingGoal = null,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingGoal ? 'Edit Goal' : 'Create Goal'}
      subtitle="Set a clear outcome and link tasks to track real progress."
      size="md"
    >
      {isOpen && (
        <GoalModalForm
          key={editingGoal?.id ?? 'new-goal'}
          onClose={onClose}
          editingGoal={editingGoal}
        />
      )}
    </Modal>
  );
};

const GoalModalForm: React.FC<Omit<GoalModalProps, 'isOpen'>> = ({
  onClose,
  editingGoal = null,
}) => {
  const { projects, createGoal, updateGoal } = useApp();
  const [title, setTitle] = useState(editingGoal?.title ?? '');
  const [description, setDescription] = useState(editingGoal?.description ?? '');
  const [timeframe, setTimeframe] = useState<GoalTimeframe>(editingGoal?.timeframe ?? 'weekly');
  const [targetDate, setTargetDate] = useState(editingGoal?.targetDate ?? '');
  const [status, setStatus] = useState<GoalStatus>(editingGoal?.status ?? 'active');
  const [projectId, setProjectId] = useState(editingGoal?.projectId ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateGoalInput({ title });
    if (!validation.valid) {
      setError(validation.errors.title || 'Invalid goal title');
      return;
    }

    setSaving(true);
    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id, {
          title: title.trim(),
          description: description.trim(),
          timeframe,
          targetDate: targetDate || null,
          status,
          projectId: projectId || null,
        });
      } else {
        await createGoal({
          title: title.trim(),
          description: description.trim(),
          timeframe,
          targetDate: targetDate || null,
          status,
          projectId: projectId || null,
        });
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
            Goal Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. Master Organic Chemistry Chapters 1–4"
            className="w-full glass-input text-sm"
            autoFocus
          />
          {error && <p className="text-xs text-red-500 font-medium">{error}</p>}
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does achieving this goal look like?"
            className="w-full glass-input text-sm resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Timeframe</label>
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as GoalTimeframe)}
              className="w-full glass-input text-sm"
            >
              <option value="daily">Daily Goal</option>
              <option value="weekly">Weekly Goal</option>
              <option value="monthly">Monthly Goal</option>
              <option value="long_term">Long-Term Goal</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Target Date</label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full glass-input text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalStatus)}
              className="w-full glass-input text-sm"
            >
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Linked Project</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full glass-input text-sm"
            >
              <option value="">None</option>
              {projects.filter(p => p.status !== 'archived' || p.id === projectId).map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-200/50 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-dark-800 hover:bg-neutral-200 dark:hover:bg-dark-750 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-500 disabled:opacity-60 shadow-sm cursor-pointer"
          >
            {saving ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
          </button>
        </div>
      </form>
  );
};
