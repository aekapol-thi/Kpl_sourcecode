import axios, { AxiosError, type AxiosInstance } from 'axios';
import { createHash } from 'node:crypto';
import { config, type Language } from '../config';
import { logger } from '../config/logger';
import { cache } from '../config/redis';

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GuideContext {
  exhibitionTitle?: string;
  roomName?: string;
  exhibitTitle?: string;
  exhibitDescription?: string;
  tourName?: string;
}

/** เนื้อหาอ้างอิงที่ค้นเจอจาก Knowledge Base / ชิ้นงานที่เกี่ยวข้อง — ใช้บังคับขอบเขตการตอบของ AI */
export interface GroundingBlock {
  label: string;
  content: string;
}

export interface AiReply {
  reply: string;
  source: 'byteplus' | 'cache' | 'fallback';
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

const LANG_NAME: Record<Language, string> = {
  th: 'ภาษาไทย',
  en: 'English',
  zh: '简体中文',
};

let http: AxiosInstance | null = null;
function client(): AxiosInstance {
  if (!http) {
    http = axios.create({
      baseURL: config.byteplus.apiUrl,
      timeout: config.byteplus.timeoutMs,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.byteplus.apiKey}`,
      },
    });
  }
  return http;
}

export function buildSystemPrompt(
  language: Language,
  ctx: GuideContext,
  grounding: GroundingBlock[] = []
): string {
  const lines = [
    `You are a friendly museum guide for the virtual exhibitions of King Prajadhipok’s Institute (สถาบันพระปกเกล้า) and the King Prajadhipok Museum, honouring Queen Rambhai Barni, Queen Consort of King Rama VII, Thailand.`,
    `Answer ONLY in ${LANG_NAME[language]}. Keep answers under 120 words unless asked for detail.`,
    `Never invent facts, dates or names beyond what is given to you below.`,
  ];
  if (ctx.exhibitionTitle) lines.push(`Current exhibition: ${ctx.exhibitionTitle}`);
  if (ctx.roomName) lines.push(`Visitor is in room: ${ctx.roomName}`);
  if (ctx.exhibitTitle) lines.push(`Visitor is looking at: ${ctx.exhibitTitle}`);
  if (ctx.exhibitDescription) lines.push(`Exhibit background: ${ctx.exhibitDescription}`);
  if (ctx.tourName) lines.push(`Visitor is on the guided tour: ${ctx.tourName}`);

  if (grounding.length > 0) {
    lines.push(
      '',
      '--- REFERENCE MATERIAL (use ONLY this to answer; do not use outside knowledge) ---'
    );
    for (const block of grounding) {
      lines.push(`[${block.label}]\n${block.content}`);
    }
    lines.push(
      '--- END REFERENCE MATERIAL ---',
      '',
      `If the visitor's question cannot be answered from the reference material or the current room/exhibit above, politely say in ${LANG_NAME[language]} that this is outside what you know about the exhibition, and suggest asking staff — do NOT guess or use outside knowledge.`
    );
  }

  return lines.join('\n');
}

const FALLBACKS: Record<Language, string> = {
  th: 'ขออภัยค่ะ ระบบผู้ช่วยอัจฉริยะไม่พร้อมใช้งานชั่วคราว ลองดูข้อมูลจากป้ายนิทรรศการ แผนที่ หรือเริ่มทัวร์นำชมได้เลยค่ะ',
  en: 'Sorry — the AI guide is temporarily unavailable. You can still browse the exhibit panels, open the map, or start a guided tour.',
  zh: '抱歉，智能导览暂时不可用。您仍可浏览展品信息、打开地图或开始导览。',
};

const cacheKeyFor = (messages: ChatTurn[], language: Language) =>
  `ai:${language}:${createHash('sha256').update(JSON.stringify(messages)).digest('hex').slice(0, 32)}`;

async function callWithRetry(payload: unknown, attempts = 3): Promise<Record<string, any>> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const { data } = await client().post('', payload);
      return data;
    } catch (err) {
      lastErr = err;
      const status = (err as AxiosError).response?.status;
      // 4xx (ยกเว้น 408/429) ไม่ต้อง retry — retry ไปก็ผิดเหมือนเดิม
      if (status && status < 500 && status !== 408 && status !== 429) break;
      const backoff = 400 * 2 ** i + Math.random() * 200;
      logger.warn(`BytePlus call failed (attempt ${i + 1}/${attempts}) status=${status}`);
      await new Promise((r) => setTimeout(r, backoff));
    }
  }
  throw lastErr;
}

