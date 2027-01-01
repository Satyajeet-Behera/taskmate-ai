import { supabase } from '../lib/supabase';
import type { Goal, GoalInput } from '../types';

const LOCAL_KEY = 'taskmate_goals';

interface DbGoalRow {
  id: string;
  user_id: string;
  project_id: string | null;
  title: string;
  description: string;
  timeframe: Goal['timeframe'];
  target_date: string | null;
  status: Goal['status'];
  created_at: string;
  updated_at: string;
}

const mapDbToGoal = (row: DbGoalRow): Goal => ({
  id: row.id,
  userId: row.user_id,
  projectId: row.project_id,
  title: row.title,
  description: row.description || '',
  timeframe: row.timeframe || 'weekly',
  targetDate: row.target_date,
  status: row.status || 'active',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const readLocal = (): Goal[] => {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeLocal = (goals: Goal[]) => {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(goals));
};

export const goalService = {
  async list(userId?: string): Promise<Goal[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data as DbGoalRow[]).map(mapDbToGoal);
    }
    return readLocal();
  },

  async create(input: GoalInput, userId?: string): Promise<Goal> {
    const now = new Date().toISOString();
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('goals')
        .insert({
          user_id: userId,
          project_id: input.projectId ?? null,
          title: input.title.trim(),
          description: input.description?.trim() ?? '',
          timeframe: input.timeframe ?? 'weekly',
          target_date: input.targetDate ?? null,
          status: input.status ?? 'active',
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToGoal(data as DbGoalRow);
    }

    const goal: Goal = {
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
      projectId: input.projectId ?? null,
      title: input.title.trim(),
      description: input.description?.trim() ?? '',
      timeframe: input.timeframe ?? 'weekly',
      targetDate: input.targetDate ?? null,
      status: input.status ?? 'active',
      createdAt: now,
      updatedAt: now,
    };
    const current = readLocal();
    writeLocal([goal, ...current]);
    return goal;
  },

  async update(id: string, updates: Partial<Goal>, userId?: string): Promise<Goal> {
    const now = new Date().toISOString();
    if (supabase && userId) {
      const payload: Record<string, unknown> = {};
      if (updates.title !== undefined) payload.title = updates.title.trim();
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.timeframe !== undefined) payload.timeframe = updates.timeframe;
      if (updates.targetDate !== undefined) payload.target_date = updates.targetDate;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.projectId !== undefined) payload.project_id = updates.projectId;

      const { data, error } = await supabase
        .from('goals')
        .update(payload)
        .eq('id', id)
        .eq('user_id', userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToGoal(data as DbGoalRow);
    }

    const current = readLocal();
    let updated: Goal | null = null;
    const next = current.map(g => {
      if (g.id !== id) return g;
      updated = { ...g, ...updates, updatedAt: now };
      return updated;
    });
    if (!updated) throw new Error('Goal not found.');
    writeLocal(next);
    return updated;
  },

  async remove(id: string, userId?: string): Promise<void> {
    if (supabase && userId) {
      const { error } = await supabase.from('goals').delete().eq('id', id).eq('user_id', userId);
      if (error) throw new Error(error.message);
      return;
    }
    writeLocal(readLocal().filter(g => g.id !== id));
  },
};
