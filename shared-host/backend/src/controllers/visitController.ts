import type { Request, Response } from 'express';
import { z } from 'zod';
import { ok, BadRequest } from '../utils/response';
import * as visits from '../services/visitService';

const hitSchema = z.object({
  visitor_id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  path: z.string().max(200),
  lang: z.string().max(8).optional(),
});

/** หน้าเว็บเรียกทุกครั้งที่เปิดหน้า — นับผู้เข้าชมไม่ซ้ำต่อวัน + การเปิดหน้า */
export const hit = async (req: Request, res: Response) => {
  const parsed = hitSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('invalid');
  const r = await visits.recordHit({
    visitorId: parsed.data.visitor_id,
    path: parsed.data.path,
    lang: parsed.data.lang,
    userAgent: req.header('user-agent'),
  });
  return ok(res, r, undefined, 202);
};

/** ยอดผู้เข้าชมรวมสำหรับแสดงบนหน้าเว็บ */
export const publicSummary = async (_req: Request, res: Response) => ok(res, await visits.publicSummary());
