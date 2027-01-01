import { useState } from 'react';
import { useApp } from '../context/AppContext';

export type ChatState =
  | 'IDLE'
  | 'AWAITING_TASK_NAME'
  | 'AWAITING_START_OR_SCHEDULE'
  | 'AWAITING_COMPLETE_SELECT'
  | 'AWAITING_DELETE_SELECT'
  | 'AWAITING_DELETE_CONFIRM';

const COMPLETION_MOTIVATIONS = [
  'Task completed successfully. Great job!',
  'Nice work — another task checked off.',
  'Steady progress builds momentum.',
];

const pickMotivation = () =>
  COMPLETION_MOTIVATIONS[Math.floor(Math.random() * COMPLETION_MOTIVATIONS.length)];

export const useChatbot = () => {
  const {
    tasks,
    stats,
    addTask,
    completeTask,
    deleteTask,
    addChatMessage,
  } = useApp();

  const [chatState, setChatState] = useState<ChatState>('IDLE');
  const [tempTaskName, setTempTaskName] = useState('');
  const [tempTaskIdToDelete, setTempTaskIdToDelete] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const handleUserCommand = (input: string) => {
    const text = input.trim();
    if (!text) return;

    addChatMessage('user', text);
    setIsTyping(true);

    setTimeout(() => {
      processCommand(text);
      setIsTyping(false);
    }, 500);
  };

  const processCommand = (text: string) => {
    const lowerText = text.toLowerCase();

    if (lowerText === 'cancel' || lowerText === 'exit') {
      setChatState('IDLE');
      setTempTaskName('');
      setTempTaskIdToDelete('');
      addChatMessage('bot', 'Action cancelled. Back to main menu.', 'options', [
        'Start Task',
        'Show Tasks',
        'Statistics',
      ]);
      return;
    }

    switch (chatState) {
      case 'IDLE':
        handleIdleState(lowerText);
        break;
      case 'AWAITING_TASK_NAME':
        setTempTaskName(text);
        setChatState('AWAITING_START_OR_SCHEDULE');
        addChatMessage(
          'bot',
          `Task "${text}" ready. Would you like to start it now or add it to To Do?`,
          'options',
          ['Start Now', 'Schedule Later']
        );
        break;
      case 'AWAITING_START_OR_SCHEDULE':
        if (lowerText.includes('now') || lowerText === 'start') {
          addTask(tempTaskName, true);
          addChatMessage('bot', 'Task started and moved to In Progress.', 'options', [
            'Complete Task',
            'Show Tasks',
            'Statistics',
          ]);
          setChatState('IDLE');
          setTempTaskName('');
        } else if (lowerText.includes('later') || lowerText.includes('schedule')) {
          addTask(tempTaskName, false);
          addChatMessage('bot', 'Task added to your To Do list.', 'options', [
            'Start Task',
            'Show Tasks',
          ]);
          setChatState('IDLE');
          setTempTaskName('');
        } else {
          addChatMessage('bot', 'Please choose Start Now or Schedule Later.', 'options', [
            'Start Now',
            'Schedule Later',
          ]);
        }
        break;
      case 'AWAITING_COMPLETE_SELECT': {
        const activeTasks = tasks.filter(t => t.status === 'in_progress');
        const matchedTask = activeTasks.find(t => t.title.toLowerCase() === lowerText);
        if (matchedTask) {
          completeTask(matchedTask.id);
          const msg = pickMotivation();
          addChatMessage('bot', msg, 'options', ['Start Task', 'Show Tasks', 'Statistics']);
          setChatState('IDLE');
        } else {
          addChatMessage(
            'bot',
            `Could not find an in-progress task named "${text}". Choose from:`,
            'options',
            activeTasks.map(t => t.title)
          );
        }
        break;
      }
      case 'AWAITING_DELETE_SELECT': {
        const matchedTask = tasks.find(t => t.title.toLowerCase() === lowerText);
        if (matchedTask) {
          setTempTaskIdToDelete(matchedTask.id);
          setChatState('AWAITING_DELETE_CONFIRM');
          addChatMessage(
            'bot',
            `Are you sure you want to delete "${matchedTask.title}"? This cannot be undone.`,
            'options',
            ['Yes, Delete', 'Cancel']
          );
        } else {
          addChatMessage(
            'bot',
            `Could not find a task named "${text}". Select a task:`,
            'options',
            tasks.map(t => t.title)
          );
        }
        break;
      }
      case 'AWAITING_DELETE_CONFIRM':
        if (lowerText.includes('yes') || lowerText.includes('delete')) {
          deleteTask(tempTaskIdToDelete);
          addChatMessage('bot', 'Task deleted.', 'options', ['Start Task', 'Show Tasks']);
        } else {
          addChatMessage('bot', 'Deletion cancelled.', 'options', ['Start Task', 'Show Tasks']);
        }
        setChatState('IDLE');
        setTempTaskIdToDelete('');
        break;
    }
  };

  const handleIdleState = (lowerText: string) => {
    if (lowerText.includes('start task') || lowerText === 'start') {
      setChatState('AWAITING_TASK_NAME');
      addChatMessage('bot', 'Please enter the task title.');
    } else if (lowerText.includes('complete task') || lowerText === 'complete') {
      const activeTasks = tasks.filter(t => t.status === 'in_progress');
      if (activeTasks.length === 0) {
        addChatMessage('bot', 'There are no in-progress tasks right now.', 'options', [
          'Start Task',
          'Show Tasks',
        ]);
      } else {
        setChatState('AWAITING_COMPLETE_SELECT');
        addChatMessage(
          'bot',
          'Which in-progress task would you like to complete?',
          'options',
          activeTasks.map(t => t.title)
        );
      }
    } else if (lowerText.includes('show tasks') || lowerText === 'show' || lowerText === 'tasks') {
      const inProgress = tasks.filter(t => t.status === 'in_progress');
      const todo = tasks.filter(t => t.status === 'todo');
      const completed = tasks.filter(t => t.status === 'completed');

      const summary =
        `**Current Tasks:**\n\n` +
        `**In Progress (${inProgress.length}):**\n` +
        (inProgress.length ? inProgress.map(t => `• ${t.title}`).join('\n') : 'None') +
        `\n\n**To Do (${todo.length}):**\n` +
        (todo.length ? todo.map(t => `• ${t.title}`).join('\n') : 'None') +
        `\n\n**Completed (${completed.length}):**\n` +
        (completed.length ? completed.slice(0, 5).map(t => `• ${t.title}`).join('\n') : 'None');

      addChatMessage('bot', summary, 'options', ['Start Task', 'Complete Task', 'Statistics']);
    } else if (lowerText.includes('delete task') || lowerText === 'delete') {
      if (tasks.length === 0) {
        addChatMessage('bot', 'You have no tasks to delete.', 'options', ['Start Task']);
      } else {
        setChatState('AWAITING_DELETE_SELECT');
        addChatMessage(
          'bot',
          'Select a task to delete:',
          'options',
          tasks.slice(0, 8).map(t => t.title)
        );
      }
    } else if (lowerText.includes('statistics') || lowerText === 'stats') {
      const statsMsg =
        `**Productivity Summary:**\n\n` +
        `• **Total Tasks:** ${stats.totalTasks}\n` +
        `• **Completed:** ${stats.completedTasks}\n` +
        `• **Pending:** ${stats.pendingTasks}\n` +
        `• **Overdue:** ${stats.overdueTasks}\n` +
        `• **Completion Rate:** ${stats.completionRate}%\n` +
        `• **Current Streak:** ${stats.currentStreak} days`;
      addChatMessage('bot', statsMsg, 'options', ['Start Task', 'Show Tasks', 'Help']);
    } else if (lowerText === 'help' || lowerText === 'commands') {
      const helpMsg =
        `**Available Commands:**\n` +
        `• **Start Task** (or "start")\n` +
        `• **Complete Task** (or "complete")\n` +
        `• **Show Tasks** (or "tasks")\n` +
        `• **Delete Task** (or "delete")\n` +
        `• **Statistics** (or "stats")\n\n` +
        `Type "cancel" at any time to exit.`;
      addChatMessage('bot', helpMsg, 'options', ['Start Task', 'Show Tasks', 'Statistics']);
    } else {
      addChatMessage(
        'bot',
        'Choose an action below or type "Help" to see available commands.',
        'options',
        ['Start Task', 'Complete Task', 'Show Tasks', 'Statistics', 'Help']
      );
    }
  };

  return {
    chatState,
    isTyping,
    handleUserCommand,
  };
};
