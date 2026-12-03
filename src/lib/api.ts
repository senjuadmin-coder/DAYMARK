import type { AgendaAnchor, DailyEntry, FolioProject, TaskItem } from '../types';

export interface WorkspacePayload {
  folios: FolioProject[];
  tasks: TaskItem[];
  anchors: AgendaAnchor[];
  dailyEntries: Record<string, DailyEntry>;
}

export interface HealthResponse {
  status: string;
  supabase: {
    configured: boolean;
    connected: boolean;
    activeKeySource: 'service_role' | 'publishable' | 'anon' | 'none';
    hasPublishableKey: boolean;
    hasAnonKey: boolean;
    hasServiceRoleKey: boolean;
    error: string | null;
  };
}

export interface PublicConfigResponse {
  supabaseUrl: string | null;
  publishableKey: string | null;
  anonKey: string | null;
  configured: boolean;
}

export class ApiRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(
      res.status,
      typeof body?.error === 'string' ? body.error : `Request failed (${res.status})`
    );
  }
  return body as T;
}

export const api = {
  // Status & Config
  getHealth: () => request<HealthResponse>('/api/health'),
  getConfig: () => request<PublicConfigResponse>('/api/config'),

  // Workspace
  getWorkspace: (todayIso?: string) =>
    request<WorkspacePayload>(
      todayIso ? `/api/workspace?today=${encodeURIComponent(todayIso)}` : '/api/workspace'
    ),
  seedWorkspace: (todayIso?: string) =>
    request<WorkspacePayload & { seeded: boolean }>('/api/workspace/seed', {
      method: 'POST',
      body: JSON.stringify({ today: todayIso }),
    }),

  // Tasks CRUD
  listTasks: () => request<{ tasks: TaskItem[] }>('/api/tasks'),
  createTask: (
    task: Omit<TaskItem, 'id' | 'createdAt' | 'focusSessions' | 'subtasks'> &
      Partial<Pick<TaskItem, 'id' | 'createdAt' | 'focusSessions' | 'subtasks'>>
  ) =>
    request<{ task: TaskItem }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    }),
  updateTask: (taskId: string, patch: Partial<TaskItem>) =>
    request<{ task: TaskItem }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteTask: (taskId: string) =>
    request<{ deleted: boolean; id: string }>(
      `/api/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' }
    ),

  // Folios CRUD
  listFolios: () => request<{ folios: FolioProject[] }>('/api/folios'),
  createFolio: (
    folio: Omit<FolioProject, 'id' | 'indexLabel' | 'updatedAt'> &
      Partial<Pick<FolioProject, 'id' | 'indexLabel' | 'updatedAt'>>
  ) =>
    request<{ folio: FolioProject }>('/api/folios', {
      method: 'POST',
      body: JSON.stringify(folio),
    }),
  updateFolio: (folioId: string, patch: Partial<FolioProject>) =>
    request<{ folio: FolioProject }>(`/api/folios/${encodeURIComponent(folioId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteFolio: (folioId: string) =>
    request<{ deleted: boolean; id: string }>(
      `/api/folios/${encodeURIComponent(folioId)}`,
      { method: 'DELETE' }
    ),

  // Agenda Anchors CRUD
  listAnchors: () => request<{ anchors: AgendaAnchor[] }>('/api/anchors'),
  createAnchor: (anchor: Omit<AgendaAnchor, 'id'> & Partial<Pick<AgendaAnchor, 'id'>>) =>
    request<{ anchor: AgendaAnchor }>('/api/anchors', {
      method: 'POST',
      body: JSON.stringify(anchor),
    }),
  updateAnchor: (anchorId: string, patch: Partial<AgendaAnchor>) =>
    request<{ anchor: AgendaAnchor }>(`/api/anchors/${encodeURIComponent(anchorId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteAnchor: (anchorId: string) =>
    request<{ deleted: boolean; id: string }>(
      `/api/anchors/${encodeURIComponent(anchorId)}`,
      { method: 'DELETE' }
    ),

  // Daily Entries CRUD
  upsertDailyEntry: (date: string, patch: Partial<DailyEntry>) =>
    request<{ entry: DailyEntry }>(`/api/daily-entries/${encodeURIComponent(date)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
};
