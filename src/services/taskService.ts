import { supabase } from '../lib/supabase';
import type { Task, TaskInput } from '../types';
import { normalizeLegacyTask } from '../utils/taskUtils';

const LOCAL_KEY = 'taskmate_tasks';

interface DbTaskRow {
  id: string;
  user_id: string;
  project_id: string | null;
  goal_id: string | null;
  title: string;
  description: string;
  priority: Task['priority'];
  status: Task['status'];
  due_date: string | null;
  due_time: string | null;
  estimated_minutes: number | null;
  category: string;
  tags: string[];
  subtasks: Task['subtasks'];
  started_time: string | null;
  completed_time: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

const mapDbToTask = (row: DbTaskRow): Task => ({
  id: row.id,
  userId: row.user_id,
  projectId: row.project_id,
  goalId: row.goal_id,
  title: row.title,
  description: row.description || '',
  priority: row.priority || 'medium',
  status: row.status || 'todo',
  dueDate: row.due_date,
  dueTime: row.due_time,
  estimatedMinutes: row.estimated_minutes,
  category: row.category || 'General',
  tags: Array.isArray(row.tags) ? row.tags : [],
  subtasks: Array.isArray(row.subtasks) ? row.subtasks : [],
  createdDate: row.created_at,
  startedTime: row.started_time ?? undefined,
  completedTime: row.completed_time ?? undefined,
  updatedAt: row.updated_at,
  position: row.position,
});

const readLocalTasks = (): Task[] => {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeLegacyTask) : [];
  } catch {
    return [];
  }
};

const writeLocalTasks = (tasks: Task[]) => {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(tasks));
};

export const taskService = {
  async list(userId?: string): Promise<Task[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data as DbTaskRow[]).map(mapDbToTask);
    }
    return readLocalTasks();
  },

  async create(input: TaskInput, userId?: string): Promise<Task> {
    const now = new Date().toISOString();
    const status = input.status ?? 'todo';
    const startedTime = status === 'in_progress' ? now : undefined;
    const completedTime = status === 'completed' ? now : undefined;

    if (supabase && userId) {
      const payload = {
        user_id: userId,
        project_id: input.projectId ?? null,
        goal_id: input.goalId ?? null,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        priority: input.priority ?? 'medium',
        status,
        due_date: input.dueDate ?? null,
        due_time: input.dueTime ?? null,
        estimated_minutes: input.estimatedMinutes ?? null,
        category: input.category?.trim() || 'General',
        tags: input.tags ?? [],
        subtasks: input.subtasks ?? [],
        started_time: startedTime ?? null,
        completed_time: completedTime ?? null,
      };
      const { data, error } = await supabase.from('tasks').insert(payload).select().single();
      if (error) throw new Error(error.message);
      return mapDbToTask(data as DbTaskRow);
    }

    const newTask: Task = {
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
      projectId: input.projectId ?? null,
      goalId: input.goalId ?? null,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      priority: input.priority ?? 'medium',
      status,
      dueDate: input.dueDate ?? null,
      dueTime: input.dueTime ?? null,
      estimatedMinutes: input.estimatedMinutes ?? null,
      category: input.category?.trim() || 'General',
      tags: input.tags ?? [],
      subtasks: input.subtasks ?? [],
      createdDate: now,
      startedTime,
      completedTime,
      updatedAt: now,
    };
    const current = readLocalTasks();
    writeLocalTasks([newTask, ...current]);
    return newTask;
  },

  async update(id: string, updates: Partial<Task>, userId?: string): Promise<Task> {
    const now = new Date().toISOString();

    if (supabase && userId) {
      const payload: Record<string, unknown> = {};
      if (updates.title !== undefined) payload.title = updates.title.trim();
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.priority !== undefined) payload.priority = updates.priority;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.dueDate !== undefined) payload.due_date = updates.dueDate;
      if (updates.dueTime !== undefined) payload.due_time = updates.dueTime;
      if (updates.estimatedMinutes !== undefined) payload.estimated_minutes = updates.estimatedMinutes;
      if (updates.category !== undefined) payload.category = updates.category;
      if (updates.tags !== undefined) payload.tags = updates.tags;
      if (updates.subtasks !== undefined) payload.subtasks = updates.subtasks;
      if (updates.projectId !== undefined) payload.project_id = updates.projectId;
      if (updates.goalId !== undefined) payload.goal_id = updates.goalId;
      if ('startedTime' in updates) payload.started_time = updates.startedTime ?? null;
      if ('completedTime' in updates) payload.completed_time = updates.completedTime ?? null;

      const { data, error } = await supabase
        .from('tasks')
        .update(payload)
        .eq('id', id)
        .eq('user_id', userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToTask(data as DbTaskRow);
    }

    const current = readLocalTasks();
    let updatedTask: Task | null = null;
    const next = current.map(t => {
      if (t.id !== id) return t;
      updatedTask = { ...t, ...updates, updatedAt: now };
      return updatedTask;
    });
    if (!updatedTask) throw new Error('Task not found.');
    writeLocalTasks(next);
    return updatedTask;
  },

  async remove(id: string, userId?: string): Promise<void> {
    if (supabase && userId) {
      const { error } = await supabase.from('tasks').delete().eq('id', id).eq('user_id', userId);
      if (error) throw new Error(error.message);
      return;
    }
    const current = readLocalTasks();
    writeLocalTasks(current.filter(t => t.id !== id));
  },

  saveLocalSnapshot(tasks: Task[]) {
    writeLocalTasks(tasks);
  },
};
