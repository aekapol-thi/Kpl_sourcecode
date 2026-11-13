import type { Request, Response } from 'express';
import { z } from 'zod';
import * as analytics from '../services/analyticsService';
import { getAllTranslations, getEntityTranslation, type EntityKind } from '../services/translationService';
import { ok, BadRequest } from '../utils/response';
import { SUPPORTED_LANGUAGES, type Language } from '../config';

// ---------- translations ----------
export const getTranslations = async (req: Request, res: Response) => {
  const lang = req.params.language as Language;
  if (!(SUPPORTED_LANGUAGES as readonly string[]).includes(lang))
    throw BadRequest(`Unsupported language "${lang}"`);
  return ok(res, await getAllTranslations(lang));
};

export const getOneTranslation = async (req: Request, res: Response) => {
  const { type, id, language } = req.params;
  if (!(SUPPORTED_LANGUAGES as readonly string[]).includes(language))
    throw BadRequest(`Unsupported language "${language}"`);
  return ok(res, await getEntityTranslation(type as EntityKind, id, language as Language));
};

// ---------- analytics ----------
const eventSchema = z.object({
  session_id: z.string().min(1).max(64),
  event_type: z.string().min(1).max(64),
  room_id: z.string().uuid().optional(),
  exhibit_id: z.string().uuid().optional(),
  duration_seconds: z.number().int().min(0).max(86_400).optional(),
  payload: z.record(z.unknown()).optional(),
});
const trackSchema = z.union([eventSchema, z.object({ events: z.array(eventSchema).max(50) })]);

export const trackEvents = async (req: Request, res: Response) => {
  const parsed = trackSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('Invalid analytics payload', parsed.error.flatten());

  const raw = 'events' in parsed.data ? parsed.data.events : [parsed.data];
  const count = await analytics.track(
    raw.map((e) => ({
      sessionId: e.session_id,
      eventType: e.event_type,
      userAgent: req.header('user-agent'),
      language: req.language,
      roomId: e.room_id,
      exhibitId: e.exhibit_id,
      durationSeconds: e.duration_seconds,
      payload: e.payload,
    }))
  );
  return ok(res, { tracked: count }, undefined, 202);
};

export const getSummary = async (req: Request, res: Response) => {
  const days = Math.min(Math.max(Number(req.query.days ?? 30), 1), 365);
  return ok(res, await analytics.summary(days));
};
