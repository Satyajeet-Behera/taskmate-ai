/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import type {
  Achievement,
  CopilotPreferences,
  CopilotReport,
  DashboardStats,
  Goal,
  GoalInput,
  Message,
  Project,
  ProjectInput,
  ScheduleBlock,
  TabType,
  Task,
  TaskInput,
  TaskSession,
  TaskStatus,
  ThemeMode,
  UserProfile,
} from '../types';
import { taskService } from '../services/taskService';
import { projectService } from '../services/projectService';
import { goalService } from '../services/goalService';
import { DEFAULT_PROFILE, profileService } from '../services/profileService';
import { scheduleService } from '../services/scheduleService';
import { copilotService } from '../services/copilotService';
import { DEFAULT_COPILOT_PREFERENCES } from '../utils/planningEngine';
import { calculateDashboardStats } from '../utils/taskUtils';
import { useAuth } from './AuthContext';
import { ToastContainer, type ToastMessage } from '../components/ui/Toast';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppContextProps {
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  scheduleBlocks: ScheduleBlock[];
  taskSessions: TaskSession[];
  copilotPreferences: CopilotPreferences;
  copilotReports: CopilotReport[];
  messages: Message[];
  theme: ThemeMode;
  activeTab: TabType;
  profile: UserProfile;
  stats: DashboardStats;
  achievements: Achievement[];
  loadingData: boolean;
  dataError: string | null;
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  selectedGoalId: string | null;
  setSelectedGoalId: (id: string | null) => void;
  setActiveTab: (tab: TabType) => void;
  setTheme: (theme: ThemeMode) => void;
  notify: (type: 'success' | 'error', text: string) => void;
  refreshData: () => Promise<void>;
  // Task actions
  createTask: (input: TaskInput) => Promise<Task>;
  addTask: (name: string, startNow: boolean) => Task;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  changeTaskStatus: (id: string, status: TaskStatus) => Promise<void>;
  startTask: (id: string) => void;
  completeTask: (id: string) => void;
  reopenTask: (id: string) => void;
  duplicateTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  toggleSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  // Project actions
  createProject: (input: ProjectInput) => Promise<Project>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  // Goal actions
  createGoal: (input: GoalInput) => Promise<Goal>;
  updateGoal: (id: string, updates: Partial<Goal>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  // Profile & Chat actions
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  // Schedule & Copilot actions
  addScheduleBlocks: (
    blocks: Array<{ taskId?: string | null; title: string; startAt: string; endAt: string; source?: 'copilot' | 'manual' }>
  ) => Promise<ScheduleBlock[]>;
  updateScheduleBlock: (id: string, updates: Partial<ScheduleBlock>) => Promise<void>;
  deleteScheduleBlock: (id: string) => Promise<void>;
  updateCopilotPreferences: (updates: Partial<CopilotPreferences>) => Promise<void>;
  saveCopilotReport: (report: CopilotReport) => Promise<CopilotReport>;
  addChatMessage: (sender: 'user' | 'bot', text: string, type?: Message['type'], options?: string[]) => void;
  clearChat: () => void;
  resetAllData: () => void;
}

const AppContext = createContext<AppContextProps | undefined>(undefined);

const getInitialGreeting = (userName: string): string => {
  const hour = new Date().getHours();
  const greetingName = userName ? `, ${userName}` : '';
  if (hour >= 5 && hour < 12) {
    return `Good Morning${greetingName} ☀️\nReady to be productive today?\n\nChoose an option:\n• Start Task\n• Show Tasks\n• Statistics`;
  } else if (hour >= 12 && hour < 17) {
    return `Good Afternoon${greetingName} 🌤️\nWhat would you like to work on today?\n\nChoose an option:\n• Start Task\n• Show Tasks\n• Statistics`;
  }
  return `Good Evening${greetingName} 🌙\nLet's finish today's goals.\n\nChoose an option:\n• Start Task\n• Show Tasks\n• Statistics`;
};

const INITIAL_ACHIEVEMENTS: Achievement[] = [
  { id: 'first_task', name: 'First Step', description: 'Complete your first task', icon: '🎯' },
  { id: 'productive_beginner', name: 'Productive Beginner', description: 'Complete 5 tasks', icon: '🚀' },
  { id: 'task_master', name: 'Task Master', description: 'Complete 25 tasks', icon: '👑' },
  { id: 'streak_3', name: 'Habit Builder', description: 'Achieve a 3-day completion streak', icon: '🔥' },
];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id;

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlock[]>([]);
  const [taskSessions, setTaskSessions] = useState<TaskSession[]>([]);
  const [copilotPreferences, setCopilotPreferences] = useState<CopilotPreferences>(DEFAULT_COPILOT_PREFERENCES);
  const [copilotReports, setCopilotReports] = useState<CopilotReport[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('taskmate_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [activeTab, setActiveTab] = useState<TabType>('dashboard');

  const [profile, setProfileState] = useState<UserProfile>(DEFAULT_PROFILE);

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem('taskmate_chat_history');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      {
        id: 'welcome-msg',
        sender: 'bot',
        text: getInitialGreeting(DEFAULT_PROFILE.name),
        timestamp: new Date().toISOString(),
        type: 'options',
        options: ['Start Task', 'Show Tasks', 'Statistics'],
      },
    ];
  });

  const [achievements, setAchievements] = useState<Achievement[]>(() => {
    try {
      const saved = localStorage.getItem('taskmate_achievements');
      return saved ? JSON.parse(saved) : INITIAL_ACHIEVEMENTS;
    } catch {
      return INITIAL_ACHIEVEMENTS;
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches
  );

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts(prev => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Load workspace data when auth user changes
  const refreshData = useCallback(async () => {
    const uid = user?.id;
    const email = user?.email;
    setLoadingData(true);
    setDataError(null);
    try {
      const [loadedTasks, loadedProjects, loadedGoals, loadedProfile, loadedBlocks, loadedSessions, loadedPrefs, loadedReports] = await Promise.all([
        taskService.list(uid),
        projectService.list(uid),
        goalService.list(uid),
        profileService.get(uid, email),
        scheduleService.listBlocks(uid),
        scheduleService.listSessions(uid),
        copilotService.getPreferences(uid),
        copilotService.listReports(uid),
      ]);
      setTasks(loadedTasks);
      setProjects(loadedProjects);
      setGoals(loadedGoals);
      setProfileState(loadedProfile.profile);
      setScheduleBlocks(loadedBlocks);
      setTaskSessions(loadedSessions);
      setCopilotPreferences(loadedPrefs);
      setCopilotReports(loadedReports);
      if (loadedProfile.theme) {
        setThemeState(loadedProfile.theme);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load workspace data.';
      setDataError(msg);
      notify('error', msg);
    } finally {
      setLoadingData(false);
    }
  }, [user, notify]);

  useEffect(() => {
    let cancelled = false;
    const uid = user?.id;
    const email = user?.email;

    Promise.all([
      taskService.list(uid),
      projectService.list(uid),
      goalService.list(uid),
      profileService.get(uid, email),
      scheduleService.listBlocks(uid),
      scheduleService.listSessions(uid),
      copilotService.getPreferences(uid),
      copilotService.listReports(uid),
    ])
      .then(([loadedTasks, loadedProjects, loadedGoals, loadedProfile, loadedBlocks, loadedSessions, loadedPrefs, loadedReports]) => {
        if (cancelled) return;
        setTasks(loadedTasks);
        setProjects(loadedProjects);
        setGoals(loadedGoals);
        setProfileState(loadedProfile.profile);
        setScheduleBlocks(loadedBlocks);
        setTaskSessions(loadedSessions);
        setCopilotPreferences(loadedPrefs);
        setCopilotReports(loadedReports);
        if (loadedProfile.theme) {
          setThemeState(loadedProfile.theme);
        }
        setDataError(null);
      })
      .catch(err => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Failed to load workspace data.';
        setDataError(msg);
        notify('error', msg);
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, notify]);

  // PWA install listeners
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // Theme class sync
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('taskmate_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('taskmate_chat_history', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('taskmate_achievements', JSON.stringify(achievements));
  }, [achievements]);

  const stats = useMemo(
    () => calculateDashboardStats(tasks, profile.dailyTarget),
    [tasks, profile.dailyTarget]
  );

  const unlockedAchievements = useMemo(() => {
    return achievements.map(ach => {
      if (ach.unlockedAt) return ach;
      const unlock =
        (ach.id === 'first_task' && stats.completedTasks >= 1) ||
        (ach.id === 'productive_beginner' && stats.completedTasks >= 5) ||
        (ach.id === 'task_master' && stats.completedTasks >= 25) ||
        (ach.id === 'streak_3' && stats.currentStreak >= 3);
      return unlock ? { ...ach, unlockedAt: new Date().toISOString() } : ach;
    });
  }, [achievements, stats.completedTasks, stats.currentStreak]);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setThemeState(nextTheme);
      if (userId) {
        profileService.save(profile, nextTheme, userId).catch(() => {});
      }
    },
    [profile, userId]
  );

  const addChatMessage = useCallback(
    (sender: 'user' | 'bot', text: string, type: Message['type'] = 'text', options?: string[]) => {
      const msg: Message = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sender,
        text,
        timestamp: new Date().toISOString(),
        type,
        options,
      };
      setMessages(prev => [...prev, msg]);
    },
    []
  );

  const createTask = useCallback(
    async (input: TaskInput): Promise<Task> => {
      const created = await taskService.create(input, userId);
      setTasks(prev => [created, ...prev]);
      notify('success', `Task "${created.title}" created.`);
      return created;
    },
    [userId, notify]
  );

  // Backwards-compatible synchronous wrapper for chatbot
  const addTask = useCallback(
    (name: string, startNow: boolean): Task => {
      const tempId = `temp-${Date.now()}`;
      const now = new Date().toISOString();
      const optimistic: Task = {
        id: tempId,
        title: name,
        description: '',
        priority: 'medium',
        status: startNow ? 'in_progress' : 'todo',
        category: 'General',
        tags: [],
        subtasks: [],
        createdDate: now,
        startedTime: startNow ? now : undefined,
      };

      taskService
        .create({ title: name, status: startNow ? 'in_progress' : 'todo' }, userId)
        .then(created => {
          setTasks(prev => [created, ...prev.filter(t => t.id !== tempId)]);
        })
        .catch(err => {
          notify('error', err instanceof Error ? err.message : 'Failed to create task.');
        });

      setTasks(prev => [optimistic, ...prev]);
      return optimistic;
    },
    [userId, notify]
  );

  const updateTask = useCallback(
    async (id: string, updates: Partial<Task>) => {
      const prevTasks = tasks;
      setTasks(prev => prev.map(t => (t.id === id ? { ...t, ...updates } : t)));
      try {
        const saved = await taskService.update(id, updates, userId);
        setTasks(prev => prev.map(t => (t.id === id ? saved : t)));
      } catch (err) {
        setTasks(prevTasks);
        notify('error', err instanceof Error ? err.message : 'Failed to update task.');
        throw err;
      }
    },
    [tasks, userId, notify]
  );

  const changeTaskStatus = useCallback(
    async (id: string, status: TaskStatus) => {
      const now = new Date().toISOString();
      const target = tasks.find(t => t.id === id);
      const updates: Partial<Task> = { status };
      if (status === 'in_progress') {
        updates.startedTime = now;
        updates.completedTime = undefined;
        scheduleService.recordSessionStart(id, userId).catch(() => {});
      } else if (status === 'completed') {
        updates.completedTime = now;
        const durationMin = target?.startedTime
          ? Math.max(1, Math.round((Date.now() - new Date(target.startedTime).getTime()) / 60000))
          : null;
        scheduleService.recordSessionEnd(id, durationMin, userId).catch(() => {});
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
      } else {
        updates.completedTime = undefined;
      }
      await updateTask(id, updates);
    },
    [tasks, userId, updateTask]
  );

  const startTask = useCallback(
    (id: string) => {
      changeTaskStatus(id, 'in_progress').catch(() => {});
    },
    [changeTaskStatus]
  );

  const completeTask = useCallback(
    (id: string) => {
      changeTaskStatus(id, 'completed').catch(() => {});
    },
    [changeTaskStatus]
  );

  const reopenTask = useCallback(
    (id: string) => {
      changeTaskStatus(id, 'todo').catch(() => {});
    },
    [changeTaskStatus]
  );

  const duplicateTask = useCallback(
    async (id: string) => {
      const source = tasks.find(t => t.id === id);
      if (!source) return;
      await createTask({
        title: `${source.title} (Copy)`,
        description: source.description,
        priority: source.priority,
        status: 'todo',
        dueDate: source.dueDate,
        dueTime: source.dueTime,
        estimatedMinutes: source.estimatedMinutes,
        category: source.category,
        tags: [...source.tags],
        subtasks: source.subtasks.map(st => ({
          ...st,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          completed: false,
        })),
        projectId: source.projectId,
        goalId: source.goalId,
      });
    },
    [tasks, createTask]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const prevTasks = tasks;
      setTasks(prev => prev.filter(t => t.id !== id));
      try {
        await taskService.remove(id, userId);
        notify('success', 'Task deleted.');
      } catch (err) {
        setTasks(prevTasks);
        notify('error', err instanceof Error ? err.message : 'Failed to delete task.');
      }
    },
    [tasks, userId, notify]
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      const task = tasks.find(t => t.id === taskId);
      if (!task) return;
      const updatedSubtasks = task.subtasks.map(st =>
        st.id === subtaskId ? { ...st, completed: !st.completed } : st
      );
      await updateTask(taskId, { subtasks: updatedSubtasks });
    },
    [tasks, updateTask]
  );

  // Projects
  const createProject = useCallback(
    async (input: ProjectInput): Promise<Project> => {
      const created = await projectService.create(input, userId);
      setProjects(prev => [created, ...prev]);
      notify('success', `Project "${created.name}" created.`);
      return created;
    },
    [userId, notify]
  );

  const updateProject = useCallback(
    async (id: string, updates: Partial<Project>) => {
      const prev = projects;
      setProjects(curr => curr.map(p => (p.id === id ? { ...p, ...updates } : p)));
      try {
        const saved = await projectService.update(id, updates, userId);
        setProjects(curr => curr.map(p => (p.id === id ? saved : p)));
      } catch (err) {
        setProjects(prev);
        notify('error', err instanceof Error ? err.message : 'Failed to update project.');
      }
    },
    [projects, userId, notify]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const prev = projects;
      setProjects(curr => curr.filter(p => p.id !== id));
      setTasks(curr => curr.map(t => (t.projectId === id ? { ...t, projectId: null } : t)));
      try {
        await projectService.remove(id, userId);
        notify('success', 'Project deleted.');
      } catch (err) {
        setProjects(prev);
        notify('error', err instanceof Error ? err.message : 'Failed to delete project.');
      }
    },
    [projects, userId, notify]
  );

  // Goals
  const createGoal = useCallback(
    async (input: GoalInput): Promise<Goal> => {
      const created = await goalService.create(input, userId);
      setGoals(prev => [created, ...prev]);
      notify('success', `Goal "${created.title}" created.`);
      return created;
    },
    [userId, notify]
  );

  const updateGoal = useCallback(
    async (id: string, updates: Partial<Goal>) => {
      const prev = goals;
      setGoals(curr => curr.map(g => (g.id === id ? { ...g, ...updates } : g)));
      try {
        const saved = await goalService.update(id, updates, userId);
        setGoals(curr => curr.map(g => (g.id === id ? saved : g)));
      } catch (err) {
        setGoals(prev);
        notify('error', err instanceof Error ? err.message : 'Failed to update goal.');
      }
    },
    [goals, userId, notify]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      const prev = goals;
      setGoals(curr => curr.filter(g => g.id !== id));
      setTasks(curr => curr.map(t => (t.goalId === id ? { ...t, goalId: null } : t)));
      if (selectedGoalId === id) setSelectedGoalId(null);
      try {
        await goalService.remove(id, userId);
        notify('success', 'Goal deleted.');
      } catch (err) {
        setGoals(prev);
        notify('error', err instanceof Error ? err.message : 'Failed to delete goal.');
      }
    },
    [goals, userId, selectedGoalId, notify]
  );

  const updateProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      const next = { ...profile, ...updates };
      setProfileState(next);
      try {
        await profileService.save(next, theme, userId);
        notify('success', 'Preferences saved.');
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Failed to save preferences.');
      }
    },
    [profile, theme, userId, notify]
  );

  const clearChat = useCallback(() => {
    setMessages([
      {
        id: `welcome-msg-${Date.now()}`,
        sender: 'bot',
        text: getInitialGreeting(profile.name),
        timestamp: new Date().toISOString(),
        type: 'options',
        options: ['Start Task', 'Show Tasks', 'Statistics'],
      },
    ]);
    notify('success', 'Chat history cleared.');
  }, [profile.name, notify]);

  const addScheduleBlocks = useCallback(
    async (
      blocks: Array<{ taskId?: string | null; title: string; startAt: string; endAt: string; source?: 'copilot' | 'manual' }>
    ) => {
      const created = await scheduleService.createBlocks(blocks, userId);
      setScheduleBlocks(prev => [...prev, ...created].sort((a, b) => a.startAt.localeCompare(b.startAt)));
      notify('success', `Scheduled ${created.length} study ${created.length === 1 ? 'session' : 'sessions'}.`);
      return created;
    },
    [userId, notify]
  );

  const updateScheduleBlock = useCallback(
    async (id: string, updates: Partial<ScheduleBlock>) => {
      const saved = await scheduleService.updateBlock(id, updates, userId);
      setScheduleBlocks(prev =>
        prev.map(b => (b.id === id ? saved : b)).sort((a, b) => a.startAt.localeCompare(b.startAt))
      );
      notify('success', 'Schedule updated.');
    },
    [userId, notify]
  );

  const deleteScheduleBlock = useCallback(
    async (id: string) => {
      await scheduleService.deleteBlock(id, userId);
      setScheduleBlocks(prev => prev.filter(b => b.id !== id));
      notify('success', 'Schedule block removed.');
    },
    [userId, notify]
  );

  const updateCopilotPreferences = useCallback(
    async (updates: Partial<CopilotPreferences>) => {
      const next = { ...copilotPreferences, ...updates };
      setCopilotPreferences(next);
      try {
        await copilotService.savePreferences(next, userId);
        notify('success', 'Study preferences saved.');
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Failed to save preferences.');
      }
    },
    [copilotPreferences, userId, notify]
  );

  const saveCopilotReport = useCallback(
    async (report: CopilotReport) => {
      const saved = await copilotService.saveReport(report, userId);
      setCopilotReports(prev => [saved, ...prev]);
      return saved;
    },
    [userId]
  );

  const resetAllData = useCallback(() => {
    setTasks([]);
    setProjects([]);
    setGoals([]);
    setAchievements(INITIAL_ACHIEVEMENTS);
    setProfileState(DEFAULT_PROFILE);
    localStorage.removeItem('taskmate_tasks');
    localStorage.removeItem('taskmate_projects');
    localStorage.removeItem('taskmate_goals');
    localStorage.removeItem('taskmate_achievements');
    localStorage.removeItem('taskmate_profile');
    setMessages([
      {
        id: `welcome-msg-${Date.now()}`,
        sender: 'bot',
        text: getInitialGreeting(DEFAULT_PROFILE.name),
        timestamp: new Date().toISOString(),
        type: 'options',
        options: ['Start Task', 'Show Tasks', 'Statistics'],
      },
    ]);
    notify('success', 'Local workspace data reset.');
  }, [notify]);

  return (
    <AppContext.Provider
      value={{
        tasks,
        projects,
        goals,
        scheduleBlocks,
        taskSessions,
        copilotPreferences,
        copilotReports,
        messages,
        theme,
        activeTab,
        profile,
        stats,
        achievements: unlockedAchievements,
        loadingData,
        dataError,
        deferredPrompt,
        isInstalled,
        selectedGoalId,
        setSelectedGoalId,
        setActiveTab,
        setTheme,
        notify,
        refreshData,
        createTask,
        addTask,
        updateTask,
        changeTaskStatus,
        startTask,
        completeTask,
        reopenTask,
        duplicateTask,
        deleteTask,
        toggleSubtask,
        createProject,
        updateProject,
        deleteProject,
        createGoal,
        updateGoal,
        deleteGoal,
        updateProfile,
        addScheduleBlocks,
        updateScheduleBlock,
        deleteScheduleBlock,
        updateCopilotPreferences,
        saveCopilotReport,
        addChatMessage,
        clearChat,
        resetAllData,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
