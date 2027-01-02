import React, { useRef, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { SUGGESTED_PROMPTS, useCopilot } from '../hooks/useCopilot';
import { CopilotCards } from './copilot/CopilotCards';
import {
  Send,
  X,
  Plus,
  History,
  Trash2,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface RightPanelProps {
  isOpen: boolean;
  onClose?: () => void;
  isMobileEmbed?: boolean;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  isOpen,
  onClose,
  isMobileEmbed = false,
}) => {
  const { theme } = useApp();
  const {
    conversations,
    activeConversationId,
    messages,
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
  } = useCopilot();

  const [inputText, setInputText] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending, isOpen]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending) return;
    const text = inputText.trim();
    setInputText('');
    sendMessage(text);
  };

  const formatTime = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const renderMessageText = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={index} className="font-extrabold text-neutral-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return part.split('\n').map((line, lineIndex, arr) => (
        <span key={`${index}-${lineIndex}`}>
          {line}
          {lineIndex < arr.length - 1 && <br />}
        </span>
      ));
    });
  };

  if (!isOpen) return null;

  const panelClasses = isMobileEmbed
    ? 'h-full w-full flex flex-col bg-transparent'
    : 'fixed inset-0 lg:relative lg:inset-auto w-full lg:w-[400px] xl:w-[420px] h-full flex flex-col glass-panel border-l border-neutral-200/40 dark:border-white/5 z-30 lg:z-10';

  return (
    <div className={panelClasses}>
      {/* Copilot Header */}
      <div className="p-4 bg-white/75 dark:bg-dark-900/60 backdrop-blur-md border-b border-neutral-200/35 dark:border-white/5 flex items-center justify-between h-16 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-brand-600 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-sm flex-shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-50 truncate">
              TaskMate Copilot
            </h2>
            <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              {modeLabel === 'cloud' ? 'Gemini Connected' : 'Local Planner Mode'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowHistory(v => !v)}
            aria-label="Conversation history"
            title="Conversation history"
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              showHistory
                ? 'bg-brand-500/15 text-brand-600 dark:text-brand-400'
                : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
            }`}
          >
            <History className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowHistory(false);
              startNewConversation();
            }}
            aria-label="New conversation"
            title="New conversation"
            className="p-2 rounded-xl text-neutral-400 hover:text-brand-600 dark:hover:text-brand-400 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>

          {onClose && !isMobileEmbed && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-2 rounded-xl text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
              aria-label="Close Copilot"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation History Drawer */}
      {showHistory && (
        <div className="border-b border-neutral-200/40 dark:border-white/10 bg-white/90 dark:bg-dark-900/90 p-3 max-h-56 overflow-y-auto space-y-1.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 px-1">
            Conversations ({conversations.length})
          </p>
          {conversations.length > 0 ? (
            conversations.map(conv => (
              <div
                key={conv.id}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs ${
                  conv.id === activeConversationId
                    ? 'bg-brand-500/12 text-brand-600 dark:text-brand-400 font-bold'
                    : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-dark-850'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    selectConversation(conv.id);
                    setShowHistory(false);
                  }}
                  className="flex-1 text-left truncate cursor-pointer"
                >
                  {conv.title}
                </button>
                <button
                  type="button"
                  onClick={() => deleteConversation(conv.id)}
                  aria-label={`Delete conversation ${conv.title}`}
                  className="text-neutral-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          ) : (
            <p className="text-xs text-neutral-400 px-1 py-2">No saved conversations yet.</p>
          )}
        </div>
      )}

      {/* Messages Area */}
      <div
        className={`flex-1 overflow-y-auto p-4 space-y-4 ${
          theme === 'dark' ? 'chat-bg-dark' : 'chat-bg-light'
        }`}
      >
        {messages.length === 0 && (
          <div className="space-y-3 py-2">
            <div className="p-4 rounded-2xl bg-white/90 dark:bg-dark-850/90 border border-neutral-200/40 dark:border-white/5 space-y-1.5">
              <p className="text-xs font-bold text-neutral-900 dark:text-neutral-50">
                How can I help you today?
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Describe an academic challenge, ask me to plan your day, break down a project, or create and run tasks directly.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="text-xs px-3 py-1.5 rounded-full bg-white/90 dark:bg-dark-850 hover:bg-brand-600 text-neutral-700 dark:text-neutral-200 hover:text-white border border-neutral-200/60 dark:border-white/10 transition-colors font-semibold cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map(msg => {
            const isUser = msg.role === 'user';
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className={`flex flex-col ${
                  isUser ? 'ml-auto items-end max-w-[85%]' : 'mr-auto items-start max-w-[95%]'
                }`}
              >
                <div
                  className={`p-3 rounded-2xl text-[13px] leading-relaxed shadow-sm ${
                    isUser
                      ? 'bg-brand-600 text-white rounded-tr-none'
                      : 'bg-white dark:bg-dark-850 text-neutral-700 dark:text-neutral-200 border border-neutral-200/30 dark:border-white/5 rounded-tl-none w-full'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{renderMessageText(msg.content)}</div>

                  {!isUser && msg.structuredPayload && (
                    <CopilotCards
                      messageId={msg.id}
                      payload={msg.structuredPayload}
                      onApproveTasks={approveTaskProposal}
                      onApproveSchedule={approveScheduleProposal}
                      onAcceptPriorities={acceptPriorityRecommendations}
                      onApprovePreference={approvePreferenceProposal}
                      onReject={rejectProposal}
                      onUndo={undoAction}
                    />
                  )}

                  <div
                    className={`text-[9px] mt-1.5 text-right font-bold select-none ${
                      isUser ? 'text-brand-200' : 'text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    {formatTime(msg.createdAt)}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {isSending && (
          <div className="flex flex-col max-w-[85%] mr-auto items-start">
            <div className="flex space-x-1.5 p-3 bg-white dark:bg-dark-850 rounded-2xl rounded-tl-none shadow-sm border border-neutral-200/25 dark:border-white/5">
              <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 text-xs">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Message Composer */}
      <form
        onSubmit={handleSend}
        className="p-3 bg-white/75 dark:bg-dark-900/60 backdrop-blur-md border-t border-neutral-200/35 dark:border-white/5 flex items-center gap-2 flex-shrink-0"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Ask Copilot or describe your workload..."
          className="flex-1 px-4 py-2 text-sm bg-neutral-100 dark:bg-dark-950/80 border border-neutral-200/40 dark:border-white/5 rounded-full focus:outline-none focus:ring-2 focus:ring-brand-500/40 text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 dark:placeholder-neutral-600 h-10"
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isSending}
          aria-label="Send message"
          className="h-10 w-10 rounded-full bg-brand-600 hover:bg-brand-500 disabled:bg-neutral-200 dark:disabled:bg-dark-800 text-white disabled:text-neutral-400 transition-colors flex items-center justify-center cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
