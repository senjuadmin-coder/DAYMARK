import { Router } from 'express';
import type { DailyEntry } from '../../src/types';
import {
  DailyEntryRow,
  getSupabaseClient,
  mapDailyEntryRow,
  toDailyEntryInsert,
} from '../supabase';
import { ApiError, asyncHandler, handleSupabaseError } from '../utils/http';

const router = Router();

// GET /api/daily-entries
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('daily_entries')
      .select('*')
      .order('date', { ascending: false });

    if (error) handleSupabaseError(error);

    const dailyEntries: Record<string, DailyEntry> = {};
    for (const row of data as DailyEntryRow[]) {
      dailyEntries[row.date] = mapDailyEntryRow(row);
    }

    res.json({ dailyEntries });
  })
);

// GET /api/daily-entries/:date
router.get(
  '/:date',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('daily_entries')
      .select('*')
      .eq('date', req.params.date)
      .maybeSingle();

    if (error) handleSupabaseError(error);

    const entry: DailyEntry = data
      ? mapDailyEntryRow(data as DailyEntryRow)
      : {
          date: req.params.date,
          intention: '',
          reflection: '',
          promptIndex: 0,
        };

    res.json({ entry });
  })
);

// PUT /api/daily-entries/:date (Upsert intention, reflection, promptIndex)
router.put(
  '/:date',
  asyncHandler(async (req, res) => {
    const date = req.params.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new ApiError(400, 'Date parameter must be in YYYY-MM-DD format');
    }

    const body = req.body ?? {};
    const supabase = getSupabaseClient();

    const { data: existing, error: fetchError } = await supabase
      .from('daily_entries')
      .select('*')
      .eq('date', date)
      .maybeSingle();

    if (fetchError) handleSupabaseError(fetchError);

    const base: DailyEntry = existing
      ? mapDailyEntryRow(existing as DailyEntryRow)
      : { date, intention: '', reflection: '', promptIndex: 0 };

    const merged: DailyEntry = {
      date,
      intention: typeof body.intention === 'string' ? body.intention : base.intention,
      reflection: typeof body.reflection === 'string' ? body.reflection : base.reflection,
      promptIndex:
        typeof body.promptIndex === 'number' && body.promptIndex >= 0
          ? Math.floor(body.promptIndex)
          : base.promptIndex,
    };

    const { data, error } = await supabase
      .from('daily_entries')
      .upsert(toDailyEntryInsert(merged), { onConflict: 'date' })
      .select('*')
      .single();

    if (error) handleSupabaseError(error);
    res.json({ entry: mapDailyEntryRow(data as DailyEntryRow) });
  })
);

// DELETE /api/daily-entries/:date
router.delete(
  '/:date',
  asyncHandler(async (req, res) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('daily_entries')
      .delete()
      .eq('date', req.params.date)
      .select('date')
      .maybeSingle();

    if (error) handleSupabaseError(error);
    if (!data) {
      throw new ApiError(404, 'Daily entry not found');
    }
    res.json({ deleted: true, date: data.date });
  })
);

export default router;
