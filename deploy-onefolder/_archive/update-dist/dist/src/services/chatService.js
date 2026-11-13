"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getHistory = getHistory;
exports.handleMessage = handleMessage;
exports.clearHistory = clearHistory;
const db_1 = require("../config/db");
const byteplusService_1 = require("./byteplusService");
const knowledgeService_1 = require("./knowledgeService");
const id_1 = require("../utils/id");
const HISTORY_LIMIT = 20;
async function getHistory(sessionId, limit = HISTORY_LIMIT) {
    const rows = await (0, db_1.db)('chat_messages')
        .select('id', 'role', 'content', 'language', 'room_id', 'exhibit_id', 'created_at')
        .where('session_id', sessionId)
        .orderBy('created_at', 'desc')
        .limit(limit);
    return rows.reverse();
}
async function buildContext(roomId, exhibitId) {
    const ctx = {};
    let exhibitionId;
    if (exhibitId) {
        const exhibit = await (0, db_1.db)('exhibits').select('title', 'description', 'room_id').where('id', exhibitId).first();
        if (exhibit) {
            ctx.exhibitTitle = exhibit.title;
            ctx.exhibitDescription = exhibit.description ?? undefined;
            roomId ??= exhibit.room_id;
        }
    }
    if (roomId) {
        const room = await (0, db_1.db)('rooms as r')
            .join('exhibitions as ex', 'ex.id', 'r.exhibition_id')
            .select('r.name as room_name', 'ex.title as exhibition_title', 'ex.id as exhibition_id')
            .where('r.id', roomId)
            .first();
        if (room) {
            ctx.roomName = room.room_name;
            ctx.exhibitionTitle = room.exhibition_title;
            exhibitionId = room.exhibition_id;
        }
    }
    return { ctx, exhibitionId };
}
/**
 * ค้นเนื้อหาอ้างอิงจาก Knowledge Base + ชิ้นงานที่เกี่ยวข้อง
 * คืนค่า null ถ้าไม่พบอะไรเกี่ยวข้องเลย (ใช้เป็นสัญญาณให้ปฏิเสธแบบตายตัว)
 */
async function findGrounding(message, language, exhibitionId, hasCurrentContext) {
    const [knowledge, exhibits] = await Promise.all([
        (0, knowledgeService_1.searchKnowledge)(message, language, exhibitionId),
        (0, knowledgeService_1.searchExhibitsForGrounding)(message, language),
    ]);
    const blocks = [
        ...knowledge.map((k) => ({ label: `FAQ: ${k.question}`, content: k.answer })),
        ...exhibits.map((e) => ({ label: `Exhibit: ${e.title}`, content: e.description ?? '' })),
    ];
    // ผู้ชมกำลังยืนอยู่หน้าห้อง/ชิ้นงานอยู่แล้ว ถือว่ามีบริบทพอให้ตอบได้ แม้ค้นไม่เจอเพิ่มเติม
    if (blocks.length === 0 && !hasCurrentContext)
        return null;
    return blocks;
}
async function handleMessage(params) {
    const { sessionId, message, language, roomId, exhibitId } = params;
    const stored = await getHistory(sessionId, 8);
    const history = stored.map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
    }));
    const { ctx, exhibitionId } = await buildContext(roomId, exhibitId);
    const hasCurrentContext = Boolean(ctx.exhibitTitle || ctx.roomName);
    const grounding = await findGrounding(message, language, exhibitionId, hasCurrentContext);
    // ไม่พบเนื้อหาเกี่ยวข้องเลย และผู้ชมก็ไม่ได้ยืนดูอะไรอยู่ — ปฏิเสธแบบตายตัว ไม่เรียก AI
    // (การันตีพฤติกรรม 100% ไม่พึ่งการเชื่อฟังของโมเดลอย่างเดียว และประหยัดค่า API ด้วย)
    const ai = grounding === null
        ? { reply: knowledgeService_1.OFF_TOPIC_REFUSALS[language], source: 'fallback' }
        : await (0, byteplusService_1.answerVisitorQuestion)(message, history, language, ctx, grounding);
    await (0, db_1.db)('chat_messages').insert([
        {
            id: (0, id_1.newId)(),
            session_id: sessionId,
            role: 'user',
            content: message,
            language,
            room_id: roomId ?? null,
            exhibit_id: exhibitId ?? null,
        },
        {
            id: (0, id_1.newId)(),
            session_id: sessionId,
            role: 'assistant',
            content: ai.reply,
            language,
            room_id: roomId ?? null,
            exhibit_id: exhibitId ?? null,
        },
    ]);
    const related = exhibitId
        ? await (0, db_1.db)('exhibits as e')
            .join('exhibits as src', 'src.category', 'e.category')
            .where('src.id', exhibitId)
            .whereNot('e.id', exhibitId)
            .select('e.id', 'e.slug', 'e.title')
            .limit(3)
        : [];
    return {
        reply: ai.reply,
        source: ai.source,
        suggestions: (0, byteplusService_1.suggestedQuestions)(language, ctx),
        related_exhibits: related,
        context: ctx,
    };
}
async function clearHistory(sessionId) {
    return (0, db_1.db)('chat_messages').where('session_id', sessionId).del();
}
//# sourceMappingURL=chatService.js.map