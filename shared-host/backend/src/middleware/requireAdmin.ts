import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/response';
import { verifyToken, type AdminUser } from '../services/adminAuthService';

declare module 'express-serve-static-core' {
  interface Request {
    admin?: AdminUser;
  }
}

/** ต้องมี header Authorization: Bearer <token> ที่ได้จาก /api/admin/login */
export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : undefined;
    const admin = await verifyToken(token);
    if (!admin) return next(new AppError(401, 'UNAUTHORIZED', 'กรุณาเข้าสู่ระบบผู้ดูแลอีกครั้ง'));
    req.admin = admin;
    next();
  } catch (err) {
    next(err);
  }
}
