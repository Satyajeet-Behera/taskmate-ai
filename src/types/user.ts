export type FirstDayOfWeek = 'sunday' | 'monday';
export type TimeFormat = '12h' | '24h';
export type TaskViewMode = 'list' | 'kanban';
export type ThemeMode = 'dark' | 'light';

export type TabType = 'dashboard' | 'tasks' | 'projects-goals' | 'settings' | 'chat';

export interface UserProfile {
  id?: string;
  name: string;
  email?: string;
  dailyTarget: number;
  firstDayOfWeek: FirstDayOfWeek;
  timeFormat: TimeFormat;
  defaultTaskView: TaskViewMode;
}

export interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  type?: 'text' | 'options' | 'tasks-list' | 'stats';
  options?: string[];
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlockedAt?: string;
}

export interface DashboardStats {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  tasksCompletedToday: number;
  dailyTargetProgress: number;
}
