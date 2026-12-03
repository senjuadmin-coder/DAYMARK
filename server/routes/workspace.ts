import { Router } from 'express';
import { createSeedData } from '../../src/data/seedData';
import type { DailyEntry } from '../../src/types';
import {
  AnchorRow,
  DailyEntryRow,
  FolioRow,
  getSupabaseClient,
  mapAnchorRow,
  mapDailyEntryRow,
  mapFolioRow,
  mapTaskRow,
  TaskRow,
  toAnchorInsert,
  toDailyEntryInsert,
  toFolioInsert,
  toTaskInsert,
} from '../supabase';
import { asyncHandler, handleSupabaseError } from '../utils/http';

const router = Router();

async function fetchFullWorkspace() {
  const supabase = getSupabaseClient();
  const [foliosRes, tasksRes, anchorsRes, entriesRes] = await Promise.all([
    supabase.from('folios').select('*').order('index_label', { ascending: true }),
    supabase.from('tasks').select('*').order('created_at', { ascending: false }),
    supabase
      .from('anchors')
      .select('*')
      .order('date', { ascending: true })
      .order('time', { ascending: true }),
    supabase.from('daily_entries').select('*').order('date', { ascending: false }),
  ]);

  if (foliosRes.error) handleSupabaseError(foliosRes.error);
  if (tasksRes.error) handleSupabaseError(tasksRes.error);
  if (anchorsRes.error) handleSupabaseError(anchorsRes.error);
  if (entriesRes.error) handleSupabaseError(entriesRes.error);

  const dailyEntries: Record<string, DailyEntry> = {};
  for (const row of (entriesRes.data ?? []) as DailyEntryRow[]) {
    dailyEntries[row.date] = mapDailyEntryRow(row);
  }

  return {
    folios: ((foliosRes.data ?? []) as FolioRow[]).map(mapFolioRow),
    tasks: ((tasksRes.data ?? []) as TaskRow[]).map(mapTaskRow),
    anchors: ((anchorsRes.data ?? []) as AnchorRow[]).map(mapAnchorRow),
    dailyEntries,
  };
}

// GET /api/workspace — loads full studio state; optionally seeds on first run if empty
router.get(
  '/',
  asyncHandler(async (req, res) => {
    let workspace = await fetchFullWorkspace();
    const isEmpty =
      workspace.folios.length === 0 &&
      workspace.tasks.length === 0 &&
      workspace.anchors.length === 0 &&
      Object.keys(workspace.dailyEntries).length === 0;

    if (isEmpty && req.query.seedIfEmpty !== 'false') {
      const todayIso =
        typeof req.query.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.today)
          ? req.query.today
          : new Date().toISOString().slice(0, 10);
      await seedDatabase(todayIso);
      workspace = await fetchFullWorkspace();
    }

    res.json(workspace);
  })
);

async function seedDatabase(baseTodayIso: string) {
  const seed = createSeedData(baseTodayIso);
  const supabase = getSupabaseClient();

  const foliosRes = await supabase
    .from('folios')
    .upsert(seed.folios.map(toFolioInsert), { onConflict: 'id' });
  if (foliosRes.error) handleSupabaseError(foliosRes.error);

  const tasksRes = await supabase
    .from('tasks')
    .upsert(seed.tasks.map(toTaskInsert), { onConflict: 'id' });
  if (tasksRes.error) handleSupabaseError(tasksRes.error);

  const anchorsRes = await supabase
    .from('anchors')
    .upsert(seed.anchors.map(toAnchorInsert), { onConflict: 'id' });
  if (anchorsRes.error) handleSupabaseError(anchorsRes.error);

  const entriesRes = await supabase
    .from('daily_entries')
    .upsert(Object.values(seed.dailyEntries).map(toDailyEntryInsert), {
      onConflict: 'date',
    });
  if (entriesRes.error) handleSupabaseError(entriesRes.error);
}

// POST /api/workspace/seed — upserts default editorial studio seed data into Supabase
router.post(
  '/seed',
  asyncHandler(async (req, res) => {
    const todayIso =
      typeof req.body?.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.today)
        ? req.body.today
        : new Date().toISOString().slice(0, 10);

    await seedDatabase(todayIso);
    const workspace = await fetchFullWorkspace();
    res.status(201).json({ seeded: true, ...workspace });
  })
);

export default router;
