import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import type {
  CopilotConversation,
  CopilotMessage,
  CopilotPreferences,
  CopilotStructuredPayload,
  PriorityRecommendation,
  ProposedScheduleBlockDraft,
  ProposedTaskDraft,
} from '../types';
import { copilotService } from '../services/copilotService';
import { runLocalCopilotFallback } from '../utils/copilotLocalEngine';

export const SUGGESTED_PROMPTS = [
  'Plan my day',
  'What should I prioritise?',
  'Analyse my pending tasks',
  'Help me prepare for an examination',
  'Break down my project',
  'Create tasks from my goals',
  'Review my productivity',
];

export const useCopilot = () => {
  const { user } = useAuth();
  const userId = user?.id;
  const {
    tasks,
    projects,
    goals,
    scheduleBlocks,
    taskSessions,
    copilotPreferences,
    createTask,
    updateTask,
    changeTaskStatus,
    addScheduleBlocks,
    updateCopilotPreferences,
    saveCopilotReport,
    refreshData,
    notify,
  } = useApp();

  const [conversations, setConversations] = useState<CopilotConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [modeLabel, setModeLabel] = useState<'cloud' | 'local'>(userId ? 'cloud' : 'local');
  const [error, setError] = useState<string | null>(null);

  // Load conversation list on mount / user change
  useEffect(() => {
    let cancelled = false;
    copilotService
      .listConversations(userId)
      .then(async list => {
        if (cancelled) return;
        setConversations(list);
        if (list.length > 0) {
          setActiveConversationId(list[0].id);
          const msgs = await copilotService.listMessages(list[0].id, userId);
          if (!cancelled) setMessages(msgs);
        } else {
          setActiveConversationId(null);
          setMessages([]);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Could not load conversation history.');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const selectConversation = useCallback(
    async (convId: string) => {
      setActiveConversationId(convId);
      setIsLoadingHistory(true);
      try {
        const msgs = await copilotService.listMessages(convId, userId);
        setMessages(msgs);
      } finally {
        setIsLoadingHistory(false);
      }
    },
    [userId]
  );

  const startNewConversation = useCallback(async () => {
    const conv = await copilotService.createConversation('New Conversation', userId);
    setConversations(prev => [conv, ...prev]);
    setActiveConversationId(conv.id);
    setMessages([]);
    setError(null);
    return conv;
  }, [userId]);

  const deleteConversation = useCallback(
    async (convId: string) => {
      await copilotService.deleteConversation(convId, userId);
      const remaining = conversations.filter(c => c.id !== convId);
      setConversations(remaining);
      if (activeConversationId === convId) {
        if (remaining.length > 0) {
          await selectConversation(remaining[0].id);
        } else {
          setActiveConversationId(null);
          setMessages([]);
        }
      }
      notify('success', 'Conversation deleted.');
    },
    [conversations, activeConversationId, userId, selectConversation, notify]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isSending) return;

      setError(null);
      setIsSending(true);

      try {
        let convId = activeConversationId;
        if (!convId) {
          const title = text.slice(0, 48);
          const conv = await copilotService.createConversation(title, userId);
          setConversations(prev => [conv, ...prev]);
          convId = conv.id;
          setActiveConversationId(convId);
        }

        const userMsg = await copilotService.saveMessage(
          { conversationId: convId, role: 'user', content: text, structuredPayload: null },
          userId
        );
        setMessages(prev => [...prev, userMsg]);

        const historyPayload = messages.slice(-8).map(m => ({
          role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.content,
        }));

        let replyText = '';
        let structuredPayload: CopilotStructuredPayload | null = null;

        // Try secure Supabase Edge Function + Gemini first when authenticated
        const remote = userId
          ? await copilotService.invokeGatewayChat({
              message: text,
              conversationId: convId,
              history: historyPayload,
            })
          : null;

        if (remote) {
          setModeLabel('cloud');
          replyText = remote.replyText;
          structuredPayload = remote.structuredPayload;
          if (structuredPayload?.kind === 'action_confirmation') {
            await refreshData();
          }
        } else {
          setModeLabel('local');
          const localRes = runLocalCopilotFallback({
            message: text,
            tasks,
            projects,
            goals,
            scheduleBlocks,
            preferences: copilotPreferences,
            sessions: taskSessions,
          });
          replyText = localRes.replyText;
          structuredPayload = localRes.structuredPayload;

          if (localRes.executeAction?.type === 'start_task') {
            await changeTaskStatus(localRes.executeAction.taskId, 'in_progress');
          } else if (localRes.executeAction?.type === 'complete_task') {
            await changeTaskStatus(localRes.executeAction.taskId, 'completed');
          }

          if (structuredPayload?.kind === 'productivity_insight' && structuredPayload.report) {
            await saveCopilotReport(structuredPayload.report);
          }
        }

        const botMsg = await copilotService.saveMessage(
          {
            conversationId: convId,
            role: 'assistant',
            content: replyText,
            structuredPayload,
          },
          userId
        );
        setMessages(prev => [...prev, botMsg]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to process request.';
        setError(msg);
        notify('error', msg);
      } finally {
        setIsSending(false);
      }
    },
    [
      isSending,
      activeConversationId,
      userId,
      messages,
      tasks,
      projects,
      goals,
      scheduleBlocks,
      copilotPreferences,
      taskSessions,
      changeTaskStatus,
      saveCopilotReport,
      refreshData,
      notify,
    ]
  );

  const updateMessagePayloadState = useCallback(
    async (messageId: string, nextPayload: CopilotStructuredPayload) => {
      setMessages(prev =>
        prev.map(m => (m.id === messageId ? { ...m, structuredPayload: nextPayload } : m))
      );
      await copilotService.updateMessagePayload(messageId, nextPayload, userId);
    },
    [userId]
  );

  const approveTaskProposal = useCallback(
    async (messageId: string, proposalId: string, drafts: ProposedTaskDraft[]) => {
      const selected = drafts.filter(d => d.selected !== false);
      if (selected.length === 0) {
        notify('error', 'Select at least one task to create.');
        return;
      }

      const remoteConfirmed = await copilotService.confirmRemoteProposal(proposalId, {
        tasks: selected,
      });

      if (remoteConfirmed) {
        await refreshData();
        notify('success', `Created ${selected.length} task(s).`);
      } else {
        for (const d of selected) {
          await createTask({
            title: d.title,
            description: d.description,
            priority: d.priority,
            dueDate: d.dueDate ?? null,
            dueTime: d.dueTime ?? null,
            estimatedMinutes: d.estimatedMinutes ?? null,
            category: d.category || 'General',
            projectId: d.projectId ?? null,
            goalId: d.goalId ?? null,
          });
        }
      }

      await updateMessagePayloadState(messageId, {
        kind: 'task_proposals',
        proposalId,
        status: 'executed',
        tasks: drafts,
      });
    },
    [createTask, refreshData, notify, updateMessagePayloadState]
  );

  const approveScheduleProposal = useCallback(
    async (
      messageId: string,
      proposalId: string,
      blocks: ProposedScheduleBlockDraft[],
      unscheduledTaskTitles: string[],
      explanation: string
    ) => {
      if (blocks.length === 0) return;

      const remoteConfirmed = await copilotService.confirmRemoteProposal(proposalId, { blocks });
      if (remoteConfirmed) {
        await refreshData();
        notify('success', `Scheduled ${blocks.length} study session(s).`);
      } else {
        await addScheduleBlocks(
          blocks.map(b => ({
            taskId: b.taskId ?? null,
            title: b.title,
            startAt: b.startAt,
            endAt: b.endAt,
            source: 'copilot',
          }))
        );
      }

      await updateMessagePayloadState(messageId, {
        kind: 'schedule_proposal',
        proposalId,
        status: 'executed',
        blocks,
        unscheduledTaskTitles,
        explanation,
      });
    },
    [addScheduleBlocks, refreshData, notify, updateMessagePayloadState]
  );

  const acceptPriorityRecommendations = useCallback(
    async (messageId: string, proposalId: string, recs: PriorityRecommendation[]) => {
      for (const rec of recs) {
        await updateTask(rec.taskId, { priority: rec.recommendedPriority });
      }
      notify('success', `Updated ${recs.length} task priority recommendation(s).`);
      await updateMessagePayloadState(messageId, {
        kind: 'priority_recommendations',
        proposalId,
        status: 'executed',
        recommendations: recs,
      });
    },
    [updateTask, notify, updateMessagePayloadState]
  );

  const approvePreferenceProposal = useCallback(
    async (
      messageId: string,
      proposalId: string,
      summary: string,
      updates: Partial<CopilotPreferences>
    ) => {
      await updateCopilotPreferences(updates);
      await updateMessagePayloadState(messageId, {
        kind: 'preference_proposal',
        proposalId,
        status: 'executed',
        summary,
        updates,
      });
    },
    [updateCopilotPreferences, updateMessagePayloadState]
  );

  const rejectProposal = useCallback(
    async (messageId: string, payload: CopilotStructuredPayload) => {
      if ('proposalId' in payload) {
        await copilotService.rejectRemoteProposal(payload.proposalId);
        await updateMessagePayloadState(messageId, { ...payload, status: 'rejected' });
        notify('success', 'Proposal dismissed.');
      }
    },
    [updateMessagePayloadState, notify]
  );

  const undoAction = useCallback(
    async (undoToken?: string) => {
      if (!undoToken) return;
      const [action, taskId] = undoToken.split(':');
      if (!taskId) return;
      if (action === 'revert-todo' || action === 'reopen') {
        await changeTaskStatus(taskId, 'todo');
        notify('success', 'Action undone.');
      }
    },
    [changeTaskStatus, notify]
  );

  return {
    conversations,
    activeConversationId,
    messages,
    isLoadingHistory,
    isSending,
    modeLabel,
    error,
    selectConversation,
    startNewConversation,
    deleteConversation,
    sendMessage,
    approveTaskProposal,
    approveScheduleProposal,
    acceptPriorityRecommendations,
    approvePreferenceProposal,
    rejectProposal,
    undoAction,
  };
};
