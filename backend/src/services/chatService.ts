import { db } from '../config/db';
import type { Language } from '../config';
import {
  answerVisitorQuestion,
  suggestedQuestions,
  type ChatTurn,
  type GroundingBlock,
  type GuideContext,
} from './byteplusService';
import { OFF_TOPIC_REFUSALS, searchExhibitsForGrounding, searchKnowledge } from './knowledgeService';

const HISTORY_LIMIT = 20;

export async function getHistory(sessionId: string, limit = HISTORY_LIMIT) {
  const rows = await db('chat_messages')
    .select('id', 'role', 'content', 'language', 'room_id', 'exhibit_id', 'created_at')
    .where('session_id', sessionId)
    .orderBy('created_at', 'desc')
    .limit(limit);
  return rows.reverse();
}

async function buildContext(
  roomId?: string,
  exhibitId?: string
): Promise<{ ctx: GuideContext; exhibitionId?: string }> {
  const ctx: GuideContext = {};
  let exhibitionId: string | undefined;

  if (exhibitId) {
    const exhibit = await db('exhibits').select('title', 'description', 'room_id').where('id', exhibitId).first();
    if (exhibit) {
      ctx.exhibitTitle = exhibit.title;
      ctx.exhibitDescription = exhibit.description ?? undefined;
      roomId ??= exhibit.room_id;
    }
  }

  if (roomId) {
    const room = await db('rooms as r')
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
async function findGrounding(
  message: string,
  language: Language,
  exhibitionId: string | undefined,
  hasCurrentContext: boolean
): Promise<GroundingBlock[] | null> {
  const [knowledge, exhibits] = await Promise.all([
    searchKnowledge(message, language, exhibitionId),
    searchExhibitsForGrounding(message, language),
  ]);

  const blocks: GroundingBlock[] = [
    ...knowledge.map((k) => ({ label: `FAQ: ${k.question}`, content: k.answer })),
    ...exhibits.map((e) => ({ label: `Exhibit: ${e.title}`, content: e.description ?? '' })),
  ];

  // ผู้ชมกำลังยืนอยู่หน้าห้อง/ชิ้นงานอยู่แล้ว ถือว่ามีบริบทพอให้ตอบได้ แม้ค้นไม่เจอเพิ่มเติม
  if (blocks.length === 0 && !hasCurrentContext) return null;
  return blocks;
}

export async function handleMessage(params: {
  sessionId: string;
  message: string;
  language: Language;
  roomId?: string;
  exhibitId?: string;
}) {
  const { sessionId, message, language, roomId, exhibitId } = params;

  const stored = await getHistory(sessionId, 8);
  const history: ChatTurn[] = stored.map((m) => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: m.content,
  }));

  const { ctx, exhibitionId } = await buildContext(roomId, exhibitId);
  const hasCurrentContext = Boolean(ctx.exhibitTitle || ctx.roomName);
  const grounding = await findGrounding(message, language, exhibitionId, hasCurrentContext);

  // ไม่พบเนื้อหาเกี่ยวข้องเลย และผู้ชมก็ไม่ได้ยืนดูอะไรอยู่ — ปฏิเสธแบบตายตัว ไม่เรียก AI
  // (การันตีพฤติกรรม 100% ไม่พึ่งการเชื่อฟังของโมเดลอย่างเดียว และประหยัดค่า API ด้วย)
  const ai =
    grounding === null
      ? { reply: OFF_TOPIC_REFUSALS[language], source: 'fallback' as const }
      : await answerVisitorQuestion(message, history, language, ctx, grounding);

  await db('chat_messages').insert([
    {
      session_id: sessionId,
      role: 'user',
      content: message,
      language,
      room_id: roomId ?? null,
      exhibit_id: exhibitId ?? null,
    },
    {
      session_id: sessionId,
      role: 'assistant',
      content: ai.reply,
      language,
      room_id: roomId ?? null,
      exhibit_id: exhibitId ?? null,
    },
  ]);

  const related = exhibitId
    ? await db('exhibits as e')
        .join('exhibits as src', 'src.category', 'e.category')
        .where('src.id', exhibitId)
        .whereNot('e.id', exhibitId)
        .select('e.id', 'e.slug', 'e.title')
        .limit(3)
    : [];

  return {
    reply: ai.reply,
    source: ai.source,
    suggestions: suggestedQuestions(language, ctx),
    related_exhibits: related,
    context: ctx,
  };
}

export async function clearHistory(sessionId: string) {
  return db('chat_messages').where('session_id', sessionId).del();
}
