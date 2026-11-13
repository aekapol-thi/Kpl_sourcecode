"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.track = track;
exports.summary = summary;
const db_1 = require("../config/db");
const id_1 = require("../utils/id");
async function track(events) {
    if (!events.length)
        return 0;
    const rows = events.map((e) => ({
        id: (0, id_1.newId)(),
        session_id: e.sessionId,
        event_type: e.eventType,
        user_agent: e.userAgent?.slice(0, 512) ?? null,
        language: e.language ?? null,
        room_id: e.roomId ?? null,
        exhibit_id: e.exhibitId ?? null,
        duration_seconds: e.durationSeconds ?? null,
        payload: JSON.stringify(e.payload ?? {}),
    }));
    await (0, db_1.db)('analytics').insert(rows);
    return rows.length;
}
async function summary(days = 30) {
    const since = db_1.db.raw(`now() - interval ${Number(days)} day`);
    const [sessions] = await (0, db_1.db)('analytics')
        .where('created_at', '>=', since)
        .countDistinct('session_id as count');
    const byEvent = await (0, db_1.db)('analytics')
        .where('created_at', '>=', since)
        .select('event_type')
        .count('* as count')
        .groupBy('event_type');
    const byLanguage = await (0, db_1.db)('analytics')
        .where('created_at', '>=', since)
        .whereNotNull('language')
        .select('language')
        .countDistinct('session_id as sessions')
        .groupBy('language');
    const topExhibits = await (0, db_1.db)('analytics as a')
        .join('exhibits as e', 'e.id', 'a.exhibit_id')
        .where('a.created_at', '>=', since)
        .andWhere('a.event_type', 'view_exhibit')
        .select('e.id', 'e.title')
        .count('* as views')
        .groupBy('e.id', 'e.title')
        .orderBy('views', 'desc')
        .limit(10);
    const timePerRoom = await (0, db_1.db)('analytics as a')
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
//# sourceMappingURL=analyticsService.js.map