/** ส่งข้อความไปยัง BytePlus ModelArk (Doubao/Skylark) แบบ OpenAI-compatible chat completions */
export async function sendChatMessage(
  messages: ChatTurn[],
  language: Language,
  options: { useCache?: boolean; maxTokens?: number; temperature?: number } = {}
): Promise<AiReply> {
  const { useCache = true, maxTokens = 512, temperature = 0.6 } = options;

  if (!config.byteplus.enabled) {
    logger.warn('BytePlus API not configured — returning fallback reply');
    return { reply: FALLBACKS[language], source: 'fallback' };
  }

  const key = cacheKeyFor(messages, language);
  if (useCache) {
    const hit = await cache.get<string>(key);
    if (hit) return { reply: hit, source: 'cache' };
  }

  try {
    const data = await callWithRetry({
      model: config.byteplus.model,
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: false,
    });

    const reply: string =
      data?.choices?.[0]?.message?.content?.trim() ??
      data?.output?.text?.trim() ??
      '';

    if (!reply) throw new Error('Empty completion from BytePlus API');

    // cache คำตอบ 6 ชั่วโมง — คำถามยอดฮิตจะไม่เสียค่า API ซ้ำ
    if (useCache) await cache.set(key, reply, 6 * 3600);

    return { reply, source: 'byteplus', usage: data?.usage };
  } catch (err) {
    logger.error(`BytePlus API error: ${(err as Error).message}`);
    return { reply: FALLBACKS[language], source: 'fallback' };
  }
}

export async function answerVisitorQuestion(
  question: string,
  history: ChatTurn[],
  language: Language,
  ctx: GuideContext,
  grounding: GroundingBlock[] = []
): Promise<AiReply> {
  const messages: ChatTurn[] = [
    { role: 'system', content: buildSystemPrompt(language, ctx, grounding) },
    ...history.slice(-8),
    { role: 'user', content: question },
  ];
  // มี grounding เฉพาะคำถามนี้ → cache แยกตามเนื้อหาอ้างอิงไปด้วยอัตโนมัติ (อยู่ใน messages แล้ว)
  return sendChatMessage(messages, language, { useCache: history.length === 0 });
}

export async function generateExhibitDescription(
  exhibit: { title: string; description?: string | null; category?: string },
  language: Language
): Promise<AiReply> {
  const messages: ChatTurn[] = [
    { role: 'system', content: buildSystemPrompt(language, {}) },
    {
      role: 'user',
      content: [
        `Write a short, engaging museum label (60-100 words) in ${LANG_NAME[language]} for this exhibit.`,
        `Title: ${exhibit.title}`,
        exhibit.category ? `Category: ${exhibit.category}` : '',
        exhibit.description ? `Known facts: ${exhibit.description}` : '',
        'Do not invent dates or names beyond the known facts.',
      ]
        .filter(Boolean)
        .join('\n'),
    },
  ];
  return sendChatMessage(messages, language, { useCache: true, temperature: 0.5 });
}

/** คำถามแนะนำตามบริบท — ตอบได้ทันทีโดยไม่ต้องเรียก API */
export function suggestedQuestions(language: Language, ctx: GuideContext): string[] {
  const has = Boolean(ctx.exhibitTitle);
  const table: Record<Language, string[]> = {
    th: has
      ? ['เล่าเพิ่มเติมเกี่ยวกับชิ้นนี้', 'ชิ้นนี้สำคัญอย่างไร', 'มีชิ้นงานที่คล้ายกันไหม', 'ห้องถัดไปคือห้องอะไร']
      : ['นิทรรศการนี้เกี่ยวกับอะไร', 'แนะนำจุดที่ห้ามพลาด', 'เริ่มทัวร์นำชม', 'ใช้เวลาชมนานเท่าไร'],
    en: has
      ? ['Tell me more about this', 'Why is this important?', 'Show similar exhibits', 'What is the next room?']
      : ['What is this exhibition about?', 'What are the highlights?', 'Start a guided tour', 'How long is the visit?'],
    zh: has
      ? ['详细介绍这件展品', '它为什么重要？', '有类似的展品吗？', '下一个展厅是什么？']
      : ['这个展览讲什么？', '有哪些必看亮点？', '开始导览', '参观需要多久？'],
  };
  return table[language];
}
