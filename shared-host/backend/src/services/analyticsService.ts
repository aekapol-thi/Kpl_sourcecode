import { db } from '../config/db';
import { newId } from '../utils/id';

export interface TrackEvent {
  sessionId: string;
  eventType: string;
  userAgent?: string;
  language?: string;
  roomId?: string;
  exhibitId?: string;
  durationSeconds?: number;
  payload?: Record<string, unknown>;
}

export async function track(events: TrackEvent[]) {
  if (!events.length) return 0;
  const rows = events.map((e) => ({
    id: newId(),
    session_id: e.sessionId,
    event_type: e.eventType,
    user_agent: e.userAgent?.slice(0, 512) ?? null,
    language: e.language ?? null,
    room_id: e.roomId ?? null,
    exhibit_id: e.exhibitId ?? null,
    duration_seconds: e.durationSeconds ?? null,
    payload: JSON.stringify(e.payload ?? {}),
  }));
  await db('analytics').insert(rows);
  return rows.length;
}

export async function summary(days = 30) {
  const since = db.raw(`now() - interval ${Number(days)} day`);

  const [sessions] = await db('analytics')
    .where('created_at', '>=', since)
    .countDistinct<{ count: string }[]>('session_id as count');

  const byEvent = await db('analytics')
    .where('created_at', '>=', since)
    .select('event_type')
    .count('* as count')
    .groupBy('event_type');

  const byLanguage = await db('analytics')
    .where('created_at', '>=', since)
    .whereNotNull('language')
    .select('language')
    .countDistinct('session_id as sessions')
    .groupBy('language');

  const topExhibits = await db('analytics as a')
    .join('exhibits as e', 'e.id', 'a.exhibit_id')
    .where('a.created_at', '>=', since)
    .andWhere('a.event_type', 'view_exhibit')
    .select('e.id', 'e.title')
    .count('* as views')
    .groupBy('e.id', 'e.title')
    .orderBy('views', 'desc')
    .limit(10);

  const timePerRoom = await db('analytics as a')
    .join('rooms as r', 'r.id', 'a.room_id')
    .where('a.created_at', '>=', since)
    .whereNotNull('a.duration_seconds')
    .select('r.id', 'r.name')
    .avg('a.duration_seconds as avg_seconds')
    .groupBy('r.id', 'r.name');

  return {
    period_days: days,
    unique_sessions: Number(sessions?.count ?? 0),
    events_by_type: byEvent,
    sessions_by_language: byLanguage,
    top_exhibits: topExhibits,
    avg_time_per_room: timePerRoom,
  };
}
