export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export const validateTaskInput = (data: {
  title: string;
  estimatedMinutes?: number | null;
}): ValidationResult => {
  const errors: Record<string, string> = {};
  if (!data.title || !data.title.trim()) {
    errors.title = 'Task title is required.';
  } else if (data.title.trim().length > 160) {
    errors.title = 'Task title must be 160 characters or fewer.';
  }

  if (data.estimatedMinutes !== undefined && data.estimatedMinutes !== null) {
    if (Number.isNaN(data.estimatedMinutes) || data.estimatedMinutes <= 0 || data.estimatedMinutes > 1440) {
      errors.estimatedMinutes = 'Estimated duration must be between 1 and 1440 minutes.';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
};

export const validateProjectInput = (data: { name: string }): ValidationResult => {
  const errors: Record<string, string> = {};
  if (!data.name || !data.name.trim()) {
    errors.name = 'Project name is required.';
  } else if (data.name.trim().length > 100) {
    errors.name = 'Project name must be 100 characters or fewer.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
};

export const validateGoalInput = (data: { title: string }): ValidationResult => {
  const errors: Record<string, string> = {};
  if (!data.title || !data.title.trim()) {
    errors.title = 'Goal title is required.';
  } else if (data.title.trim().length > 140) {
    errors.title = 'Goal title must be 140 characters or fewer.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
};

export const validateAuthInput = (data: {
  email: string;
  password?: string;
  mode: 'login' | 'signup' | 'reset';
}): ValidationResult => {
  const errors: Record<string, string> = {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!data.email || !emailRegex.test(data.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (data.mode !== 'reset') {
    if (!data.password || data.password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
};
