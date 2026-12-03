import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import anchorsRouter from './server/routes/anchors';
import dailyEntriesRouter from './server/routes/dailyEntries';
import foliosRouter from './server/routes/folios';
import tasksRouter from './server/routes/tasks';
import workspaceRouter from './server/routes/workspace';
import { getSupabaseClient, getSupabaseConfigStatus } from './server/supabase';
import { ApiError, requireSupabaseConfigured } from './server/utils/http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Health & Supabase configuration check (safe public metadata only)
  app.get('/api/health', async (_req: Request, res: Response) => {
    const config = getSupabaseConfigStatus();
    let connected = false;
    let dbError: string | null = null;

    if (config.configured) {
      try {
        const supabase = getSupabaseClient();
        const { error } = await supabase
          .from('folios')
          .select('id', { count: 'exact', head: true });
        if (error) {
          dbError = error.message;
        } else {
          connected = true;
        }
      } catch (err) {
        dbError = err instanceof Error ? err.message : 'Unknown Supabase error';
      }
    }

    res.json({
      status: 'ok',
      supabase: {
        configured: config.configured,
        connected,
        activeKeySource: config.activeKeySource,
        hasPublishableKey: config.hasPublishableKey,
        hasAnonKey: config.hasAnonKey,
        hasServiceRoleKey: config.hasServiceRoleKey,
        error: dbError,
      },
    });
  });

  // Public Supabase keys endpoint for client initialization if needed
  app.get('/api/config', (_req: Request, res: Response) => {
    const config = getSupabaseConfigStatus();
    res.json({
      supabaseUrl: config.url,
      publishableKey:
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
        null,
      anonKey:
        process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || null,
      configured: config.configured,
    });
  });

  // CRUD API Routes (protected by Supabase configuration guard)
  app.use('/api/workspace', requireSupabaseConfigured, workspaceRouter);
  app.use('/api/tasks', requireSupabaseConfigured, tasksRouter);
  app.use('/api/folios', requireSupabaseConfigured, foliosRouter);
  app.use('/api/anchors', requireSupabaseConfigured, anchorsRouter);
  app.use('/api/daily-entries', requireSupabaseConfigured, dailyEntriesRouter);

  // Unknown API routes -> 404 JSON
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  // Serve built frontend in production if dist/ exists
  const distDir = path.resolve(__dirname, 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Centralized Error Handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({
        error: err.message,
        details: err.details,
      });
      return;
    }

    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[Daymark API Error]', err);
    res.status(500).json({ error: message });
  });

  return app;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  const port = Number(process.env.PORT || 3001);
  const app = createApp();
  app.listen(port, () => {
    const status = getSupabaseConfigStatus();
    console.log(
      `[Daymark Backend] listening on http://localhost:${port} (Supabase configured: ${status.configured}, key source: ${status.activeKeySource})`
    );
  });
}
