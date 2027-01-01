export type GoalTimeframe = 'daily' | 'weekly' | 'monthly' | 'long_term';

export type GoalStatus = 'active' | 'completed' | 'paused';

export interface Goal {
  id: string;
  userId?: string;
  projectId?: string | null;
  title: string;
  description: string;
  timeframe: GoalTimeframe;
  targetDate?: string | null; // YYYY-MM-DD
  status: GoalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GoalInput {
  title: string;
  description?: string;
  timeframe?: GoalTimeframe;
  targetDate?: string | null;
  status?: GoalStatus;
  projectId?: string | null;
}
