export type ProjectStatus = 'active' | 'archived' | 'completed';

export interface Project {
  id: string;
  userId?: string;
  name: string;
  description: string;
  color: string;
  status: ProjectStatus;
  deadline?: string | null; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface ProjectInput {
  name: string;
  description?: string;
  color?: string;
  status?: ProjectStatus;
  deadline?: string | null;
}
