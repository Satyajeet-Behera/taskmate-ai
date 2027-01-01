import React, { useRef, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { useChatbot } from '../hooks/useChatbot';
import { Send, X, ShieldAlert, BadgeInfo } from 'lucide-react';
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
  const { messages, theme } = useApp();
  const { isTyping, handleUserCommand } = useChatbot();
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, isOpen]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    handleUserCommand(inputText.trim());
    setInputText('');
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
    : 'fixed inset-0 lg:relative lg:inset-auto w-full lg:w-[380px] xl:w-[400px] h-full flex flex-col glass-panel border-l border-neutral-200/40 dark:border-white/5 z-30 lg:z-10';

  return (
    <div className={panelClasses}>
      {/* Chat Header */}
      <div className="p-4 bg-white/70 dark:bg-dark-900/50 backdrop-blur-md border-b border-neutral-200/35 dark:border-white/5 flex items-center justify-between h-16 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-brand-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-sm">
              TM
            </div>
            <span className="absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-dark-900" />
          </div>

          <div>
            <h2 className="text-sm font-bold text-neutral-800 dark:text-neutral-100 m-0">
              TaskMate Assistant
            </h2>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold m-0">
              Quick Commands
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <div className="group relative">
            <button
              type="button"
              aria-label="Assistant info"
              className="p-2 rounded-xl text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors h-9 w-9 flex items-center justify-center cursor-pointer"
            >
              <BadgeInfo className="h-4 w-4" />
            </button>
            <div className="absolute right-0 top-10 w-56 p-3 rounded-2xl bg-white dark:bg-dark-850 border border-neutral-200/40 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-400 shadow-xl hidden group-hover:block z-50">
              <p className="font-bold text-neutral-800 dark:text-neutral-100 mb-1 flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5 text-brand-500" /> Command Assistant
              </p>
              Use quick commands like &quot;Start Task&quot;, &quot;Complete Task&quot;, &quot;Show Tasks&quot;, or &quot;Statistics&quot;.
            </div>
          </div>

          {onClose && !isMobileEmbed && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-2 rounded-xl text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors h-9 w-9 flex items-center justify-center cursor-pointer"
              aria-label="Close Assistant"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {/* Chat Messages Area */}
      <div
        className={`flex-1 overflow-y-auto p-4 space-y-4 ${
          theme === 'dark' ? 'chat-bg-dark' : 'chat-bg-light'
        }`}
      >
        <AnimatePresence initial={false}>
          {messages.map((msg, index) => {
            const isUser = msg.sender === 'user';
            const isLatest = index === messages.length - 1;

            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className={`flex flex-col max-w-[85%] ${
                  isUser ? 'ml-auto items-end' : 'mr-auto items-start'
                }`}
              >
                <div
                  className={`p-3 rounded-2xl text-[13px] leading-relaxed shadow-sm ${
                    isUser
                      ? 'bg-brand-600 text-white rounded-tr-none'
                      : 'bg-white dark:bg-dark-850 text-neutral-700 dark:text-neutral-200 border border-neutral-200/30 dark:border-white/5 rounded-tl-none'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{renderMessageText(msg.text)}</div>
                  <div
                    className={`text-[9px] mt-1 text-right font-bold select-none ${
                      isUser ? 'text-brand-200' : 'text-neutral-400 dark:text-neutral-500'
                    }`}
                  >
                    {formatTime(msg.timestamp)}
                  </div>
                </div>

                {!isUser && msg.options && msg.options.length > 0 && isLatest && !isTyping && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5 max-w-full">
                    {msg.options.map(opt => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleUserCommand(opt)}
                        className="text-xs px-3 py-1.5 rounded-full bg-brand-500/10 hover:bg-brand-600 text-brand-600 dark:text-brand-400 hover:text-white border border-brand-500/20 hover:border-transparent transition-colors font-bold cursor-pointer"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>

        {isTyping && (
          <div className="flex flex-col max-w-[85%] mr-auto items-start">
            <div className="flex space-x-1.5 p-3 bg-white dark:bg-dark-850 rounded-2xl rounded-tl-none shadow-sm border border-neutral-200/25 dark:border-white/5">
              <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-neutral-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input Bar */}
      <form
        onSubmit={handleSend}
        className="p-3 bg-white/70 dark:bg-dark-900/50 backdrop-blur-md border-t border-neutral-200/35 dark:border-white/5 flex items-center gap-2 flex-shrink-0"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type a command (e.g. Start Task)..."
          className="flex-1 px-4 py-2 text-sm bg-neutral-100 dark:bg-dark-950/80 border border-neutral-200/40 dark:border-white/5 rounded-full focus:outline-none focus:ring-2 focus:ring-brand-500/40 text-neutral-800 dark:text-neutral-200 placeholder-neutral-400 dark:placeholder-neutral-600 h-10"
        />

        <button
          type="submit"
          disabled={!inputText.trim()}
          aria-label="Send message"
          className="h-10 w-10 rounded-full bg-brand-600 hover:bg-brand-500 disabled:bg-neutral-200 dark:disabled:bg-dark-800 text-white disabled:text-neutral-400 transition-colors flex items-center justify-center cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
};
