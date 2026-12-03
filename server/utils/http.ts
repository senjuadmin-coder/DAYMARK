import type { NextFunction, Request, Response } from 'express';
import { getSupabaseConfigStatus } from '../supabase';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function requireSupabaseConfigured(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    res.status(503).json({
      error: 'Supabase is not configured on the backend',
      configured: false,
      hint: 'Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY) in .env',
    });
    return;
  }
  next();
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function handleSupabaseError(error: { message: string; code?: string; details?: string }): never {
  if (error.code === 'PGRST116') {
    throw new ApiError(404, 'Record not found', error.details || error.message);
  }
  throw new ApiError(500, error.message || 'Database error', error.details);
}
