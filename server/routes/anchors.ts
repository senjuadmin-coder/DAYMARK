import { Router } from 'express';
import type { AgendaAnchor } from '../../src/types';
import {
  AnchorRow,
  getSupabaseClient,
  mapAnchorRow,
  toAnchorInsert,
} from '../supabase';
import { ApiError, asyncHandler, handleSupabaseError } from '../utils/http';

const router = Router();

// GET /api/anchors?date=YYYY-MM-DD
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    let query = supabase
      .from('anchors')
      .select('*')
      .order('date', { ascending: true })
      .order('time', { ascending: true });

    if (typeof req.query.date === 'string' && req.query.date) {
      query = query.eq('date', req.query.date);
    }

    const { data, error } = await query;
    if (error) handleSupabaseError(error);

    res.json({ anchors: (data as AnchorRow[]).map(mapAnchorRow) });
  })
);

// GET /api/anchors/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('anchors')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) handleSupabaseError(error);
    res.json({ anchor: mapAnchorRow(data as AnchorRow) });
  })
);

// POST /api/anchors
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      throw new ApiError(400, 'Anchor title is required');
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const anchor: AgendaAnchor = {
      id:
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim()
          : `anc-${Date.now()}`,
      date: typeof body.date === 'string' && body.date ? body.date : todayIso,
      time: typeof body.time === 'string' && body.time ? body.time : '09:00',
      endTime: typeof body.endTime === 'string' && body.endTime ? body.endTime : undefined,
      title,
      location:
        typeof body.location === 'string' && body.location.trim()
          ? body.location.trim()
          : undefined,
      completed: Boolean(body.completed),
    };

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('anchors')
      .insert(toAnchorInsert(anchor))
      .select('*')
      .single();

    if (error) handleSupabaseError(error);
    res.status(201).json({ anchor: mapAnchorRow(data as AnchorRow) });
  })
);

// PATCH /api/anchors/:id
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updates: Partial<AnchorRow> = {};

    if (typeof body.date === 'string') updates.date = body.date;
    if (typeof body.time === 'string') updates.time = body.time;
    if (body.endTime !== undefined) updates.end_time = body.endTime || null;
    if (typeof body.title === 'string') updates.title = body.title;
    if (body.location !== undefined) updates.location = body.location || null;
    if (typeof body.completed === 'boolean') updates.completed = body.completed;

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, 'No valid anchor fields provided for update');
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('anchors')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) handleSupabaseError(error);
    res.json({ anchor: mapAnchorRow(data as AnchorRow) });
  })
);

// DELETE /api/anchors/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('anchors')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();

    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, 'Anchor not found');
    }
    res.json({ deleted: true, id: data.id });
  })
);

export default router;
