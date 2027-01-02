import { supabase } from '../lib/supabase';
import type {
  CopilotConversation,
  CopilotMessage,
  CopilotPreferences,
  CopilotReport,
  CopilotStructuredPayload,
} from '../types';
import { DEFAULT_COPILOT_PREFERENCES } from '../utils/planningEngine';

const LOCAL_CONVS_KEY = 'taskmate_copilot_conversations';
const LOCAL_MSGS_KEY = 'taskmate_copilot_messages';
const LOCAL_PREFS_KEY = 'taskmate_copilot_preferences';
const LOCAL_REPORTS_KEY = 'taskmate_copilot_reports';

const readJson = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key: string, value: unknown) => {
  localStorage.setItem(key, JSON.stringify(value));
};

export const copilotService = {
  async listConversations(userId?: string): Promise<CopilotConversation[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('copilot_conversations')
        .select('*')
        .eq('user_id', userId)
        .order('last_message_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        title: String(r.title),
        lastMessageAt: String(r.last_message_at),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
    }
    return readJson<CopilotConversation[]>(LOCAL_CONVS_KEY, []).sort((a, b) =>
      b.lastMessageAt.localeCompare(a.lastMessageAt)
    );
  },

  async createConversation(title: string, userId?: string): Promise<CopilotConversation> {
    const now = new Date().toISOString();
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('copilot_conversations')
        .insert({ user_id: userId, title: title.slice(0, 80) || 'New Conversation', last_message_at: now })
        .select()
        .single();
      if (error) throw new Error(error.message);
      return {
        id: data.id,
        title: data.title,
        lastMessageAt: data.last_message_at,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    }
    const conv: CopilotConversation = {
      id: crypto.randomUUID ? crypto.randomUUID() : `conv-${Date.now()}`,
      title: title.slice(0, 80) || 'New Conversation',
      lastMessageAt: now,
      createdAt: now,
      updatedAt: now,
    };
    const existing = readJson<CopilotConversation[]>(LOCAL_CONVS_KEY, []);
    writeJson(LOCAL_CONVS_KEY, [conv, ...existing]);
    return conv;
  },

  async deleteConversation(conversationId: string, userId?: string): Promise<void> {
    if (supabase && userId) {
      const { error } = await supabase
        .from('copilot_conversations')
        .delete()
        .eq('id', conversationId)
        .eq('user_id', userId);
      if (error) throw new Error(error.message);
      return;
    }
    writeJson(
      LOCAL_CONVS_KEY,
      readJson<CopilotConversation[]>(LOCAL_CONVS_KEY, []).filter(c => c.id !== conversationId)
    );
    writeJson(
      LOCAL_MSGS_KEY,
      readJson<CopilotMessage[]>(LOCAL_MSGS_KEY, []).filter(m => m.conversationId !== conversationId)
    );
  },

  async listMessages(conversationId: string, userId?: string): Promise<CopilotMessage[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('copilot_messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data || []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        conversationId: String(r.conversation_id),
        role: r.role as CopilotMessage['role'],
        content: String(r.content),
        structuredPayload: (r.structured_payload as CopilotStructuredPayload | null) ?? null,
        createdAt: String(r.created_at),
      }));
    }
    return readJson<CopilotMessage[]>(LOCAL_MSGS_KEY, []).filter(
      m => m.conversationId === conversationId
    );
  },

  async saveMessage(
    msg: Omit<CopilotMessage, 'id' | 'createdAt'>,
    userId?: string
  ): Promise<CopilotMessage> {
    const now = new Date().toISOString();
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('copilot_messages')
        .insert({
          conversation_id: msg.conversationId,
          user_id: userId,
          role: msg.role,
          content: msg.content,
          structured_payload: msg.structuredPayload ?? null,
        })
        .select()
        .single();
      if (error) throw new Error(error.message);

      await supabase
        .from('copilot_conversations')
        .update({ last_message_at: now })
        .eq('id', msg.conversationId)
        .eq('user_id', userId);

      return {
        id: data.id,
        conversationId: data.conversation_id,
        role: data.role,
        content: data.content,
        structuredPayload: data.structured_payload ?? null,
        createdAt: data.created_at,
      };
    }

    const saved: CopilotMessage = {
      id: crypto.randomUUID ? crypto.randomUUID() : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      conversationId: msg.conversationId,
      role: msg.role,
      content: msg.content,
      structuredPayload: msg.structuredPayload ?? null,
      createdAt: now,
    };
    const allMsgs = readJson<CopilotMessage[]>(LOCAL_MSGS_KEY, []);
    writeJson(LOCAL_MSGS_KEY, [...allMsgs, saved]);

    const convs = readJson<CopilotConversation[]>(LOCAL_CONVS_KEY, []);
    writeJson(
      LOCAL_CONVS_KEY,
      convs.map(c => (c.id === msg.conversationId ? { ...c, lastMessageAt: now, updatedAt: now } : c))
    );
    return saved;
  },

  async updateMessagePayload(
    messageId: string,
    payload: CopilotStructuredPayload,
    userId?: string
  ): Promise<void> {
    if (supabase && userId) {
      await supabase
        .from('copilot_messages')
        .update({ structured_payload: payload })
        .eq('id', messageId)
        .eq('user_id', userId);
      return;
    }
    const allMsgs = readJson<CopilotMessage[]>(LOCAL_MSGS_KEY, []);
    writeJson(
      LOCAL_MSGS_KEY,
      allMsgs.map(m => (m.id === messageId ? { ...m, structuredPayload: payload } : m))
    );
  },

  async getPreferences(userId?: string): Promise<CopilotPreferences> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('copilot_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (!error && data) {
        return {
          timezone: data.timezone || DEFAULT_COPILOT_PREFERENCES.timezone,
          preferredStudyDuration: data.preferred_study_duration ?? 50,
          preferredBreakDuration: data.preferred_break_duration ?? 10,
          availabilityWindows: data.availability_windows || DEFAULT_COPILOT_PREFERENCES.availabilityWindows,
          preferredWorkingTimes: data.preferred_working_times || DEFAULT_COPILOT_PREFERENCES.preferredWorkingTimes,
          preferredSchedulingStyle: data.preferred_scheduling_style || 'balanced',
          studyPreferencesNotes: data.study_preferences_notes || '',
          updatedAt: data.updated_at,
        };
      }
    }
    return {
      ...DEFAULT_COPILOT_PREFERENCES,
      ...readJson<Partial<CopilotPreferences>>(LOCAL_PREFS_KEY, {}),
    };
  },

  async savePreferences(prefs: CopilotPreferences, userId?: string): Promise<CopilotPreferences> {
    writeJson(LOCAL_PREFS_KEY, prefs);
    if (supabase && userId) {
      const { error } = await supabase.from('copilot_preferences').upsert({
        user_id: userId,
        timezone: prefs.timezone,
        preferred_study_duration: prefs.preferredStudyDuration,
        preferred_break_duration: prefs.preferredBreakDuration,
        availability_windows: prefs.availabilityWindows,
        preferred_working_times: prefs.preferredWorkingTimes,
        preferred_scheduling_style: prefs.preferredSchedulingStyle,
        study_preferences_notes: prefs.studyPreferencesNotes,
      });
      if (error) throw new Error(error.message);
    }
    return prefs;
  },

  async listReports(userId?: string): Promise<CopilotReport[]> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('copilot_reports')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw new Error(error.message);
      return (data || []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        reportType: r.report_type as 'daily' | 'weekly',
        periodStart: String(r.period_start),
        periodEnd: String(r.period_end),
        metrics: r.metrics as CopilotReport['metrics'],
        summary: String(r.summary),
        recommendations: Array.isArray(r.recommendations) ? r.recommendations.map(String) : [],
        createdAt: String(r.created_at),
      }));
    }
    return readJson<CopilotReport[]>(LOCAL_REPORTS_KEY, []);
  },

  async saveReport(report: CopilotReport, userId?: string): Promise<CopilotReport> {
    if (supabase && userId) {
      const { data, error } = await supabase
        .from('copilot_reports')
        .insert({
          user_id: userId,
          report_type: report.reportType,
          period_start: report.periodStart,
          period_end: report.periodEnd,
          metrics: report.metrics,
          summary: report.summary,
          recommendations: report.recommendations,
        })
        .select()
        .single();
      if (!error && data) {
        return { ...report, id: data.id, createdAt: data.created_at };
      }
    }
    const existing = readJson<CopilotReport[]>(LOCAL_REPORTS_KEY, []);
    writeJson(LOCAL_REPORTS_KEY, [report, ...existing].slice(0, 20));
    return report;
  },

  async invokeGatewayChat(params: {
    message: string;
    conversationId: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
  }): Promise<{ replyText: string; structuredPayload: CopilotStructuredPayload | null } | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.functions.invoke('taskmate-copilot', {
      body: {
        action: 'chat',
        message: params.message,
        conversationId: params.conversationId,
        history: params.history,
      },
    });
    if (error || !data || data.error) {
      return null;
    }
    return {
      replyText: String(data.replyText || ''),
      structuredPayload: (data.structuredPayload as CopilotStructuredPayload | null) ?? null,
    };
  },

  async confirmRemoteProposal(proposalId: string, overridePayload?: unknown): Promise<boolean> {
    if (!supabase || proposalId.startsWith('local-')) return false;
    const { data, error } = await supabase.functions.invoke('taskmate-copilot', {
      body: { action: 'confirm_proposal', proposalId, overridePayload },
    });
    return !error && Boolean(data?.ok);
  },

  async rejectRemoteProposal(proposalId: string): Promise<void> {
    if (!supabase || proposalId.startsWith('local-')) return;
    await supabase.functions.invoke('taskmate-copilot', {
      body: { action: 'reject_proposal', proposalId },
    });
  },
};
