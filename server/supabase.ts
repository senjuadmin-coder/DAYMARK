import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { AgendaAnchor, DailyEntry, FolioProject, TaskItem } from '../src/types';

export type SupabaseKeySource =
  | 'service_role'
  | 'publishable'
  | 'anon'
  | 'none';

export interface SupabaseConfigStatus {
  configured: boolean;
  url: string | null;
  activeKeySource: SupabaseKeySource;
  hasPublishableKey: boolean;
  hasAnonKey: boolean;
  hasServiceRoleKey: boolean;
}

function cleanEnv(value?: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.includes('your-project-ref') ||
    trimmed.includes('your_publishable_key') ||
    trimmed.includes('your_supabase_')
  ) {
    return null;
  }
  return trimmed;
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const url = cleanEnv(process.env.SUPABASE_URL) || cleanEnv(process.env.VITE_SUPABASE_URL);
  const serviceRoleKey =
    cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY) || cleanEnv(process.env.SUPABASE_SECRET_KEY);
  const publishableKey =
    cleanEnv(process.env.SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnv(process.env.VITE_SUPABASE_PUBLISHABLE_KEY);
  const anonKey =
    cleanEnv(process.env.SUPABASE_ANON_KEY) || cleanEnv(process.env.VITE_SUPABASE_ANON_KEY);

  let activeKeySource: SupabaseKeySource = 'none';
  if (serviceRoleKey) {
    activeKeySource = 'service_role';
  } else if (publishableKey) {
    activeKeySource = 'publishable';
  } else if (anonKey) {
    activeKeySource = 'anon';
  }

  return {
    configured: Boolean(url && activeKeySource !== 'none'),
    url,
    activeKeySource,
    hasPublishableKey: Boolean(publishableKey),
    hasAnonKey: Boolean(anonKey),
    hasServiceRoleKey: Boolean(serviceRoleKey),
  };
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

/**
 * Returns a configured Supabase client using SUPABASE_URL and the best available key
 * (service_role on server if provided, otherwise publishable key, otherwise anon key).
 */
export function getSupabaseClient(): SupabaseClient {
  const status = getSupabaseConfigStatus();
  const key =
    cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
    cleanEnv(process.env.SUPABASE_SECRET_KEY) ||
    cleanEnv(process.env.SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnv(process.env.VITE_SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnv(process.env.SUPABASE_ANON_KEY) ||
    cleanEnv(process.env.VITE_SUPABASE_ANON_KEY);

  if (!status.url || !key) {
    throw new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY or SUPABASE_ANON_KEY in your .env file.'
    );
  }

  const signature = `${status.url}:${key}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(status.url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedSignature = signature;
  }

  return cachedClient;
}

// --- Database Row Interfaces & Mappers (snake_case <-> camelCase) ---

export interface FolioRow {
  id: string;
  index_label: string;
  title: string;
  subtitle: string;
  category: FolioProject['category'];
  brief: string;
  status: FolioProject['status'];
  updated_at: string;
}

export interface TaskRow {
  id: string;
  title: string;
  completed: boolean;
  completed_at: string | null;
  date: string;
  priority: TaskItem['priority'];
  category: TaskItem['category'];
  folio_id: string | null;
  estimated_minutes: number;
  scheduled_time: string | null;
  notes: string;
  subtasks: TaskItem['subtasks'] | null;
  focus_sessions: number;
  created_at: string;
}

export interface AnchorRow {
  id: string;
  date: string;
  time: string;
  end_time: string | null;
  title: string;
  location: string | null;
  completed: boolean | null;
}

export interface DailyEntryRow {
  date: string;
  intention: string;
  reflection: string;
  prompt_index: number;
}

export function mapFolioRow(row: FolioRow): FolioProject {
  return {
    id: row.id,
    indexLabel: row.index_label,
    title: row.title,
    subtitle: row.subtitle ?? '',
    category: row.category,
    brief: row.brief ?? '',
    status: row.status,
    updatedAt: row.updated_at,
  };
}

export function toFolioInsert(folio: FolioProject): FolioRow {
  return {
    id: folio.id,
    index_label: folio.indexLabel,
    title: folio.title,
    subtitle: folio.subtitle ?? '',
    category: folio.category,
    brief: folio.brief ?? '',
    status: folio.status,
    updated_at: folio.updatedAt,
  };
}

export function mapTaskRow(row: TaskRow): TaskItem {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    completedAt: row.completed_at ?? undefined,
    date: row.date,
    priority: row.priority,
    category: row.category,
    folioId: row.folio_id ?? undefined,
    estimatedMinutes: Number(row.estimated_minutes ?? 30),
    scheduledTime: row.scheduled_time ?? undefined,
    notes: row.notes ?? '',
    subtasks: Array.isArray(row.subtasks) ? row.subtasks : [],
    focusSessions: Number(row.focus_sessions ?? 0),
    createdAt: row.created_at,
  };
}

export function toTaskInsert(task: TaskItem): TaskRow {
  return {
    id: task.id,
    title: task.title,
    completed: Boolean(task.completed),
    completed_at: task.completedAt ?? null,
    date: task.date,
    priority: task.priority,
    category: task.category,
    folio_id: task.folioId ?? null,
    estimated_minutes: Number(task.estimatedMinutes ?? 30),
    scheduled_time: task.scheduledTime ?? null,
    notes: task.notes ?? '',
    subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
    focus_sessions: Number(task.focusSessions ?? 0),
    created_at: task.createdAt,
  };
}

export function mapAnchorRow(row: AnchorRow): AgendaAnchor {
  return {
    id: row.id,
    date: row.date,
    time: row.time,
    endTime: row.end_time ?? undefined,
    title: row.title,
    location: row.location ?? undefined,
    completed: Boolean(row.completed),
  };
}

export function toAnchorInsert(anchor: AgendaAnchor): AnchorRow {
  return {
    id: anchor.id,
    date: anchor.date,
    time: anchor.time,
    end_time: anchor.endTime ?? null,
    title: anchor.title,
    location: anchor.location ?? null,
    completed: Boolean(anchor.completed),
  };
}

export function mapDailyEntryRow(row: DailyEntryRow): DailyEntry {
  return {
    date: row.date,
    intention: row.intention ?? '',
    reflection: row.reflection ?? '',
    promptIndex: Number(row.prompt_index ?? 0),
  };
}

export function toDailyEntryInsert(entry: DailyEntry): DailyEntryRow {
  return {
    date: entry.date,
    intention: entry.intention ?? '',
    reflection: entry.reflection ?? '',
    prompt_index: Number(entry.promptIndex ?? 0),
  };
}
