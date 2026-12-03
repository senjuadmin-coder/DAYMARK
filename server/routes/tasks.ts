import { Router } from 'express';
import type { TaskCategory, TaskItem, TaskPriority } from '../../src/types';
import {
  getSupabaseClient,
  mapTaskRow,
  TaskRow,
  toTaskInsert,
} from '../supabase';
import { ApiError, asyncHandler, handleSupabaseError } from '../utils/http';

const router = Router();

const VALID_CATEGORIES = new Set<TaskCategory>([
  'Editorial',
  'Studio',
  'Research',
  'Personal',
  'Correspondence',
]);
const VALID_PRIORITIES = new Set<TaskPriority>(['primary', 'standard']);

// GET /api/tasks?date=YYYY-MM-DD&folioId=...&completed=true|false&priority=...&category=...
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    let query = supabase.from('tasks').select('*').order('created_at', { ascending: false });

    const { date, folioId, completed, priority, category } = req.query;
    if (typeof date === 'string' && date) {
      query = query.eq('date', date);
    }
    if (typeof folioId === 'string' && folioId) {
      query = query.eq('folio_id', folioId);
    }
    if (completed === 'true' || completed === 'false') {
      query = query.eq('completed', completed === 'true');
    }
    if (typeof priority === 'string' && VALID_PRIORITIES.has(priority as TaskPriority)) {
      query = query.eq('priority', priority);
    }
    if (typeof category === 'string' && VALID_CATEGORIES.has(category as TaskCategory)) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error) handleSupabaseError(error);

    res.json({ tasks: (data as TaskRow[]).map(mapTaskRow) });
  })
);

// GET /api/tasks/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) handleSupabaseError(error);
    res.json({ task: mapTaskRow(data as TaskRow) });
  })
);

// POST /api/tasks
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      throw new ApiError(400, 'Task title is required');
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const task: TaskItem = {
      id:
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim()
          : `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      completed: Boolean(body.completed),
      completedAt:
        typeof body.completedAt === 'string' && body.completedAt ? body.completedAt : undefined,
      date: typeof body.date === 'string' && body.date ? body.date : todayIso,
      priority: VALID_PRIORITIES.has(body.priority) ? body.priority : 'standard',
      category: VALID_CATEGORIES.has(body.category) ? body.category : 'Editorial',
      folioId: typeof body.folioId === 'string' && body.folioId ? body.folioId : undefined,
      estimatedMinutes:
        typeof body.estimatedMinutes === 'number' && body.estimatedMinutes >= 0
          ? Math.round(body.estimatedMinutes)
          : 30,
      scheduledTime:
        typeof body.scheduledTime === 'string' && body.scheduledTime
          ? body.scheduledTime
          : undefined,
      notes: typeof body.notes === 'string' ? body.notes : '',
      subtasks: Array.isArray(body.subtasks) ? body.subtasks : [],
      focusSessions:
        typeof body.focusSessions === 'number' && body.focusSessions >= 0
          ? Math.round(body.focusSessions)
          : 0,
      createdAt:
        typeof body.createdAt === 'string' && body.createdAt ? body.createdAt : todayIso,
    };

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('tasks')
      .insert(toTaskInsert(task))
      .select('*')
      .single();

    if (error) handleSupabaseError(error);
    res.status(201).json({ task: mapTaskRow(data as TaskRow) });
  })
);

// PATCH /api/tasks/:id
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updates: Partial<TaskRow> = {};

    if (typeof body.title === 'string') updates.title = body.title;
    if (typeof body.completed === 'boolean') {
      updates.completed = body.completed;
      if (body.completed && body.completedAt === undefined) {
        updates.completed_at = new Date().toISOString();
      } else if (!body.completed && body.completedAt === undefined) {
        updates.completed_at = null;
      }
    }
    if (body.completedAt !== undefined) {
      updates.completed_at = body.completedAt || null;
    }
    if (typeof body.date === 'string') updates.date = body.date;
    if (VALID_PRIORITIES.has(body.priority)) updates.priority = body.priority;
    if (VALID_CATEGORIES.has(body.category)) updates.category = body.category;
    if (body.folioId !== undefined) updates.folio_id = body.folioId || null;
    if (typeof body.estimatedMinutes === 'number') {
      updates.estimated_minutes = Math.max(0, Math.round(body.estimatedMinutes));
    }
    if (body.scheduledTime !== undefined) {
      updates.scheduled_time = body.scheduledTime || null;
    }
    if (typeof body.notes === 'string') updates.notes = body.notes;
    if (Array.isArray(body.subtasks)) updates.subtasks = body.subtasks;
    if (typeof body.focusSessions === 'number') {
      updates.focus_sessions = Math.max(0, Math.round(body.focusSessions));
    }

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, 'No valid task fields provided for update');
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) handleSupabaseError(error);
    res.json({ task: mapTaskRow(data as TaskRow) });
  })
);

// DELETE /api/tasks/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();

    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, 'Task not found');
    }
    res.json({ deleted: true, id: data.id });
  })
);

export default router;
