import {
  AgendaAnchor,
  DailyEntry,
  FolioProject,
  SubTask,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from '../types';
import { createSeedData } from '../data/seedData';
import { supabase } from './supabase';

interface FolioRow {
  id: string;
  user_id: string;
  index_label: string;
  title: string;
  subtitle: string;
  category: TaskCategory;
  brief: string;
  status: FolioProject['status'];
  updated_at: string;
  created_at: string;
}

interface TaskRow {
  id: string;
  user_id: string;
  title: string;
  completed: boolean;
  completed_at: string | null;
  date: string;
  priority: TaskPriority;
  category: TaskCategory;
  folio_id: string | null;
  estimated_minutes: number;
  scheduled_time: string | null;
  notes: string;
  subtasks: unknown;
  focus_sessions: number;
  created_at: string;
  updated_at: string;
}

interface AnchorRow {
  id: string;
  user_id: string;
  date: string;
  time: string;
  end_time: string | null;
  title: string;
  location: string | null;
  completed: boolean;
  created_at: string;
}

interface DailyEntryRow {
  id: string;
  user_id: string;
  date: string;
  intention: string;
  reflection: string;
  prompt_index: number;
  updated_at: string;
}

export interface WorkspacePayload {
  folios: FolioProject[];
  tasks: TaskItem[];
  anchors: AgendaAnchor[];
  dailyEntries: Record<string, DailyEntry>;
}

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.'
    );
  }
  return supabase;
}

export function formatSupabaseError(err: unknown, fallback = 'Database request failed.'): string {
  if (!err || typeof err !== 'object') {
    return typeof err === 'string' && err ? err : fallback;
  }
  const e = err as { code?: string; message?: string; status?: number };
  if (e.code === '42P01') {
    return 'Database tables are missing. Apply supabase/migrations/001_daymark_schema.sql in your Supabase SQL Editor.';
  }
  if (e.code === '42501') {
    return 'Permission denied by Row Level Security. Confirm you are signed in and RLS policies are applied.';
  }
  if (e.code === '23505') {
    return 'A conflicting record already exists for that date or identifier.';
  }
  if (e.code === '23503') {
    return 'Referenced folio no longer exists.';
  }
  if (e.message?.toLowerCase().includes('failed to fetch')) {
    return 'Unable to reach Supabase. Check your network connection and VITE_SUPABASE_URL.';
  }
  return e.message || fallback;
}

function parseSubtasks(raw: unknown): SubTask[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { id: string; title: string; completed: boolean } =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SubTask).id === 'string' &&
        typeof (item as SubTask).title === 'string'
    )
    .map((item) => ({
      id: item.id,
      title: item.title,
      completed: Boolean(item.completed),
    }));
}

function mapFolioRow(row: FolioRow): FolioProject {
  return {
    id: row.id,
    indexLabel: row.index_label,
    title: row.title,
    subtitle: row.subtitle ?? '',
    category: row.category,
    brief: row.brief ?? '',
    status: row.status,
    updatedAt: row.updated_at.slice(0, 10),
  };
}

function mapTaskRow(row: TaskRow): TaskItem {
  return {
    id: row.id,
    title: row.title,
    completed: Boolean(row.completed),
    completedAt: row.completed_at ?? undefined,
    date: row.date.slice(0, 10),
    priority: row.priority,
    category: row.category,
    folioId: row.folio_id ?? undefined,
    estimatedMinutes: Number(row.estimated_minutes ?? 30),
    scheduledTime: row.scheduled_time ?? undefined,
    notes: row.notes ?? '',
    subtasks: parseSubtasks(row.subtasks),
    focusSessions: Number(row.focus_sessions ?? 0),
    createdAt: row.created_at.slice(0, 10),
  };
}

function mapAnchorRow(row: AnchorRow): AgendaAnchor {
  return {
    id: row.id,
    date: row.date.slice(0, 10),
    time: row.time,
    endTime: row.end_time ?? undefined,
    title: row.title,
    location: row.location ?? undefined,
    completed: Boolean(row.completed),
  };
}

function mapDailyEntryRow(row: DailyEntryRow): DailyEntry {
  return {
    date: row.date.slice(0, 10),
    intention: row.intention ?? '',
    reflection: row.reflection ?? '',
    promptIndex: Number(row.prompt_index ?? 0),
  };
}

