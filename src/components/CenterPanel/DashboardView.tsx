import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { Task } from '../../types';
import {
  CheckCircle2,
  Clock,
  FolderPlus,
  ListTodo,
  Plus,
  Target,
  AlertTriangle,
  TrendingUp,
  Play,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import {
  formatDisplayDate,
  formatDueDateLabel,
  formatDuration,
  formatTimePreference,
  getTimeOfDayGreeting,
} from '../../utils/dateUtils';
import {
  calculateProgressPercentage,
  getTodayPriorities,
  isTaskForToday,
  isTaskOverdue,
} from '../../utils/taskUtils';
import { PriorityBadge, StatusBadge, TimeframeBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { TaskModal } from '../modals/TaskModal';
import { ProjectModal } from '../modals/ProjectModal';
import { GoalModal } from '../modals/GoalModal';

export const DashboardView: React.FC = () => {
  const {
    tasks,
    goals,
    scheduleBlocks,
    stats,
    profile,
    loadingData,
    completeTask,
    startTask,
    updateScheduleBlock,
    deleteScheduleBlock,
    setActiveTab,
    setSelectedGoalId,
  } = useApp();

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [elapsedTime, setElapsedTime] = useState('00:00:00');

  const activeTask: Task | undefined = tasks.find(t => t.status === 'in_progress');

  useEffect(() => {
    if (!activeTask?.startedTime) {
      return;
    }
    const updateTimer = () => {
      const diff = Math.max(0, Date.now() - new Date(activeTask.startedTime!).getTime());
      const hrs = String(Math.floor(diff / 3600000)).padStart(2, '0');
      const mins = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
      const secs = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
      setElapsedTime(`${hrs}:${mins}:${secs}`);
    };
    const initialId = setTimeout(updateTimer, 0);
    const id = setInterval(updateTimer, 1000);
    return () => {
      clearTimeout(initialId);
      clearInterval(id);
    };
  }, [activeTask?.id, activeTask?.startedTime]);

  const displayedElapsed = activeTask?.startedTime ? elapsedTime : '00:00:00';

  const greeting = getTimeOfDayGreeting();
  const todayFormatted = formatDisplayDate();
  const priorityTasks = getTodayPriorities(tasks, 5);
  const todayTasks = tasks.filter(t => isTaskForToday(t));
  const activeGoals = goals.filter(g => g.status === 'active').slice(0, 4);

  const getProductivityNote = () => {
    if (stats.totalTasks === 0) {
      return 'Add your first task or project to organize today’s workload.';
    }
    if (stats.overdueTasks > 0) {
      return `You have ${stats.overdueTasks} overdue ${stats.overdueTasks === 1 ? 'task' : 'tasks'} that need attention.`;
    }
    if (stats.tasksCompletedToday >= profile.dailyTarget) {
      return `Daily target reached (${stats.tasksCompletedToday}/${profile.dailyTarget} completed). Keep the momentum steady.`;
    }
    return `${stats.pendingTasks} pending ${stats.pendingTasks === 1 ? 'task' : 'tasks'} remaining. Focus on your top priorities first.`;
  };

  const statCards = [
    {
      label: 'Total Tasks',
      value: stats.totalTasks,
      icon: ListTodo,
      accent: 'text-neutral-700 dark:text-neutral-200 bg-neutral-500/10',
    },
    {
      label: 'Completed',
      value: stats.completedTasks,
      icon: CheckCircle2,
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    },
    {
      label: 'Pending',
      value: stats.pendingTasks,
      icon: Clock,
      accent: 'text-brand-600 dark:text-brand-400 bg-brand-500/10',
    },
    {
      label: 'Overdue',
      value: stats.overdueTasks,
      icon: AlertTriangle,
      accent: stats.overdueTasks > 0
        ? 'text-red-600 dark:text-red-400 bg-red-500/10'
        : 'text-neutral-500 bg-neutral-500/10',
    },
    {
      label: 'Completion',
      value: `${stats.completionRate}%`,
      icon: TrendingUp,
      accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10',
    },
  ];

  if (loadingData) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-16 rounded-2xl bg-neutral-200/50 dark:bg-dark-850/60" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="h-24 rounded-2xl bg-neutral-200/50 dark:bg-dark-850/60" />
          ))}
        </div>
        <div className="h-64 rounded-3xl bg-neutral-200/50 dark:bg-dark-850/60" />
      </div>
    );
  }

  return (
    <div className="space-y-6 overflow-y-auto h-full pr-1 pb-10">
      {/* A. Welcome Section & F. Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            {todayFormatted}
          </p>
          <h2 className="text-2xl lg:text-3xl font-extrabold text-neutral-900 dark:text-neutral-50 tracking-tight mt-1">
            {greeting}, {profile.name}
          </h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 font-medium">
            {getProductivityNote()}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTaskModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New Task
          </button>
          <button
            type="button"
            onClick={() => setProjectModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-dark-850 hover:bg-neutral-50 dark:hover:bg-dark-800 border border-neutral-200/70 dark:border-white/10 text-neutral-700 dark:text-neutral-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5 text-brand-500" /> New Project
          </button>
          <button
            type="button"
            onClick={() => setGoalModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-dark-850 hover:bg-neutral-50 dark:hover:bg-dark-800 border border-neutral-200/70 dark:border-white/10 text-neutral-700 dark:text-neutral-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Target className="h-3.5 w-3.5 text-emerald-500" /> New Goal
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-dark-900 hover:bg-neutral-200/70 dark:hover:bg-dark-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            Task Manager <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* B. Daily Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {statCards.map(card => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-card rounded-2xl p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  {card.label}
                </span>
                <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50 mt-3 leading-none">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* C. Today's Priorities & G. Productivity Summary / Active Focus */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Priorities */}
        <div className="lg:col-span-2 glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
                Today&apos;s Priorities
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Highest-priority pending tasks sorted by urgency and deadline
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('tasks')}
              className="text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {priorityTasks.length > 0 ? (
            <div className="space-y-2.5">
              {priorityTasks.map(task => {
                const overdue = isTaskOverdue(task);
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/70 dark:bg-dark-900/50 border border-neutral-200/50 dark:border-white/5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => completeTask(task.id)}
                        aria-label={`Complete ${task.title}`}
                        className="h-5 w-5 rounded-full border-2 border-neutral-300 dark:border-neutral-600 hover:border-emerald-500 hover:bg-emerald-500/10 flex-shrink-0 transition-colors cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-100 truncate">
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <PriorityBadge priority={task.priority} />
                          <StatusBadge status={task.status} />
                          {task.dueDate && (
                            <span
                              className={`text-[11px] font-medium flex items-center gap-1 ${
                                overdue ? 'text-red-500 font-bold' : 'text-neutral-400'
                              }`}
                            >
                              <Calendar className="h-3 w-3" />
                              {formatDueDateLabel(task.dueDate)}
                              {task.dueTime ? ` · ${formatTimePreference(task.dueTime, profile.timeFormat)}` : ''}
                            </span>
                          )}
                          {task.estimatedMinutes && (
                            <span className="text-[11px] text-neutral-400 flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {formatDuration(task.estimatedMinutes)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {task.status === 'todo' && (
                      <button
                        type="button"
                        onClick={() => startTask(task.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-brand-500/10 hover:bg-brand-600 text-brand-600 dark:text-brand-400 hover:text-white text-[11px] font-bold flex items-center gap-1 flex-shrink-0 transition-colors cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" /> Start
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title="All caught up"
              description="You have no pending priority tasks. Create a new task to plan your next study block."
              actionLabel="Create Task"
              onAction={() => setTaskModalOpen(true)}
            />
          )}
        </div>

        {/* G. Productivity Summary & Active Task Timer */}
        <div className="glass-card rounded-3xl p-5 flex flex-col justify-between space-y-5">
          <div>
            <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
              Productivity Summary
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Daily goal: {stats.tasksCompletedToday} of {profile.dailyTarget} tasks
            </p>

            {/* Daily Target Progress Bar */}
            <div className="mt-3 space-y-1.5">
              <div className="h-2.5 w-full rounded-full bg-neutral-200/70 dark:bg-dark-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-500"
                  style={{ width: `${stats.dailyTargetProgress}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                <span>{stats.dailyTargetProgress}% of daily target</span>
                <span>{stats.currentStreak}d streak</span>
              </div>
            </div>
          </div>

          {/* Active Focus Stopwatch */}
          <div className="p-4 rounded-2xl bg-brand-500/5 border border-brand-500/15 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                In Progress
              </span>
              {activeTask && (
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                  Active
                </span>
              )}
            </div>
            {activeTask ? (
              <>
                <p className="text-sm font-bold text-neutral-800 dark:text-neutral-100 truncate">
                  {activeTask.title}
                </p>
                <p className="text-2xl font-extrabold font-mono text-brand-600 dark:text-brand-400">
                  {displayedElapsed}
                </p>
                <button
                  type="button"
                  onClick={() => completeTask(activeTask.id)}
                  className="w-full py-2 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Complete Task
                </button>
              </>
            ) : (
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                No task in progress. Start any task to track elapsed focus time.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* D. Today's Task List & E. Active Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Task List */}
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
                Today&apos;s Task List
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Scheduled or due today ({todayTasks.length})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTaskModalOpen(true)}
              className="text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
            >
              + Add
            </button>
          </div>

          {todayTasks.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {todayTasks.map(task => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/60 dark:bg-dark-900/40 border border-neutral-200/40 dark:border-white/5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => task.status !== 'completed' && completeTask(task.id)}
                      disabled={task.status === 'completed'}
                      aria-label={`Mark ${task.title} complete`}
                      className={`h-4 w-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center cursor-pointer ${
                        task.status === 'completed'
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-neutral-300 dark:border-neutral-600 hover:border-brand-500'
                      }`}
                    />
                    <span
                      className={`text-xs font-semibold truncate ${
                        task.status === 'completed'
                          ? 'line-through text-neutral-400'
                          : 'text-neutral-800 dark:text-neutral-100'
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                  <StatusBadge status={task.status} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Calendar}
              title="No tasks scheduled for today"
              description="Schedule a task with today's date or start working on an item from your backlog."
              actionLabel="Add Today's Task"
              onAction={() => setTaskModalOpen(true)}
            />
          )}
        </div>

        {/* Active Goals */}
        <div className="glass-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
                Active Goals
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Progress calculated automatically from linked tasks
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('projects-goals')}
              className="text-xs font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>

          {activeGoals.length > 0 ? (
            <div className="space-y-3">
              {activeGoals.map(goal => {
                const linkedTasks = tasks.filter(t => t.goalId === goal.id);
                const progress = calculateProgressPercentage(linkedTasks);
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => {
                      setSelectedGoalId(goal.id);
                      setActiveTab('projects-goals');
                    }}
                    className="w-full text-left p-3.5 rounded-2xl bg-white/60 dark:bg-dark-900/40 border border-neutral-200/50 dark:border-white/5 hover:border-brand-500/30 transition-colors space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                        {goal.title}
                      </span>
                      <TimeframeBadge timeframe={goal.timeframe} />
                    </div>
                    <div className="h-2 w-full rounded-full bg-neutral-200/70 dark:bg-dark-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                      <span>{linkedTasks.length} linked {linkedTasks.length === 1 ? 'task' : 'tasks'}</span>
                      <span className="font-bold text-neutral-700 dark:text-neutral-200">{progress}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={Target}
              title="No active goals yet"
              description="Create a daily, weekly, or semester goal and link tasks to measure real progress."
              actionLabel="Create Goal"
              onAction={() => setGoalModalOpen(true)}
            />
          )}
        </div>
      </div>

      {/* Upcoming Scheduled Study Sessions */}
      {scheduleBlocks.filter(b => b.status === 'planned' || b.status === 'in_progress').length > 0 && (
        <div className="glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
                Scheduled Study Sessions
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Planned work blocks created with Copilot
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {scheduleBlocks
              .filter(b => b.status === 'planned' || b.status === 'in_progress')
              .slice(0, 6)
              .map(block => (
                <div
                  key={block.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/60 dark:bg-dark-900/40 border border-neutral-200/50 dark:border-white/5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                      {block.title}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {new Date(block.startAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {' – '}
                      {new Date(block.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => updateScheduleBlock(block.id, { status: 'completed' })}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold cursor-pointer"
                    >
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteScheduleBlock(block.id)}
                      className="px-2 py-1 rounded-lg text-neutral-400 hover:text-red-500 text-[11px] font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Quick Action Modals */}
      <TaskModal isOpen={taskModalOpen} onClose={() => setTaskModalOpen(false)} />
      <ProjectModal isOpen={projectModalOpen} onClose={() => setProjectModalOpen(false)} />
      <GoalModal isOpen={goalModalOpen} onClose={() => setGoalModalOpen(false)} />
    </div>
  );
};
