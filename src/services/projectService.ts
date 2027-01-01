import { supabase } from '../lib/supabase';
import type { Project, ProjectInput } from '../types';

const LOCAL_KEY = 'taskmate_projects';

interface DbProjectRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  color: string;
  status: Project['status'];
  deadline: string | null;
  created_at: string;
  updated_at: string;
}

const mapDbToProject = (row: DbProjectRow): Project => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  description: row.description || '',
  color: row.color || '#8b5cf6',
  status: row.status || 'active',
  deadline: row.deadline,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const readLocal = (): Project[] => {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeLocal = (projects: Project[]) => {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(projects));
};

export const projectService = {
  async list(userId?: string): Promise<Project[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data as DbProjectRow[]).map(mapDbToProject);
    }
    return readLocal();
  },

  async create(input: ProjectInput, userId?: string): Promise<Project> {
    const now = new Date().toISOString();
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('projects')
        .insert({
          user_id: userId,
          name: input.name.trim(),
          description: input.description?.trim() ?? '',
          color: input.color ?? '#8b5cf6',
          status: input.status ?? 'active',
          deadline: input.deadline ?? null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToProject(data as DbProjectRow);
    }

    const project: Project = {
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      color: input.color ?? '#8b5cf6',
      status: input.status ?? 'active',
      deadline: input.deadline ?? null,
      createdAt: now,
      updatedAt: now,
    };
    const current = readLocal();
    writeLocal([project, ...current]);
    return project;
  },

  async update(id: string, updates: Partial<Project>, userId?: string): Promise<Project> {
    const now = new Date().toISOString();
    if (supabase && userId) {
      const payload: Record<string, unknown> = {};
      if (updates.name !== undefined) payload.name = updates.name.trim();
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.color !== undefined) payload.color = updates.color;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.deadline !== undefined) payload.deadline = updates.deadline;

      const { data, error } = await supabase
        .from('projects')
        .update(payload)
        .eq('id', id)
        .eq('user_id', userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToProject(data as DbProjectRow);
    }

    const current = readLocal();
    let updated: Project | null = null;
    const next = current.map(p => {
      if (p.id !== id) return p;
      updated = { ...p, ...updates, updatedAt: now };
      return updated;
    });
    if (!updated) throw new Error('Project not found.');
    writeLocal(next);
    return updated;
  },

  async remove(id: string, userId?: string): Promise<void> {
    if (supabase && userId) {
      const { error } = await supabase.from('projects').delete().eq('id', id).eq('user_id', userId);
      if (error) throw new Error(error.message);
      return;
    }
    writeLocal(readLocal().filter(p => p.id !== id));
  },
};
