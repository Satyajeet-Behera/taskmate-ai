export type TaskPriority = 'critical' | 'high' | 'medium' | 'low';

export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  userId?: string;
  projectId?: string | null;
  goalId?: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string | null; // YYYY-MM-DD
  dueTime?: string | null; // HH:mm
  estimatedMinutes?: number | null;
  category: string;
  tags: string[];
  subtasks: Subtask[];
  createdDate: string; // ISO string
  startedTime?: string; // ISO string
  completedTime?: string; // ISO string
  updatedAt?: string; // ISO string
  position?: number;
}

export interface TaskInput {
  title: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
  dueTime?: string | null;
  estimatedMinutes?: number | null;
  category?: string;
  tags?: string[];
  subtasks?: Subtask[];
  projectId?: string | null;
  goalId?: string | null;
}

export type TaskSortField = 'createdDate' | 'dueDate' | 'priority' | 'title';
export type SortDirection = 'asc' | 'desc';

export interface TaskFilter {
  search: string;
  status: TaskStatus | 'all';
  priority: TaskPriority | 'all';
  category: string;
  projectId: string;
  overdueOnly: boolean;
  todayOnly: boolean;
}
