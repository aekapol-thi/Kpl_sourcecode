import type { Request, Response } from 'express';
import * as svc from '../services/exhibitionService';
import { ok, BadRequest } from '../utils/response';

export const listExhibitions = async (req: Request, res: Response) =>
  ok(res, await svc.listExhibitions(req.language));

export const getExhibition = async (req: Request, res: Response) =>
  ok(res, await svc.getExhibition(req.params.id, req.language));

export const getExhibitionHotspots = async (req: Request, res: Response) =>
  ok(res, await svc.listExhibitionHotspots(req.params.id, req.language));

export const getExhibitionExhibits = async (req: Request, res: Response) =>
  ok(res, await svc.listExhibitionExhibits(req.params.id, req.language));

export const getRoom = async (req: Request, res: Response) =>
  ok(res, await svc.getRoom(req.params.id, req.language));

export const getRoomExhibits = async (req: Request, res: Response) =>
  ok(res, await svc.listRoomExhibits(req.params.id, req.language));

export const getExhibit = async (req: Request, res: Response) =>
  ok(res, await svc.getExhibit(req.params.id, req.language));

export const getExhibitHotspots = async (req: Request, res: Response) =>
  ok(res, await svc.listExhibitHotspots(req.params.id, req.language));

export const getHotspot = async (req: Request, res: Response) =>
  ok(res, await svc.getHotspot(req.params.id, req.language));

export const listTours = async (req: Request, res: Response) =>
  ok(res, await svc.listTours(req.query.exhibition_id as string | undefined, req.language));

export const getTour = async (req: Request, res: Response) =>
  ok(res, await svc.getTour(req.params.id, req.language));

export const getTourStep = async (req: Request, res: Response) => {
  const tour = await svc.getTour(req.params.id, req.language);
  const current = Number(req.query.step ?? 0);
  const next = tour.steps.find((s: { step: number }) => s.step > current);
  return ok(res, {
    tour_id: tour.id,
    current_step: current,
    next_step: next ?? null,
    is_last: !next,
    total_steps: tour.steps.length,
  });
};

export const search = async (req: Request, res: Response) => {
  const q = (req.query.q as string | undefined)?.trim();
  if (!q || q.length < 2) throw BadRequest('Query parameter "q" must be at least 2 characters');
  return ok(res, await svc.searchExhibits(q, req.language));
};
