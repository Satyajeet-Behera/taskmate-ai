import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { Goal, Project } from '../../types';
import { calculateProgressPercentage } from '../../utils/taskUtils';
import { formatDueDateLabel } from '../../utils/dateUtils';
import { TimeframeBadge, PriorityBadge, StatusBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ProjectModal } from '../modals/ProjectModal';
import { GoalModal } from '../modals/GoalModal';
import { TaskModal } from '../modals/TaskModal';
import {
  FolderKanban,
  Target,
  Plus,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  Calendar,
  ArrowLeft,
  CheckCircle2,
  Link2,
  Unlink,
} from 'lucide-react';

export const ProjectsGoalsView: React.FC = () => {
  const {
    projects,
    goals,
    tasks,
    selectedGoalId,
    setSelectedGoalId,
    updateProject,
    deleteProject,
    deleteGoal,
    updateTask,
    changeTaskStatus,
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'projects' | 'goals'>(
    selectedGoalId ? 'goals' : 'projects'
  );
  const [showArchivedProjects, setShowArchivedProjects] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<Goal | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskLinkTarget, setTaskLinkTarget] = useState<{ projectId?: string; goalId?: string }>({});

  const visibleProjects = useMemo(
    () => projects.filter(p => (showArchivedProjects ? true : p.status !== 'archived')),
    [projects, showArchivedProjects]
  );

  const selectedProject = projects.find(p => p.id === selectedProjectId) || null;
  const selectedGoal = goals.find(g => g.id === selectedGoalId) || null;

  // Goal Detail View
  if (selectedGoal) {
    const linkedTasks = tasks.filter(t => t.goalId === selectedGoal.id);
    const unlinkedTasks = tasks.filter(t => t.goalId !== selectedGoal.id && t.status !== 'completed');
    const progress = calculateProgressPercentage(linkedTasks);
    const linkedProject = selectedGoal.projectId
      ? projects.find(p => p.id === selectedGoal.projectId)
      : null;

    return (
      <div className="space-y-6 overflow-y-auto h-full pr-1 pb-10">
        <button
          type="button"
          onClick={() => setSelectedGoalId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Projects & Goals
        </button>

        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <TimeframeBadge timeframe={selectedGoal.timeframe} />
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-dark-800 text-neutral-600 dark:text-neutral-300">
                  {selectedGoal.status}
                </span>
                {linkedProject && (
                  <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-400">
                    Project: {linkedProject.name}
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50">
                {selectedGoal.title}
              </h2>
              {selectedGoal.description && (
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  {selectedGoal.description}
                </p>
              )}
              {selectedGoal.targetDate && (
                <p className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" /> Target: {formatDueDateLabel(selectedGoal.targetDate)}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingGoal(selectedGoal);
                  setGoalModalOpen(true);
                }}
                className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-dark-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  setTaskLinkTarget({ goalId: selectedGoal.id, projectId: selectedGoal.projectId || undefined });
                  setTaskModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Task
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5 pt-2">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-neutral-500 dark:text-neutral-400">
                Goal Progress ({linkedTasks.filter(t => t.status === 'completed').length} / {linkedTasks.length} tasks)
              </span>
              <span className="text-emerald-600 dark:text-emerald-400">{progress}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-neutral-200/70 dark:bg-dark-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Linked Tasks */}
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
            Linked Tasks ({linkedTasks.length})
          </h3>
          {linkedTasks.length > 0 ? (
            <div className="space-y-2">
              {linkedTasks.map(task => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/60 dark:bg-dark-900/40 border border-neutral-200/50 dark:border-white/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        changeTaskStatus(task.id, task.status === 'completed' ? 'todo' : 'completed')
                      }
                      className={`h-5 w-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 cursor-pointer ${
                        task.status === 'completed'
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-neutral-300 dark:border-neutral-600'
                      }`}
                    >
                      {task.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </button>
                    <span
                      className={`text-sm font-semibold truncate ${
                        task.status === 'completed' ? 'line-through text-neutral-400' : ''
                      }`}
                    >
                      {task.title}
                    </span>
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                  <button
                    type="button"
                    onClick={() => updateTask(task.id, { goalId: null })}
                    title="Unlink task from goal"
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-500 cursor-pointer"
                  >
                    <Unlink className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Target}
              title="No tasks linked to this goal"
              description="Create a task for this goal or link an existing task below."
              actionLabel="Add Task"
              onAction={() => {
                setTaskLinkTarget({ goalId: selectedGoal.id });
                setTaskModalOpen(true);
              }}
            />
          )}

          {unlinkedTasks.length > 0 && (
            <div className="pt-3 border-t border-neutral-200/40 dark:border-white/5 space-y-2">
              <p className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                Link Existing Task
              </p>
              <div className="flex flex-wrap gap-2">
                {unlinkedTasks.slice(0, 6).map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => updateTask(t.id, { goalId: selectedGoal.id })}
                    className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-dark-850 hover:bg-brand-500/10 hover:text-brand-600 dark:hover:text-brand-400 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Link2 className="h-3.5 w-3.5" /> {t.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <GoalModal
          isOpen={goalModalOpen}
          onClose={() => setGoalModalOpen(false)}
          editingGoal={editingGoal}
        />
        <TaskModal
          isOpen={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          defaultGoalId={taskLinkTarget.goalId}
          defaultProjectId={taskLinkTarget.projectId}
        />
      </div>
    );
  }

  // Project Detail View
  if (selectedProject) {
    const projectTasks = tasks.filter(t => t.projectId === selectedProject.id);
    const progress = calculateProgressPercentage(projectTasks);

    return (
      <div className="space-y-6 overflow-y-auto h-full pr-1 pb-10">
        <button
          type="button"
          onClick={() => setSelectedProjectId(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Projects & Goals
        </button>

        <div className="glass-card rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3.5 w-3.5 rounded-full"
                  style={{ backgroundColor: selectedProject.color }}
                />
                <h2 className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50">
                  {selectedProject.name}
                </h2>
              </div>
              {selectedProject.description && (
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  {selectedProject.description}
                </p>
              )}
              {selectedProject.deadline && (
                <p className="text-xs text-neutral-500 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" /> Deadline: {formatDueDateLabel(selectedProject.deadline)}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setTaskLinkTarget({ projectId: selectedProject.id });
                setTaskModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Project Task
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-neutral-500">Project Progress</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-neutral-200/70 dark:bg-dark-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progress}%`, backgroundColor: selectedProject.color }}
              />
            </div>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
            Project Tasks ({projectTasks.length})
          </h3>
          {projectTasks.length > 0 ? (
            <div className="space-y-2">
              {projectTasks.map(task => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/60 dark:bg-dark-900/40 border border-neutral-200/50 dark:border-white/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        changeTaskStatus(task.id, task.status === 'completed' ? 'todo' : 'completed')
                      }
                      className={`h-5 w-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 cursor-pointer ${
                        task.status === 'completed'
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-neutral-300 dark:border-neutral-600'
                      }`}
                    >
                      {task.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </button>
                    <span
                      className={`text-sm font-semibold truncate ${
                        task.status === 'completed' ? 'line-through text-neutral-400' : ''
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FolderKanban}
              title="No tasks in this project"
              description="Add a task to start tracking progress for this project."
              actionLabel="Add Project Task"
              onAction={() => {
                setTaskLinkTarget({ projectId: selectedProject.id });
                setTaskModalOpen(true);
              }}
            />
          )}
        </div>

        <TaskModal
          isOpen={taskModalOpen}
          onClose={() => setTaskModalOpen(false)}
          defaultProjectId={taskLinkTarget.projectId}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 overflow-y-auto h-full pr-1 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl lg:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight">
            Projects &amp; Goals
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Organize courses, long-term milestones, and measurable study goals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingProject(null);
              setProjectModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-dark-850 hover:bg-neutral-50 dark:hover:bg-dark-800 border border-neutral-200/70 dark:border-white/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-brand-500" /> New Project
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalModalOpen(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New Goal
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-1 rounded-2xl bg-neutral-100 dark:bg-dark-900 border border-neutral-200/50 dark:border-white/5">
          <button
            type="button"
            onClick={() => setActiveSubTab('projects')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'projects'
                ? 'bg-white dark:bg-dark-800 text-neutral-900 dark:text-white shadow-sm'
                : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" /> Projects ({visibleProjects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('goals')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'goals'
                ? 'bg-white dark:bg-dark-800 text-neutral-900 dark:text-white shadow-sm'
                : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
            }`}
          >
            <Target className="h-3.5 w-3.5" /> Goals ({goals.length})
          </button>
        </div>

        {activeSubTab === 'projects' && (
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchivedProjects}
              onChange={(e) => setShowArchivedProjects(e.target.checked)}
              className="rounded border-neutral-300"
            />
            Show archived
          </label>
        )}
      </div>

      {/* Projects Grid */}
      {activeSubTab === 'projects' ? (
        visibleProjects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleProjects.map(project => {
              const pTasks = tasks.filter(t => t.projectId === project.id);
              const progress = calculateProgressPercentage(pTasks);
              return (
                <div
                  key={project.id}
                  className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedProjectId(project.id)}
                        className="flex items-center gap-2.5 text-left group cursor-pointer"
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: project.color }}
                        />
                        <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-50 group-hover:text-brand-500 transition-colors">
                          {project.name}
                        </h3>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProject(project);
                            setProjectModalOpen(true);
                          }}
                          title="Edit project"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(project.id, {
                              status: project.status === 'archived' ? 'active' : 'archived',
                            })
                          }
                          title={project.status === 'archived' ? 'Restore project' : 'Archive project'}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-amber-500 cursor-pointer"
                        >
                          {project.status === 'archived' ? (
                            <ArchiveRestore className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setProjectToDelete(project)}
                          title="Delete project"
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {project.description && (
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2">
                        {project.description}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="h-2 w-full rounded-full bg-neutral-200/70 dark:bg-dark-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${progress}%`, backgroundColor: project.color }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-neutral-500 font-medium">
                      <span>{pTasks.length} {pTasks.length === 1 ? 'task' : 'tasks'}</span>
                      <div className="flex items-center gap-3">
                        {project.deadline && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> {formatDueDateLabel(project.deadline)}
                          </span>
                        )}
                        <span className="font-bold text-neutral-700 dark:text-neutral-200">{progress}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Create a project for a course, lab, or personal initiative to group tasks and track deadlines."
            actionLabel="Create Project"
            onAction={() => {
              setEditingProject(null);
              setProjectModalOpen(true);
            }}
          />
        )
      ) : goals.length > 0 ? (
        /* Goals Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map(goal => {
            const gTasks = tasks.filter(t => t.goalId === goal.id);
            const progress = calculateProgressPercentage(gTasks);
            return (
              <div
                key={goal.id}
                className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5 min-w-0">
                      <TimeframeBadge timeframe={goal.timeframe} />
                      <button
                        type="button"
                        onClick={() => setSelectedGoalId(goal.id)}
                        className="block text-left text-base font-bold text-neutral-900 dark:text-neutral-50 hover:text-brand-500 transition-colors cursor-pointer"
                      >
                        {goal.title}
                      </button>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoal(goal);
                          setGoalModalOpen(true);
                        }}
                        title="Edit goal"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setGoalToDelete(goal)}
                        title="Delete goal"
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {goal.description && (
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-2">
                      {goal.description}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="h-2 w-full rounded-full bg-neutral-200/70 dark:bg-dark-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-neutral-500 font-medium">
                    <span>{gTasks.length} linked {gTasks.length === 1 ? 'task' : 'tasks'}</span>
                    <div className="flex items-center gap-3">
                      {goal.targetDate && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" /> {formatDueDateLabel(goal.targetDate)}
                        </span>
                      )}
                      <span className="font-bold text-neutral-700 dark:text-neutral-200">{progress}%</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Target}
          title="No goals created yet"
          description="Set daily, weekly, monthly, or long-term goals and link tasks to track real completion."
          actionLabel="Create Goal"
          onAction={() => {
            setEditingGoal(null);
            setGoalModalOpen(true);
          }}
        />
      )}

      <ProjectModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        editingProject={editingProject}
      />
      <GoalModal
        isOpen={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        editingGoal={editingGoal}
      />

      <ConfirmDialog
        isOpen={Boolean(projectToDelete)}
        onClose={() => setProjectToDelete(null)}
        onConfirm={() => {
          if (projectToDelete) deleteProject(projectToDelete.id);
        }}
        title="Delete Project"
        message={`Delete "${projectToDelete?.name}"? Tasks in this project will be kept as unassigned.`}
        confirmLabel="Delete Project"
      />

      <ConfirmDialog
        isOpen={Boolean(goalToDelete)}
        onClose={() => setGoalToDelete(null)}
        onConfirm={() => {
          if (goalToDelete) deleteGoal(goalToDelete.id);
        }}
        title="Delete Goal"
        message={`Delete "${goalToDelete?.title}"? Linked tasks will remain in your task list.`}
        confirmLabel="Delete Goal"
      />
    </div>
  );
};
