import { supabase } from '../lib/supabase';
import type { ScheduleBlock, ScheduleBlockStatus, TaskSession } from '../types';
import { findScheduleConflict } from '../utils/planningEngine';

const LOCAL_BLOCKS_KEY = 'taskmate_schedule_blocks';
const LOCAL_SESSIONS_KEY = 'taskmate_task_sessions';

interface DbScheduleRow {
  id: string;
  user_id: string;
  task_id: string | null;
  title: string;
  start_at: string;
  end_at: string;
  status: ScheduleBlockStatus;
  source: 'copilot' | 'manual';
  created_at: string;
  updated_at: string;
}

const mapDbToBlock = (r: DbScheduleRow): ScheduleBlock => ({
  id: r.id,
  userId: r.user_id,
  taskId: r.task_id,
  title: r.title,
  startAt: r.start_at,
  endAt: r.end_at,
  status: r.status,
  source: r.source,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const readLocalBlocks = (): ScheduleBlock[] => {
  try {
    const raw = localStorage.getItem(LOCAL_BLOCKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeLocalBlocks = (blocks: ScheduleBlock[]) => {
  localStorage.setItem(LOCAL_BLOCKS_KEY, JSON.stringify(blocks));
};

const readLocalSessions = (): TaskSession[] => {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const writeLocalSessions = (sessions: TaskSession[]) => {
  localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(sessions));
};

export const scheduleService = {
  async listBlocks(userId?: string): Promise<ScheduleBlock[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('schedule_blocks')
        .select('*')
        .eq('user_id', userId)
        .order('start_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data as DbScheduleRow[]).map(mapDbToBlock);
    }
    return readLocalBlocks().sort((a, b) => a.startAt.localeCompare(b.startAt));
  },

  async createBlocks(
    blocks: Array<{ taskId?: string | null; title: string; startAt: string; endAt: string; source?: 'copilot' | 'manual' }>,
    userId?: string
  ): Promise<ScheduleBlock[]> {
    if (blocks.length === 0) return [];

    if (supabase && userId) {
      const rows = blocks.map(b => ({
        user_id: userId,
        task_id: b.taskId ?? null,
        title: b.title.trim(),
        start_at: b.startAt,
        end_at: b.endAt,
        status: 'planned',
        source: b.source ?? 'copilot',
      }));
      const { data, error } = await supabase.from('schedule_blocks').insert(rows).select();
      if (error) throw new Error(error.message);
      return (data as DbScheduleRow[]).map(mapDbToBlock);
    }

    const existing = readLocalBlocks();
    const created: ScheduleBlock[] = [];
    const now = new Date().toISOString();

    for (const b of blocks) {
      const conflict = findScheduleConflict(b.startAt, b.endAt, [...existing, ...created]);
      if (conflict) {
        throw new Error(`Schedule overlap with "${conflict.title}".`);
      }
      created.push({
        id: crypto.randomUUID ? crypto.randomUUID() : `sb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        taskId: b.taskId ?? null,
        title: b.title.trim(),
        startAt: b.startAt,
        endAt: b.endAt,
        status: 'planned',
        source: b.source ?? 'copilot',
        createdAt: now,
        updatedAt: now,
      });
    }

    writeLocalBlocks([...existing, ...created]);
    return created;
  },

  async updateBlock(id: string, updates: Partial<ScheduleBlock>, userId?: string): Promise<ScheduleBlock> {
    if (supabase && userId) {
      const payload: Record<string, unknown> = {};
      if (updates.title !== undefined) payload.title = updates.title;
      if (updates.startAt !== undefined) payload.start_at = updates.startAt;
      if (updates.endAt !== undefined) payload.end_at = updates.endAt;
      if (updates.status !== undefined) payload.status = updates.status;

      const { data, error } = await supabase
        .from('schedule_blocks')
        .update(payload)
        .eq('id', id)
        .eq('user_id', userId)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return mapDbToBlock(data as DbScheduleRow);
    }

    const current = readLocalBlocks();
    const target = current.find(b => b.id === id);
    if (!target) throw new Error('Schedule block not found.');

    const nextStart = updates.startAt ?? target.startAt;
    const nextEnd = updates.endAt ?? target.endAt;
    const nextStatus = updates.status ?? target.status;

    if (nextStatus === 'planned' || nextStatus === 'in_progress') {
      const conflict = findScheduleConflict(nextStart, nextEnd, current, id);
      if (conflict) {
        throw new Error(`Schedule overlap with "${conflict.title}".`);
      }
    }

    const updated: ScheduleBlock = {
      ...target,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    writeLocalBlocks(current.map(b => (b.id === id ? updated : b)));
    return updated;
  },

  async deleteBlock(id: string, userId?: string): Promise<void> {
    if (supabase && userId) {
      const { error } = await supabase.from('schedule_blocks').delete().eq('id', id).eq('user_id', userId);
      if (error) throw new Error(error.message);
      return;
    }
    writeLocalBlocks(readLocalBlocks().filter(b => b.id !== id));
  },

  async listSessions(userId?: string): Promise<TaskSession[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('task_sessions')
        .select('*')
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return (data || []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        taskId: String(r.task_id),
        startedAt: String(r.started_at),
        endedAt: r.ended_at ? String(r.ended_at) : undefined,
        durationMinutes: typeof r.duration_minutes === 'number' ? r.duration_minutes : undefined,
        status: (r.status as TaskSession['status']) || 'completed',
      }));
    }
    return readLocalSessions();
  },

  async recordSessionStart(taskId: string, userId?: string): Promise<void> {
    const nowIso = new Date().toISOString();
    if (supabase && userId) {
      await supabase.from('task_sessions').insert({
        user_id: userId,
        task_id: taskId,
        started_at: nowIso,
        status: 'active',
      });
      return;
    }
    const sessions = readLocalSessions();
    sessions.unshift({
      id: `sess-${Date.now()}`,
      taskId,
      startedAt: nowIso,
      status: 'active',
    });
    writeLocalSessions(sessions.slice(0, 200));
  },

  async recordSessionEnd(taskId: string, durationMinutes: number | null, userId?: string): Promise<void> {
    const nowIso = new Date().toISOString();
    if (supabase && userId) {
      await supabase
        .from('task_sessions')
        .update({ ended_at: nowIso, duration_minutes: durationMinutes, status: 'completed' })
        .eq('task_id', taskId)
        .eq('user_id', userId)
        .eq('status', 'active');
      return;
    }
    const sessions = readLocalSessions();
    writeLocalSessions(
      sessions.map(s =>
        s.taskId === taskId && s.status === 'active'
          ? { ...s, endedAt: nowIso, durationMinutes: durationMinutes ?? undefined, status: 'completed' }
          : s
      )
    );
  },
};
