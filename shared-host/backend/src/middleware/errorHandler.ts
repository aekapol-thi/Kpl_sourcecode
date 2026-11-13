import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger';
import { AppError, fail } from '../utils/response';

export function notFoundHandler(req: Request, res: Response) {
  return fail(res, 404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.path} does not exist`);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    if (err.status >= 500) logger.error(err);
    return fail(res, err.status, err.code, err.message, err.details);
  }

  logger.error(err as Error);
  return fail(res, 500, 'INTERNAL_ERROR', 'เกิดข้อผิดพลาดภายในระบบ / Internal server error');
}

/** ห่อ async controller ให้ error ตกไปที่ errorHandler อัตโนมัติ */
export const asyncHandler =
  <T extends Request>(fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as T, res, next)).catch(next);
  };
