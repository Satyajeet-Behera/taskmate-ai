import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import type { Project, ProjectStatus } from '../../types';
import { validateProjectInput } from '../../utils/validation';

interface ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingProject?: Project | null;
}

const PROJECT_COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#ef4444'];

export const ProjectModal: React.FC<ProjectModalProps> = ({
  isOpen,
  onClose,
  editingProject = null,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingProject ? 'Edit Project' : 'Create Project'}
      subtitle="Group related coursework, research, or personal initiatives."
      size="md"
    >
      {isOpen && (
        <ProjectModalForm
          key={editingProject?.id ?? 'new-project'}
          onClose={onClose}
          editingProject={editingProject}
        />
      )}
    </Modal>
  );
};

const ProjectModalForm: React.FC<Omit<ProjectModalProps, 'isOpen'>> = ({
  onClose,
  editingProject = null,
}) => {
  const { createProject, updateProject } = useApp();
  const [name, setName] = useState(editingProject?.name ?? '');
  const [description, setDescription] = useState(editingProject?.description ?? '');
  const [color, setColor] = useState(editingProject?.color ?? PROJECT_COLORS[0]);
  const [status, setStatus] = useState<ProjectStatus>(editingProject?.status ?? 'active');
  const [deadline, setDeadline] = useState(editingProject?.deadline ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateProjectInput({ name });
    if (!validation.valid) {
      setError(validation.errors.name || 'Invalid project name');
      return;
    }

    setSaving(true);
    try {
      if (editingProject) {
        await updateProject(editingProject.id, {
          name: name.trim(),
          description: description.trim(),
          color,
          status,
          deadline: deadline || null,
        });
      } else {
        await createProject({
          name: name.trim(),
          description: description.trim(),
          color,
          status,
          deadline: deadline || null,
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
            Project Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g. CS 301 Capstone"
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
            placeholder="Key deliverables, course scope, or milestones..."
            className="w-full glass-input text-sm resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Deadline</label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full glass-input text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full glass-input text-sm"
            >
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-neutral-600 dark:text-neutral-300">Color Tag</label>
          <div className="flex items-center gap-2.5">
            {PROJECT_COLORS.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Select color ${c}`}
                className={`h-7 w-7 rounded-full transition-transform cursor-pointer ${
                  color === c ? 'ring-2 ring-offset-2 ring-brand-500 scale-110 dark:ring-offset-dark-900' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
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
            {saving ? 'Saving...' : editingProject ? 'Save Changes' : 'Create Project'}
          </button>
        </div>
      </form>
  );
};
