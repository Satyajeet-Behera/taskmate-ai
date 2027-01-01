import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import type { Subtask, Task, TaskInput, TaskPriority, TaskStatus } from '../../types';
import { validateTaskInput } from '../../utils/validation';
import { Plus, Trash2, CheckSquare, Square } from 'lucide-react';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTask?: Task | null;
  defaultProjectId?: string | null;
  defaultGoalId?: string | null;
  defaultStatus?: TaskStatus;
}

const CATEGORIES = ['General', 'Study', 'Assignment', 'Exam Prep', 'Project', 'Personal', 'Reading'];

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  editingTask = null,
  defaultProjectId = null,
  defaultGoalId = null,
  defaultStatus = 'todo',
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingTask ? 'Edit Task' : 'Create New Task'}
      subtitle="Organize your work with priorities, deadlines, and project links."
      size="lg"
    >
      {isOpen && (
        <TaskModalForm
          key={editingTask?.id ?? `new-${defaultProjectId ?? ''}-${defaultGoalId ?? ''}-${defaultStatus}`}
          onClose={onClose}
          editingTask={editingTask}
          defaultProjectId={defaultProjectId}
          defaultGoalId={defaultGoalId}
          defaultStatus={defaultStatus}
        />
      )}
    </Modal>
  );
};

const TaskModalForm: React.FC<Omit<TaskModalProps, 'isOpen'>> = ({
  onClose,
  editingTask = null,
  defaultProjectId = null,
  defaultGoalId = null,
  defaultStatus = 'todo',
}) => {
  const { projects, goals, createTask, updateTask } = useApp();

  const [title, setTitle] = useState(editingTask?.title ?? '');
  const [description, setDescription] = useState(editingTask?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(editingTask?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(editingTask?.status ?? defaultStatus);
  const [dueDate, setDueDate] = useState(editingTask?.dueDate ?? '');
  const [dueTime, setDueTime] = useState(editingTask?.dueTime ?? '');
  const [estimatedMinutes, setEstimatedMinutes] = useState(
    editingTask?.estimatedMinutes ? String(editingTask.estimatedMinutes) : ''
  );
  const [category, setCategory] = useState(editingTask?.category ?? 'General');
  const [tagsInput, setTagsInput] = useState(editingTask ? editingTask.tags.join(', ') : '');
  const [projectId, setProjectId] = useState<string>(editingTask?.projectId ?? defaultProjectId ?? '');
  const [goalId, setGoalId] = useState<string>(editingTask?.goalId ?? defaultGoalId ?? '');
  const [subtasks, setSubtasks] = useState<Subtask[]>(editingTask?.subtasks ?? []);
  const [newSubtask, setNewSubtask] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks(prev => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: newSubtask.trim(), completed: false },
    ]);
    setNewSubtask('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const estNum = estimatedMinutes.trim() ? Number(estimatedMinutes) : null;
    const validation = validateTaskInput({ title, estimatedMinutes: estNum });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const tags = tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    const payload: TaskInput = {
      title: title.trim(),
      description: description.trim(),
      priority,
      status,
      dueDate: dueDate || null,
      dueTime: dueTime || null,
      estimatedMinutes: estNum,
      category,
      tags,
      subtasks,
      projectId: projectId || null,
      goalId: goalId || null,
    };

    setSaving(true);
    try {
      if (editingTask) {
        await updateTask(editingTask.id, payload);
      } else {
        await createTask(payload);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
            Task Title <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors(prev => ({ ...prev, title: '' }));
            }}
            placeholder="e.g. Complete Linear Algebra Problem Set 4"
            className="w-full glass-input text-sm"
            autoFocus
          />
          {errors.title && <p className="text-xs text-red-500 font-medium">{errors.title}</p>}
        </div>

        {/* Description */}
        <div className="space-y-1">
          <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes, chapters to review, or acceptance criteria..."
            className="w-full glass-input text-sm resize-none"
          />
        </div>

        {/* Priority & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full glass-input text-sm"
            >
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full glass-input text-sm"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        {/* Due Date, Due Time, Estimated Minutes */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full glass-input text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Due Time</label>
            <input
              type="time"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
              className="w-full glass-input text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Est. Duration (min)</label>
            <input
              type="number"
              min={1}
              max={1440}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              placeholder="e.g. 45"
              className="w-full glass-input text-sm"
            />
            {errors.estimatedMinutes && (
              <p className="text-xs text-red-500 font-medium">{errors.estimatedMinutes}</p>
            )}
          </div>
        </div>

        {/* Category & Tags */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full glass-input text-sm"
            >
              {CATEGORIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
              Tags <span className="font-normal text-neutral-400">(comma separated)</span>
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="math, week-4, graded"
              className="w-full glass-input text-sm"
            />
          </div>
        </div>

        {/* Project & Goal Links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Project</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full glass-input text-sm"
            >
              <option value="">None</option>
              {projects
                .filter(p => p.status !== 'archived' || p.id === projectId)
                .map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Goal</label>
            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="w-full glass-input text-sm"
            >
              <option value="">None</option>
              {goals.map(g => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Subtasks */}
        <div className="space-y-2 pt-1">
          <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Subtasks</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
              placeholder="Add a step..."
              className="flex-1 glass-input text-xs py-2"
            />
            <button
              type="button"
              onClick={handleAddSubtask}
              className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-dark-800 hover:bg-neutral-200 dark:hover:bg-dark-750 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>

          {subtasks.length > 0 && (
            <div className="space-y-1.5 max-h-32 overflow-y-auto pt-1">
              {subtasks.map(st => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-neutral-100/60 dark:bg-dark-850/60"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks(prev =>
                        prev.map(item => (item.id === st.id ? { ...item, completed: !item.completed } : item))
                      )
                    }
                    className="flex items-center gap-2 text-xs text-left flex-1 cursor-pointer"
                  >
                    {st.completed ? (
                      <CheckSquare className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                    ) : (
                      <Square className="h-4 w-4 text-neutral-400 flex-shrink-0" />
                    )}
                    <span className={st.completed ? 'line-through text-neutral-400' : ''}>{st.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubtasks(prev => prev.filter(item => item.id !== st.id))}
                    aria-label="Remove subtask"
                    className="text-neutral-400 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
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
            {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
  );
};
