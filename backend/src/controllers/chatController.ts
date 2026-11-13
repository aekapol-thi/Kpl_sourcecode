import type { Request, Response } from 'express';
import { z } from 'zod';
import * as chatService from '../services/chatService';
import { suggestedQuestions } from '../services/byteplusService';
import { ok, BadRequest } from '../utils/response';

const messageSchema = z.object({
  message: z.string().min(1).max(1000),
  session_id: z.string().min(1).max(64),
  room_id: z.string().uuid().optional(),
  exhibit_id: z.string().uuid().optional(),
});

export const postMessage = async (req: Request, res: Response) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) throw BadRequest('Invalid chat payload', parsed.error.flatten());

  const { message, session_id, room_id, exhibit_id } = parsed.data;
  const result = await chatService.handleMessage({
    sessionId: session_id,
    message,
    language: req.language,
    roomId: room_id,
    exhibitId: exhibit_id,
  });

  return ok(res, result);
};

export const getHistory = async (req: Request, res: Response) =>
  ok(res, await chatService.getHistory(req.params.session_id));

export const deleteHistory = async (req: Request, res: Response) => {
  const deleted = await chatService.clearHistory(req.params.session_id);
  return ok(res, { deleted });
};

export const getSuggestions = async (req: Request, res: Response) =>
  ok(
    res,
    suggestedQuestions(req.language, {
      exhibitTitle: req.query.exhibit_title as string | undefined,
      roomName: req.query.room_name as string | undefined,
    })
  );
