import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { runLocalCopilotFallback } from '../utils/copilotLocalEngine';
import { DEFAULT_COPILOT_PREFERENCES } from '../utils/planningEngine';
import type { Task } from '../types';

const sampleTask: Task = {
  id: 't1',
  title: 'Mathematics Revision',
  description: '',
  priority: 'high',
  status: 'todo',
  category: 'Study',
  tags: [],
  subtasks: [],
  estimatedMinutes: 60,
  createdDate: '2027-01-01T08:00:00.000Z',
};

describe('Copilot Local Engine & Workflows', () => {
  it('extracts natural-language task creation proposal with priority, date, and duration', () => {
    const res = runLocalCopilotFallback({
      message: 'Add a high-priority mathematics assignment by tomorrow taking 2 hours',
      tasks: [],
      projects: [],
      goals: [],
      scheduleBlocks: [],
      preferences: DEFAULT_COPILOT_PREFERENCES,
      sessions: [],
      now: new Date('2027-01-10T09:00:00'),
    });

    expect(res.structuredPayload?.kind).toBe('task_proposals');
    if (res.structuredPayload?.kind === 'task_proposals') {
      expect(res.structuredPayload.tasks).toHaveLength(1);
      expect(res.structuredPayload.tasks[0].priority).toBe('high');
      expect(res.structuredPayload.tasks[0].dueDate).toBe('2027-01-11');
      expect(res.structuredPayload.tasks[0].estimatedMinutes).toBe(120);
    }
  });

  it('starts and completes a specific task via chat commands', () => {
    const startRes = runLocalCopilotFallback({
      message: 'Start my mathematics revision',
      tasks: [sampleTask],
      projects: [],
      goals: [],
      scheduleBlocks: [],
      preferences: DEFAULT_COPILOT_PREFERENCES,
      sessions: [],
    });

    expect(startRes.executeAction).toEqual({ type: 'start_task', taskId: 't1' });
    expect(startRes.structuredPayload?.kind).toBe('action_confirmation');

    const completeRes = runLocalCopilotFallback({
      message: 'Finish my mathematics revision',
      tasks: [{ ...sampleTask, status: 'in_progress' }],
      projects: [],
      goals: [],
      scheduleBlocks: [],
      preferences: DEFAULT_COPILOT_PREFERENCES,
      sessions: [],
    });

    expect(completeRes.executeAction).toEqual({ type: 'complete_task', taskId: 't1' });
  });

  it('handles ambiguous task names safely without guessing', () => {
    const res = runLocalCopilotFallback({
      message: 'Start mathematics',
      tasks: [
        sampleTask,
        { ...sampleTask, id: 't2', title: 'Mathematics Lab' },
      ],
      projects: [],
      goals: [],
      scheduleBlocks: [],
      preferences: DEFAULT_COPILOT_PREFERENCES,
      sessions: [],
    });

    expect(res.executeAction).toBeUndefined();
    expect(res.replyText).toMatch(/Which one should I start/i);
  });

  it('generates a deterministic schedule proposal from natural language availability', () => {
    const res = runLocalCopilotFallback({
      message: 'I am free tomorrow from 9 AM to 1 PM. Plan my day.',
      tasks: [sampleTask],
      projects: [],
      goals: [],
      scheduleBlocks: [],
      preferences: DEFAULT_COPILOT_PREFERENCES,
      sessions: [],
      now: new Date('2027-01-10T08:00:00'),
    });

    expect(res.structuredPayload?.kind).toBe('schedule_proposal');
    if (res.structuredPayload?.kind === 'schedule_proposal') {
      expect(res.structuredPayload.blocks).toHaveLength(1);
      expect(res.structuredPayload.blocks[0].title).toBe('Mathematics Revision');
    }
  });
});

describe('Copilot UI Integration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('creates and approves a task proposal directly from the Copilot panel', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = await screen.findByPlaceholderText(/Ask Copilot or describe your workload/i);
    await user.type(input, 'Add a high-priority Chemistry quiz tomorrow for 45 minutes');
    await user.click(screen.getByRole('button', { name: /Send message/i }));

    const approveBtn = await screen.findByRole('button', { name: /Approve & Save/i });
    await user.click(approveBtn);

    await waitFor(() => {
      expect(screen.getAllByText(/Chemistry quiz/i).length).toBeGreaterThan(0);
    });
  });
});
