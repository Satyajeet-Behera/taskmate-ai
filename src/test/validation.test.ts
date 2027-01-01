import { describe, it, expect } from 'vitest';
import {
  validateAuthInput,
  validateGoalInput,
  validateProjectInput,
  validateTaskInput,
} from '../utils/validation';

describe('validation', () => {
  it('validates task title and estimatedMinutes', () => {
    expect(validateTaskInput({ title: '' }).valid).toBe(false);
    expect(validateTaskInput({ title: 'Study physics', estimatedMinutes: -5 }).valid).toBe(false);
    expect(validateTaskInput({ title: 'Study physics', estimatedMinutes: 45 }).valid).toBe(true);
  });

  it('validates project and goal titles', () => {
    expect(validateProjectInput({ name: '  ' }).valid).toBe(false);
    expect(validateProjectInput({ name: 'CS 101' }).valid).toBe(true);
    expect(validateGoalInput({ title: '' }).valid).toBe(false);
    expect(validateGoalInput({ title: 'Finish midterm prep' }).valid).toBe(true);
  });

  it('validates auth inputs for login, signup, and reset', () => {
    expect(validateAuthInput({ email: 'bad', password: '123', mode: 'login' }).valid).toBe(false);
    expect(validateAuthInput({ email: 'a@b.com', password: '123', mode: 'signup' }).valid).toBe(false);
    expect(validateAuthInput({ email: 'a@b.com', password: 'secret1', mode: 'login' }).valid).toBe(true);
    expect(validateAuthInput({ email: 'a@b.com', mode: 'reset' }).valid).toBe(true);
  });
});