function assertIsoDate(value: string, label: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label} must be a valid YYYY-MM-DD date.`);
  }
  return value;
}

export async function fetchWorkspaceData(userId: string): Promise<WorkspacePayload> {
  const client = requireClient();

  const [foliosRes, tasksRes, anchorsRes, entriesRes] = await Promise.all([
    client
      .from('folios')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    client
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('agenda_anchors')
      .select('*')
      .eq('user_id', userId)
      .order('time', { ascending: true }),
    client
      .from('daily_entries')
      .select('*')
      .eq('user_id', userId),
  ]);

  if (foliosRes.error) throw new Error(formatSupabaseError(foliosRes.error));
  if (tasksRes.error) throw new Error(formatSupabaseError(tasksRes.error));
  if (anchorsRes.error) throw new Error(formatSupabaseError(anchorsRes.error));
  if (entriesRes.error) throw new Error(formatSupabaseError(entriesRes.error));

  const dailyEntries: Record<string, DailyEntry> = {};
  for (const row of (entriesRes.data ?? []) as DailyEntryRow[]) {
    const mapped = mapDailyEntryRow(row);
    dailyEntries[mapped.date] = mapped;
  }

  return {
    folios: ((foliosRes.data ?? []) as FolioRow[]).map(mapFolioRow),
    tasks: ((tasksRes.data ?? []) as TaskRow[]).map(mapTaskRow),
    anchors: ((anchorsRes.data ?? []) as AnchorRow[]).map(mapAnchorRow),
    dailyEntries,
  };
}

export async function createTaskRecord(
  userId: string,
  draft: Omit<TaskItem, 'id' | 'createdAt' | 'focusSessions' | 'subtasks'>
): Promise<TaskItem> {
  const client = requireClient();
  const cleanTitle = draft.title.trim();
  if (!cleanTitle) {
    throw new Error('Commitment title cannot be empty.');
  }
  const validDate = assertIsoDate(draft.date, 'Scheduled date');
  const estimatedMinutes = Math.min(1440, Math.max(0, Math.round(draft.estimatedMinutes || 0)));

  const { data, error } = await client
    .from('tasks')
    .insert({
      user_id: userId,
      title: cleanTitle,
      completed: Boolean(draft.completed),
      completed_at: draft.completed ? draft.completedAt ?? new Date().toISOString() : null,
      date: validDate,
      priority: draft.priority,
      category: draft.category,
      folio_id: draft.folioId || null,
      estimated_minutes: estimatedMinutes,
      scheduled_time: draft.scheduledTime || null,
      notes: draft.notes?.trim() ?? '',
      subtasks: [],
      focus_sessions: 0,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create commitment.'));
  }
  return mapTaskRow(data as TaskRow);
}

export async function updateTaskRecord(
  userId: string,
  taskId: string,
  patch: Partial<TaskItem>
): Promise<TaskItem> {
  const client = requireClient();
  const payload: Record<string, unknown> = {};

  if (patch.title !== undefined) {
    const cleanTitle = patch.title.trim();
    if (!cleanTitle) {
      throw new Error('Commitment title cannot be empty.');
    }
    payload.title = cleanTitle;
  }
  if (patch.completed !== undefined) {
    payload.completed = patch.completed;
    payload.completed_at = patch.completed
      ? patch.completedAt ?? new Date().toISOString()
      : null;
  } else if (patch.completedAt !== undefined) {
    payload.completed_at = patch.completedAt || null;
  }
  if (patch.date !== undefined) {
    payload.date = assertIsoDate(patch.date, 'Scheduled date');
  }
  if (patch.priority !== undefined) {
    payload.priority = patch.priority;
  }
  if (patch.category !== undefined) {
    payload.category = patch.category;
  }
  if ('folioId' in patch) {
    payload.folio_id = patch.folioId || null;
  }
  if (patch.estimatedMinutes !== undefined) {
    payload.estimated_minutes = Math.min(
      1440,
      Math.max(0, Math.round(patch.estimatedMinutes || 0))
    );
  }
  if ('scheduledTime' in patch) {
    payload.scheduled_time = patch.scheduledTime || null;
  }
  if (patch.notes !== undefined) {
    payload.notes = patch.notes;
  }
  if (patch.subtasks !== undefined) {
    payload.subtasks = patch.subtasks;
  }
  if (patch.focusSessions !== undefined) {
    payload.focus_sessions = Math.max(0, Math.round(patch.focusSessions));
  }

  const { data, error } = await client
    .from('tasks')
    .update(payload)
    .eq('id', taskId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update commitment.'));
  }
  return mapTaskRow(data as TaskRow);
}

export async function deleteTaskRecord(userId: string, taskId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete commitment.'));
  }
}

export async function createAnchorRecord(
  userId: string,
  draft: Omit<AgendaAnchor, 'id'>
): Promise<AgendaAnchor> {
  const client = requireClient();
  const cleanTitle = draft.title.trim();
  if (!cleanTitle) {
    throw new Error('Anchor title cannot be empty.');
  }
  const validDate = assertIsoDate(draft.date, 'Anchor date');

  const { data, error } = await client
    .from('agenda_anchors')
    .insert({
      user_id: userId,
      date: validDate,
      time: draft.time || '09:00',
      end_time: draft.endTime || null,
      title: cleanTitle,
      location: draft.location?.trim() || null,
      completed: Boolean(draft.completed),
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create agenda anchor.'));
  }
  return mapAnchorRow(data as AnchorRow);
}

export async function updateAnchorRecord(
  userId: string,
  anchorId: string,
  patch: Partial<AgendaAnchor>
): Promise<AgendaAnchor> {
  const client = requireClient();
  const payload: Record<string, unknown> = {};
  if (patch.title !== undefined) {
    const cleanTitle = patch.title.trim();
    if (!cleanTitle) throw new Error('Anchor title cannot be empty.');
    payload.title = cleanTitle;
  }
  if (patch.date !== undefined) payload.date = assertIsoDate(patch.date, 'Anchor date');
  if (patch.time !== undefined) payload.time = patch.time;
  if ('endTime' in patch) payload.end_time = patch.endTime || null;
  if ('location' in patch) payload.location = patch.location?.trim() || null;
  if (patch.completed !== undefined) payload.completed = Boolean(patch.completed);

  const { data, error } = await client
    .from('agenda_anchors')
    .update(payload)
    .eq('id', anchorId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update agenda anchor.'));
  }
  return mapAnchorRow(data as AnchorRow);
}

export async function deleteAnchorRecord(userId: string, anchorId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('agenda_anchors')
    .delete()
    .eq('id', anchorId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete agenda anchor.'));
  }
}

export async function upsertDailyEntryRecord(
  userId: string,
  entry: DailyEntry
): Promise<DailyEntry> {
  const client = requireClient();
  const validDate = assertIsoDate(entry.date, 'Entry date');

  const { data, error } = await client
    .from('daily_entries')
    .upsert(
      {
        user_id: userId,
        date: validDate,
        intention: entry.intention ?? '',
        reflection: entry.reflection ?? '',
        prompt_index: Math.max(0, Math.round(entry.promptIndex || 0)),
      },
      { onConflict: 'user_id,date' }
    )
    .select()
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to save daily entry.'));
  }
  return mapDailyEntryRow(data as DailyEntryRow);
}

export async function createFolioRecord(
  userId: string,
  draft: Omit<FolioProject, 'id' | 'indexLabel' | 'updatedAt'>,
  indexLabel: string
): Promise<FolioProject> {
  const client = requireClient();
  const cleanTitle = draft.title.trim();
  if (!cleanTitle) {
    throw new Error('Folio title cannot be empty.');
  }

  const { data, error } = await client
    .from('folios')
    .insert({
      user_id: userId,
      index_label: indexLabel,
      title: cleanTitle,
      subtitle: draft.subtitle.trim(),
      category: draft.category,
      brief: draft.brief.trim(),
      status: draft.status,
    })
    .select()
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to create folio.'));
  }
  return mapFolioRow(data as FolioRow);
}

export async function updateFolioRecord(
  userId: string,
  folioId: string,
  patch: Partial<FolioProject>
): Promise<FolioProject> {
  const client = requireClient();
  const payload: Record<string, unknown> = {};

  if (patch.title !== undefined) {
    const cleanTitle = patch.title.trim();
    if (!cleanTitle) throw new Error('Folio title cannot be empty.');
    payload.title = cleanTitle;
  }
  if (patch.subtitle !== undefined) payload.subtitle = patch.subtitle;
  if (patch.category !== undefined) payload.category = patch.category;
  if (patch.brief !== undefined) payload.brief = patch.brief;
  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.indexLabel !== undefined) payload.index_label = patch.indexLabel;

  const { data, error } = await client
    .from('folios')
    .update(payload)
    .eq('id', folioId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error || !data) {
    throw new Error(formatSupabaseError(error, 'Failed to update folio.'));
  }
  return mapFolioRow(data as FolioRow);
}

export async function deleteFolioRecord(userId: string, folioId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('folios')
    .delete()
    .eq('id', folioId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(formatSupabaseError(error, 'Failed to delete folio.'));
  }
}

export async function seedSampleWorkspace(
  userId: string,
  todayIso: string
): Promise<WorkspacePayload> {
  const client = requireClient();
  const seed = createSeedData(todayIso);

  const { data: insertedFolios, error: folioError } = await client
    .from('folios')
    .insert(
      seed.folios.map((f) => ({
        user_id: userId,
        index_label: f.indexLabel,
        title: f.title,
        subtitle: f.subtitle,
        category: f.category,
        brief: f.brief,
        status: f.status,
      }))
    )
    .select();

  if (folioError || !insertedFolios) {
    throw new Error(formatSupabaseError(folioError, 'Failed to insert sample folios.'));
  }

  const folioIdMap = new Map<string, string>();
  const mappedFolios = (insertedFolios as FolioRow[]).map((row, idx) => {
    const original = seed.folios[idx];
    if (original) {
      folioIdMap.set(original.id, row.id);
    }
    return mapFolioRow(row);
  });

  const { data: insertedTasks, error: taskError } = await client
    .from('tasks')
    .insert(
      seed.tasks.map((t) => ({
        user_id: userId,
        title: t.title,
        completed: t.completed,
        completed_at: t.completedAt ?? null,
        date: t.date,
        priority: t.priority,
        category: t.category,
        folio_id: t.folioId ? folioIdMap.get(t.folioId) ?? null : null,
        estimated_minutes: t.estimatedMinutes,
        scheduled_time: t.scheduledTime ?? null,
        notes: t.notes,
        subtasks: t.subtasks,
        focus_sessions: t.focusSessions,
      }))
    )
    .select();

  if (taskError || !insertedTasks) {
    throw new Error(formatSupabaseError(taskError, 'Failed to insert sample tasks.'));
  }

  const { data: insertedAnchors, error: anchorError } = await client
    .from('agenda_anchors')
    .insert(
      seed.anchors.map((a) => ({
        user_id: userId,
        date: a.date,
        time: a.time,
        end_time: a.endTime ?? null,
        title: a.title,
        location: a.location ?? null,
        completed: Boolean(a.completed),
      }))
    )
    .select();

  if (anchorError || !insertedAnchors) {
    throw new Error(formatSupabaseError(anchorError, 'Failed to insert sample anchors.'));
  }

  const entriesList = Object.values(seed.dailyEntries);
  const { data: insertedEntries, error: entryError } = await client
    .from('daily_entries')
    .upsert(
      entriesList.map((e) => ({
        user_id: userId,
        date: e.date,
        intention: e.intention,
        reflection: e.reflection,
        prompt_index: e.promptIndex,
      })),
      { onConflict: 'user_id,date' }
    )
    .select();

  if (entryError || !insertedEntries) {
    throw new Error(formatSupabaseError(entryError, 'Failed to insert sample daily entries.'));
  }

  const dailyEntries: Record<string, DailyEntry> = {};
  for (const row of insertedEntries as DailyEntryRow[]) {
    const mapped = mapDailyEntryRow(row);
    dailyEntries[mapped.date] = mapped;
  }

  return {
    folios: mappedFolios,
    tasks: (insertedTasks as TaskRow[]).map(mapTaskRow),
    anchors: (insertedAnchors as AnchorRow[]).map(mapAnchorRow),
    dailyEntries,
  };
}
