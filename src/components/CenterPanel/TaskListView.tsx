import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { SortDirection, Task, TaskFilter, TaskPriority, TaskSortField, TaskStatus, TaskViewMode } from '../../types';
import { filterAndSortTasks, isTaskOverdue } from '../../utils/taskUtils';
import { formatDueDateLabel, formatDuration, formatTimePreference } from '../../utils/dateUtils';
import { PriorityBadge, StatusBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { TaskModal } from '../modals/TaskModal';
import {
  Plus,
  Search,
  LayoutList,
  Columns3,
  CheckCircle2,
  RotateCcw,
  Pencil,
  Copy,
  Trash2,
  Clock,
  Calendar,
  AlertCircle,
  Play,
  CheckSquare,
  Square,
  Inbox,
} from 'lucide-react';

const KANBAN_COLUMNS: { status: TaskStatus; title: string; accent: string }[] = [
  { status: 'todo', title: 'To Do', accent: 'border-neutral-300/60 dark:border-white/10' },
  { status: 'in_progress', title: 'In Progress', accent: 'border-brand-500/40' },
  { status: 'completed', title: 'Completed', accent: 'border-emerald-500/40' },
];

export const TaskListView: React.FC = () => {
  const {
    tasks,
    projects,
    profile,
    changeTaskStatus,
    duplicateTask,
    deleteTask,
    toggleSubtask,
  } = useApp();

  const [viewMode, setViewMode] = useState<TaskViewMode>(profile.defaultTaskView || 'list');
  const [filter, setFilter] = useState<TaskFilter>({
    search: '',
    status: 'all',
    priority: 'all',
    category: 'all',
    projectId: 'all',
    overdueOnly: false,
    todayOnly: false,
  });
  const [sortField, setSortField] = useState<TaskSortField>('createdDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultModalStatus, setDefaultModalStatus] = useState<TaskStatus>('todo');
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set(tasks.map(t => t.category).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [tasks]);

  const filteredTasks = useMemo(
    () => filterAndSortTasks(tasks, filter, sortField, sortDirection),
    [tasks, filter, sortField, sortDirection]
  );

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    projects.forEach(p => map.set(p.id, p.name));
    return map;
  }, [projects]);

  const openCreateModal = (status: TaskStatus = 'todo') => {
    setEditingTask(null);
    setDefaultModalStatus(status);
    setModalOpen(true);
  };

  const openEditModal = (task: Task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleDropOnColumn = (targetStatus: TaskStatus) => {
    if (!draggedTaskId) return;
    changeTaskStatus(draggedTaskId, targetStatus).catch(() => {});
    setDraggedTaskId(null);
  };

  return (
    <div className="space-y-5 flex flex-col h-full overflow-hidden pr-1 pb-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl lg:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight flex items-center gap-2.5">
            My Tasks
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-brand-500/10 text-brand-600 dark:text-brand-400 font-bold">
              {filteredTasks.length}
            </span>
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Plan, prioritize, and track your coursework and daily tasks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Toggle */}
          <div className="inline-flex p-1 rounded-xl bg-neutral-100 dark:bg-dark-900 border border-neutral-200/50 dark:border-white/5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-dark-800 text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-dark-800 text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" /> Board
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal('todo')}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" /> New Task
          </button>
        </div>
      </div>

      {/* Search, Filters & Sort */}
      <div className="glass-card rounded-2xl p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter.search}
            onChange={(e) => setFilter(prev => ({ ...prev, search: e.target.value }))}
            placeholder="Search tasks, tags, descriptions..."
            className="w-full glass-input pl-9 py-2 text-xs"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={filter.status}
          onChange={(e) => setFilter(prev => ({ ...prev, status: e.target.value as TaskFilter['status'] }))}
          className="glass-input py-2 px-3 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={filter.priority}
          onChange={(e) => setFilter(prev => ({ ...prev, priority: e.target.value as TaskPriority | 'all' }))}
          className="glass-input py-2 px-3 text-xs"
        >
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          aria-label="Filter by category"
          value={filter.category}
          onChange={(e) => setFilter(prev => ({ ...prev, category: e.target.value }))}
          className="glass-input py-2 px-3 text-xs"
        >
          {categories.map(c => (
            <option key={c} value={c}>
              {c === 'all' ? 'All Categories' : c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by project"
          value={filter.projectId}
          onChange={(e) => setFilter(prev => ({ ...prev, projectId: e.target.value }))}
          className="glass-input py-2 px-3 text-xs"
        >
          <option value="all">All Projects</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>

        <select
          aria-label="Sort tasks"
          value={`${sortField}:${sortDirection}`}
          onChange={(e) => {
            const [f, d] = e.target.value.split(':');
            setSortField(f as TaskSortField);
            setSortDirection(d as SortDirection);
          }}
          className="glass-input py-2 px-3 text-xs"
        >
          <option value="createdDate:desc">Newest First</option>
          <option value="priority:desc">Highest Priority</option>
          <option value="dueDate:asc">Earliest Due Date</option>
          <option value="title:asc">Title (A–Z)</option>
        </select>

        <button
          type="button"
          onClick={() => setFilter(prev => ({ ...prev, overdueOnly: !prev.overdueOnly }))}
          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
            filter.overdueOnly
              ? 'bg-red-500/15 border-red-500/30 text-red-600 dark:text-red-400'
              : 'border-neutral-200/60 dark:border-white/10 text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
          }`}
        >
          Overdue
        </button>
      </div>

      {/* Main Content: List View or Kanban Board */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {viewMode === 'list' ? (
          filteredTasks.length > 0 ? (
            <div className="space-y-2.5 pb-6">
              {filteredTasks.map(task => {
                const overdue = isTaskOverdue(task);
                const projectName = task.projectId ? projectMap.get(task.projectId) : undefined;
                return (
                  <div
                    key={task.id}
                    className="glass-card rounded-2xl p-4 flex flex-col gap-3 border border-neutral-200/50 dark:border-white/5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() =>
                            changeTaskStatus(
                              task.id,
                              task.status === 'completed' ? 'todo' : 'completed'
                            )
                          }
                          aria-label={
                            task.status === 'completed'
                              ? `Reopen ${task.title}`
                              : `Mark ${task.title} complete`
                          }
                          className={`mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer ${
                            task.status === 'completed'
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-neutral-300 dark:border-neutral-600 hover:border-brand-500'
                          }`}
                        >
                          {task.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4
                              className={`text-sm font-bold ${
                                task.status === 'completed'
                                  ? 'line-through text-neutral-400'
                                  : 'text-neutral-900 dark:text-neutral-50'
                              }`}
                            >
                              {task.title}
                            </h4>
                            <PriorityBadge priority={task.priority} />
                            <StatusBadge status={task.status} />
                            {overdue && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-500/12 text-red-600 dark:text-red-400 border border-red-500/25">
                                <AlertCircle className="h-3 w-3" /> Overdue
                              </span>
                            )}
                          </div>

                          {task.description && (
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2">
                              {task.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                            <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-dark-800 text-neutral-600 dark:text-neutral-300">
                              {task.category}
                            </span>
                            {projectName && (
                              <span className="text-brand-600 dark:text-brand-400 font-semibold">
                                {projectName}
                              </span>
                            )}
                            {task.dueDate && (
                              <span className={`flex items-center gap-1 ${overdue ? 'text-red-500 font-bold' : ''}`}>
                                <Calendar className="h-3 w-3" />
                                {formatDueDateLabel(task.dueDate)}
                                {task.dueTime ? ` · ${formatTimePreference(task.dueTime, profile.timeFormat)}` : ''}
                              </span>
                            )}
                            {task.estimatedMinutes && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" /> {formatDuration(task.estimatedMinutes)}
                              </span>
                            )}
                            {task.tags.map(tag => (
                              <span key={tag} className="text-neutral-400">#{tag}</span>
                            ))}
                          </div>

                          {/* Subtasks */}
                          {task.subtasks.length > 0 && (
                            <div className="mt-2.5 pl-1 space-y-1">
                              {task.subtasks.map(st => (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => toggleSubtask(task.id, st.id)}
                                  className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                                >
                                  {st.completed ? (
                                    <CheckSquare className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <Square className="h-3.5 w-3.5 text-neutral-400" />
                                  )}
                                  <span className={st.completed ? 'line-through text-neutral-400' : ''}>
                                    {st.title}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1.5 flex-shrink-0 self-end sm:self-start">
                        {task.status === 'todo' && (
                          <button
                            type="button"
                            onClick={() => changeTaskStatus(task.id, 'in_progress')}
                            title="Start task"
                            className="p-2 rounded-xl bg-brand-500/10 hover:bg-brand-600 text-brand-600 dark:text-brand-400 hover:text-white transition-colors cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                          </button>
                        )}
                        {task.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => changeTaskStatus(task.id, 'todo')}
                            title="Reopen task"
                            className="p-2 rounded-xl bg-neutral-100 dark:bg-dark-800 hover:bg-neutral-200 dark:hover:bg-dark-750 text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(task)}
                          title="Edit task"
                          className="p-2 rounded-xl bg-neutral-100 dark:bg-dark-800 hover:bg-neutral-200 dark:hover:bg-dark-750 text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateTask(task.id)}
                          title="Duplicate task"
                          className="p-2 rounded-xl bg-neutral-100 dark:bg-dark-800 hover:bg-neutral-200 dark:hover:bg-dark-750 text-neutral-600 dark:text-neutral-300 transition-colors cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTaskToDelete(task)}
                          title="Delete task"
                          className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Inbox}
              title="No matching tasks"
              description="Adjust your search or filters, or create a new task to get started."
              actionLabel="Create Task"
              onAction={() => openCreateModal('todo')}
            />
          )
        ) : (
          /* Kanban Board View */
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-6 min-h-[420px]">
            {KANBAN_COLUMNS.map(col => {
              const colTasks = filteredTasks.filter(t => t.status === col.status);
              return (
                <div
                  key={col.status}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnColumn(col.status)}
                  className={`rounded-3xl p-3.5 bg-neutral-100/60 dark:bg-dark-900/40 border ${col.accent} flex flex-col gap-3`}
                >
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-700 dark:text-neutral-200">
                        {col.title}
                      </h3>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white dark:bg-dark-800 text-neutral-600 dark:text-neutral-300">
                        {colTasks.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateModal(col.status)}
                      aria-label={`Add task to ${col.title}`}
                      className="p-1 rounded-lg text-neutral-400 hover:text-brand-500 hover:bg-white dark:hover:bg-dark-800 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {colTasks.map(task => {
                      const overdue = isTaskOverdue(task);
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={() => setDraggedTaskId(task.id)}
                          onDragEnd={() => setDraggedTaskId(null)}
                          className="glass-card rounded-2xl p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p
                              className={`text-xs font-bold leading-snug ${
                                task.status === 'completed'
                                  ? 'line-through text-neutral-400'
                                  : 'text-neutral-800 dark:text-neutral-100'
                              }`}
                            >
                              {task.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => openEditModal(task)}
                              aria-label={`Edit ${task.title}`}
                              className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <PriorityBadge priority={task.priority} />
                            {overdue && (
                              <span className="text-[10px] font-bold text-red-500">Overdue</span>
                            )}
                            {task.dueDate && (
                              <span className="text-[10px] text-neutral-400">
                                {formatDueDateLabel(task.dueDate)}
                              </span>
                            )}
                          </div>

                          {/* Accessible Status Move Controls */}
                          <div className="flex items-center justify-between pt-1 border-t border-neutral-200/40 dark:border-white/5">
                            <select
                              aria-label={`Move ${task.title} status`}
                              value={task.status}
                              onChange={(e) => changeTaskStatus(task.id, e.target.value as TaskStatus)}
                              className="text-[11px] font-semibold bg-transparent text-neutral-600 dark:text-neutral-300 focus:outline-none cursor-pointer"
                            >
                              <option value="todo">To Do</option>
                              <option value="in_progress">In Progress</option>
                              <option value="completed">Completed</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => setTaskToDelete(task)}
                              aria-label={`Delete ${task.title}`}
                              className="text-neutral-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {colTasks.length === 0 && (
                      <div className="p-4 rounded-2xl border border-dashed border-neutral-300/60 dark:border-white/10 text-center text-[11px] text-neutral-400">
                        Drop tasks here
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingTask={editingTask}
        defaultStatus={defaultModalStatus}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(taskToDelete)}
        onClose={() => setTaskToDelete(null)}
        onConfirm={() => {
          if (taskToDelete) deleteTask(taskToDelete.id);
        }}
        title="Delete Task"
        message={`Are you sure you want to permanently delete "${taskToDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
      />
    </div>
  );
};
