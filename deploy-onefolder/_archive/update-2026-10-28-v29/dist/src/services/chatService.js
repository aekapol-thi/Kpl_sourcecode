"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getHistory = getHistory;
exports.handleMessage = handleMessage;
exports.clearHistory = clearHistory;
const db_1 = require("../config/db");
const byteplusService_1 = require("./byteplusService");
const knowledgeService_1 = require("./knowledgeService");
const settingsService_1 = require("./settingsService");
const webSearchService_1 = require("./webSearchService");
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
    const [knowledge, exhibits, sources] = await Promise.all([
        (0, knowledgeService_1.safeSearch)('faq', () => (0, knowledgeService_1.searchKnowledge)(message, language, exhibitionId)),
        (0, knowledgeService_1.safeSearch)('exhibits', () => (0, knowledgeService_1.searchExhibitsForGrounding)(message, language)),
        (0, knowledgeService_1.safeSearch)('sources', () => (0, knowledgeService_1.searchSourceChunks)(message, exhibitionId)),
    ]);
    const blocks = [
        ...knowledge.map((k) => ({ label: `FAQ: ${k.question}`, content: k.answer })),
        // ชิ้นงานเดียวกันอาจอยู่หลายห้อง (ชื่อซ้ำ) — ส่งให้ AI ครั้งเดียวพอ
        ...exhibits
            .filter((e, i, all) => all.findIndex((x) => x.title === e.title) === i)
            .map((e) => ({ label: `Exhibit: ${e.title}`, content: e.description ?? '' })),
        // ข้อมูลจากแหล่งความรู้ (ลิงก์/ไฟล์/โฟลเดอร์) — อาจเป็นภาษาไทย AI จะสรุปตอบเป็นภาษาของผู้ชมเอง
        ...sources.map((c) => ({ label: `Source: ${c.sourceTitle}`, content: c.content })),
    ];
    // ผู้ชมกำลังยืนอยู่หน้าห้อง/ชิ้นงานอยู่แล้ว ถือว่ามีบริบทพอให้ตอบได้ แม้ค้นไม่เจอเพิ่มเติม
    if (blocks.length === 0 && !hasCurrentContext)
        return null;
    return blocks;
}
/** ลิงก์ภาษาไทยที่ถูกเข้ารหัส (%E0%B8...) แสดงเป็นตัวอักษรอ่านได้ — ถ้าถอดรหัสไม่ได้ใช้ลิงก์เดิม */
function readableUrl(url) {
    try {
        return decodeURI(url);
    }
    catch {
        return url;
    }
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
    let grounding = await findGrounding(message, language, exhibitionId, hasCurrentContext);
    const settings = await (0, settingsService_1.getAiSettings)();
    // ไม่มีข้อมูลใน Knowledge/ชิ้นงาน → (ถ้าเปิดไว้) ค้นเว็บ โดยจำกัดเฉพาะคำถามและผลที่อยู่ในขอบเขตของนิทรรศการ
    let webResults = [];
    if (settings.webEnabled && (grounding === null || grounding.length === 0)) {
        webResults = await (0, webSearchService_1.searchWeb)(message, language, settings);
        if (webResults.length) {
            grounding = webResults.map((r) => ({ label: `Web: ${r.title} (${r.url})`, content: r.snippet }));
        }
    }
    // ไม่พบเนื้อหาเกี่ยวข้องเลย และผู้ชมก็ไม่ได้ยืนดูอะไรอยู่ — ปฏิเสธแบบตายตัว ไม่เรียก AI
    // (การันตีพฤติกรรม 100% ไม่พึ่งการเชื่อฟังของโมเดลอย่างเดียว และประหยัดค่า API ด้วย)
    // strict mode ปิดได้จาก Admin Portal — ถ้าปิด จะส่งให้ AI ตอบเองแม้ไม่พบข้อมูลอ้างอิง
    const ai = grounding === null && settings.strictMode
        ? { reply: settings.refusal[language], source: 'fallback' }
        : await (0, byteplusService_1.answerVisitorQuestion)(message, history, language, ctx, grounding ?? []);
    if (webResults.length && ai.source !== 'fallback') {
        const heading = {
            th: 'ข้อมูลจากเว็บ (นิทรรศการยังไม่ได้ตรวจสอบ) อ้างอิง:',
            en: 'From the web (not verified by the exhibition). Sources:',
            zh: '以下信息来自网络（展览方尚未核实）。来源：',
        };
        ai.reply = `${ai.reply.trim()}\n\n${heading[language]}\n${webResults.map((r) => `• ${r.title} — ${readableUrl(r.url)}`).join('\n')}`;
    }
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