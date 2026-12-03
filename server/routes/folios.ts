import { Router } from 'express';
import type { FolioProject, TaskCategory } from '../../src/types';
import {
  FolioRow,
  getSupabaseClient,
  mapFolioRow,
  toFolioInsert,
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
const VALID_STATUSES = new Set<FolioProject['status']>(['Active', 'In Review', 'Archived']);

// GET /api/folios
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    let query = supabase.from('folios').select('*').order('index_label', { ascending: true });

    const { category, status } = req.query;
    if (typeof category === 'string' && VALID_CATEGORIES.has(category as TaskCategory)) {
      query = query.eq('category', category);
    }
    if (typeof status === 'string' && VALID_STATUSES.has(status as FolioProject['status'])) {
      query = query.eq('status', status);
    }

    const { data, error } = await query;
    if (error) handleSupabaseError(error);

    res.json({ folios: (data as FolioRow[]).map(mapFolioRow) });
  })
);

// GET /api/folios/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('folios')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error) handleSupabaseError(error);
    res.json({ folio: mapFolioRow(data as FolioRow) });
  })
);

// POST /api/folios
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      throw new ApiError(400, 'Folio title is required');
    }

    const supabase = getSupabaseClient();
    let indexLabel =
      typeof body.indexLabel === 'string' && body.indexLabel.trim()
        ? body.indexLabel.trim()
        : '';

    if (!indexLabel) {
      const { count, error: countError } = await supabase
        .from('folios')
        .select('id', { count: 'exact', head: true });
      if (countError) handleSupabaseError(countError);
      const nextNum = String((count ?? 0) + 1).padStart(2, '0');
      indexLabel = `Folio ${nextNum}`;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const folio: FolioProject = {
      id:
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim()
          : `folio-${Date.now()}`,
      indexLabel,
      title,
      subtitle:
        typeof body.subtitle === 'string' && body.subtitle.trim()
          ? body.subtitle.trim()
          : 'Working monograph & task ledger',
      category: VALID_CATEGORIES.has(body.category) ? body.category : 'Editorial',
      brief:
        typeof body.brief === 'string' && body.brief.trim()
          ? body.brief.trim()
          : 'Document scope, editorial standards, and milestone commitments.',
      status: VALID_STATUSES.has(body.status) ? body.status : 'Active',
      updatedAt:
        typeof body.updatedAt === 'string' && body.updatedAt ? body.updatedAt : todayIso,
    };

    const { data, error } = await supabase
      .from('folios')
      .insert(toFolioInsert(folio))
      .select('*')
      .single();

    if (error) handleSupabaseError(error);
    res.status(201).json({ folio: mapFolioRow(data as FolioRow) });
  })
);

// PATCH /api/folios/:id
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const updates: Partial<FolioRow> = {
      updated_at:
        typeof body.updatedAt === 'string' && body.updatedAt
          ? body.updatedAt
          : new Date().toISOString().slice(0, 10),
    };

    if (typeof body.indexLabel === 'string') updates.index_label = body.indexLabel;
    if (typeof body.title === 'string') updates.title = body.title;
    if (typeof body.subtitle === 'string') updates.subtitle = body.subtitle;
    if (VALID_CATEGORIES.has(body.category)) updates.category = body.category;
    if (typeof body.brief === 'string') updates.brief = body.brief;
    if (VALID_STATUSES.has(body.status)) updates.status = body.status;

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('folios')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) handleSupabaseError(error);
    res.json({ folio: mapFolioRow(data as FolioRow) });
  })
);

// DELETE /api/folios/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('folios')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();

    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, 'Folio not found');
    }
    res.json({ deleted: true, id: data.id });
  })
);

export default router;
