import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('TaskMateAI Phase 1 Integration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders Overview, creates a task, and updates dashboard statistics', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText(/Total Tasks/i)).toBeInTheDocument();

    const newTaskBtn = screen.getByRole('button', { name: /New Task/i });
    await user.click(newTaskBtn);

    const dialog = await screen.findByRole('dialog');
    const titleInput = within(dialog).getByPlaceholderText(/Complete Linear Algebra/i);
    await user.type(titleInput, 'Prepare Biology Notes');

    const createBtn = within(dialog).getByRole('button', { name: /Create Task/i });
    await user.click(createBtn);

    await waitFor(() => {
      expect(screen.getAllByText('Prepare Biology Notes').length).toBeGreaterThan(0);
    });
  });

  it('navigates to My Tasks and switches between List and Board views', async () => {
    const user = userEvent.setup();
    render(<App />);

    const myTasksNav = await screen.findByRole('button', { name: /My Tasks/i });
    await user.click(myTasksNav);

    expect(await screen.findByRole('heading', { name: /My Tasks/i })).toBeInTheDocument();

    const boardBtn = screen.getByRole('button', { name: /Board/i });
    await user.click(boardBtn);

    expect(await screen.findByRole('heading', { name: /In Progress/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /To Do/i })).toBeInTheDocument();
  });

  it('navigates to Projects & Goals and creates a project', async () => {
    const user = userEvent.setup();
    render(<App />);

    const pgNav = await screen.findByRole('button', { name: /Projects & Goals/i });
    await user.click(pgNav);

    expect(await screen.findByRole('heading', { name: /Projects & Goals/i })).toBeInTheDocument();

    const newProjBtn = await screen.findByRole('button', { name: /New Project/i });
    await user.click(newProjBtn);

    const dialog = await screen.findByRole('dialog');
    const projInput = within(dialog).getByPlaceholderText(/CS 301 Capstone/i);
    await user.type(projInput, 'Physics 202');

    const createProjBtn = within(dialog).getByRole('button', { name: /Create Project/i });
    await user.click(createProjBtn);

    await waitFor(() => {
      expect(screen.getByText('Physics 202')).toBeInTheDocument();
    });
  });
});
