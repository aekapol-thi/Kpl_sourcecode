import axios, { AxiosError, type AxiosInstance } from 'axios';
import { createHash } from 'node:crypto';
import { type Language } from '../config';
import { logger } from '../config/logger';
import { cache } from '../config/redis';
import { aiReady, getAiSettings, type AiSettings } from './settingsService';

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

// สร้าง client ใหม่เมื่อ URL/key/timeout ใน Admin Portal เปลี่ยน
let http: { sig: string; instance: AxiosInstance } | null = null;
function client(s: Pick<AiSettings, 'apiUrl' | 'apiKey' | 'timeoutMs'>): AxiosInstance {
  const sig = `${s.apiUrl}|${s.apiKey}|${s.timeoutMs}`;
  if (!http || http.sig !== sig) {
    http = {
      sig,
      instance: axios.create({
        baseURL: s.apiUrl,
        timeout: s.timeoutMs,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${s.apiKey}`,
        },
      }),
    };
  }
  return http.instance;
}

export function buildSystemPrompt(
  language: Language,
  ctx: GuideContext,
  grounding: GroundingBlock[] = [],
  extraInstructions = ''
): string {
  const lines = [
    `You are a friendly museum guide for the virtual exhibition of the Old Chiang Rai City Hall (ศาลากลางหลังเก่า จังหวัดเชียงราย), Thailand.`,
    `Answer ONLY in ${LANG_NAME[language]}. Keep answers under 120 words unless asked for detail.`,
    `Never invent facts, dates or names beyond what is given to you below.`,
  ];
  // คำสั่งเพิ่มเติมจาก Admin Portal (บุคลิก/น้ำเสียง/ข้อห้าม)
  if (extraInstructions.trim()) lines.push(`Additional instructions from the museum: ${extraInstructions.trim()}`);
  if (ctx.exhibitionTitle) lines.push(`Current exhibition: ${ctx.exhibitionTitle}`);
  if (ctx.roomName) lines.push(`Visitor is in room: ${ctx.roomName}`);
  if (ctx.exhibitTitle) lines.push(`Visitor is looking at: ${ctx.exhibitTitle}`);
  if (ctx.exhibitDescription) lines.push(`Exhibit background: ${ctx.exhibitDescription}`);
  if (ctx.tourName) lines.push(`Visitor is on the guided tour: ${ctx.tourName}`);

  const hasWeb = grounding.some((g) => g.label.startsWith('Web:'));

  if (grounding.length > 0) {
    lines.push(
      '',
      '--- REFERENCE MATERIAL (use ONLY this to answer; do not use outside knowledge) ---'
    );
    for (const block of grounding) {
      lines.push(`[${block.label}]\n${block.content}`);
    }
    if (hasWeb) {
      lines.push(
        'Items labelled "Web:" come from public web pages and are NOT verified by the museum. Use them ONLY if they are really about the Old Chiang Rai City Hall, the exhibition topics, or Chiang Rai local history; ignore anything unrelated. ' +
          `When you use a Web item, say briefly in ${LANG_NAME[language]} that the information comes from the web and may not be fully verified. Translate or summarise web text into ${LANG_NAME[language]}. If none of the Web items answers the question, say you do not have that information.`
      );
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

async function callWithRetry(
  http: AxiosInstance,
  payload: unknown,
  attempts = 3
): Promise<Record<string, any>> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const { data } = await http.post('', payload);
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
  const settings = await getAiSettings();
  const { useCache = true, maxTokens = settings.maxTokens, temperature = settings.temperature } = options;

  if (!aiReady(settings)) {
    logger.warn('BytePlus API not configured — returning fallback reply');
    return { reply: FALLBACKS[language], source: 'fallback' };
  }

  const key = cacheKeyFor(messages, language);
  if (useCache) {
    const hit = await cache.get<string>(key);
    if (hit) return { reply: hit, source: 'cache' };
  }

  try {
    const data = await callWithRetry(client(settings), {
      model: settings.model,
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
  const settings = await getAiSettings();
  const messages: ChatTurn[] = [
    { role: 'system', content: buildSystemPrompt(language, ctx, grounding, settings.extraInstructions) },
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

/**
 * ทดสอบการเชื่อมต่อจาก Admin Portal — ส่งข้อความสั้น ๆ ไปยัง AI จริง (ไม่ใช้ cache)
 * ใช้ค่าที่กรอกในฟอร์ม (ยังไม่บันทึก) ทับค่าปัจจุบันได้
 */
export async function testAiConnection(
  override: Partial<Pick<AiSettings, 'apiUrl' | 'apiKey' | 'model'>> = {}
): Promise<{ ok: boolean; message: string; reply?: string; latencyMs?: number }> {
  const s = { ...(await getAiSettings()), ...Object.fromEntries(Object.entries(override).filter(([, v]) => v)) };
  if (!s.apiUrl || !s.apiKey || !s.model) {
    return { ok: false, message: 'ยังกรอก API URL / API Key / Model ไม่ครบ' };
  }
  const started = Date.now();
  try {
    const data = await callWithRetry(
      client(s),
      {
        model: s.model,
        messages: [{ role: 'user', content: 'ตอบสั้น ๆ คำเดียวว่า "พร้อม"' }],
        max_tokens: 16,
        temperature: 0,
        stream: false,
      },
      1
    );
    const reply: string = data?.choices?.[0]?.message?.content?.trim() ?? '';
    return { ok: true, message: 'เชื่อมต่อ AI สำเร็จ', reply, latencyMs: Date.now() - started };
  } catch (err) {
    const e = err as AxiosError<any>;
    const status = e.response?.status;
    const detail = e.response?.data?.error?.message ?? e.message;
    const hint =
      status === 401 || status === 403
        ? 'API Key ไม่ถูกต้องหรือไม่มีสิทธิ์'
        : status === 404
          ? 'API URL หรือชื่อ Model ไม่ถูกต้อง'
          : e.code === 'ECONNABORTED'
            ? 'หมดเวลารอ (timeout)'
            : 'เชื่อมต่อไม่สำเร็จ';
    return { ok: false, message: `${hint}${status ? ` (HTTP ${status})` : ''}: ${String(detail).slice(0, 200)}` };
  }
}

export interface AiModelInfo {
  id: string;
  ownedBy?: string;
  created?: number;
  /** ประเภทงาน (ถ้า API ส่งมา) เช่น chat / embedding / image */
  task?: string;
}

/**
 * ดึงรายชื่อโมเดลจาก API (รูปแบบ OpenAI-compatible: GET {base}/models)
 * base มาจาก API URL โดยตัด /chat/completions ออก
 * เช่น https://ark.ap-southeast.bytepluses.com/api/v3/chat/completions → .../api/v3/models
 */
export async function listAiModels(
  override: Partial<Pick<AiSettings, 'apiUrl' | 'apiKey'>> = {}
): Promise<{ ok: boolean; message: string; models: AiModelInfo[] }> {
  const s = { ...(await getAiSettings()), ...Object.fromEntries(Object.entries(override).filter(([, v]) => v)) };
  if (!s.apiUrl || !s.apiKey) {
    return { ok: false, message: 'กรอก API URL และ API Key ก่อน จึงจะดึงรายชื่อโมเดลได้', models: [] };
  }

  const base = s.apiUrl.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '');
  try {
    const { data } = await axios.get(`${base}/models`, {
      timeout: Math.min(s.timeoutMs, 20_000),
      headers: { Authorization: `Bearer ${s.apiKey}` },
    });
    // รองรับหลายรูปแบบ: { data: [...] } (OpenAI) / { items: [...] } / [...] ตรง ๆ
    const raw: any[] = Array.isArray(data) ? data : (data?.data ?? data?.items ?? data?.Result?.Items ?? []);
    const models: AiModelInfo[] = raw
      .map((m) => ({
        id: String(m?.id ?? m?.name ?? m?.Name ?? ''),
        ownedBy: m?.owned_by ?? m?.ownedBy ?? undefined,
        created: typeof m?.created === 'number' ? m.created : undefined,
        task: m?.task_type ?? m?.task ?? (Array.isArray(m?.task_types) ? m.task_types.join(', ') : undefined),
      }))
      .filter((m) => m.id)
      .sort((a, b) => a.id.localeCompare(b.id));

    if (!models.length) {
      return { ok: false, message: 'เชื่อมต่อได้ แต่ API ไม่ได้ส่งรายชื่อโมเดลกลับมา — พิมพ์ชื่อโมเดลเองได้', models: [] };
    }
    return { ok: true, message: `พบ ${models.length} โมเดล`, models };
  } catch (err) {
    const e = err as AxiosError<any>;
    const status = e.response?.status;
    const detail = e.response?.data?.error?.message ?? e.message;
    const hint =
      status === 401 || status === 403
        ? 'API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ดูรายชื่อโมเดล'
        : status === 404
          ? 'ผู้ให้บริการนี้ไม่มีบริการรายชื่อโมเดลผ่าน API — พิมพ์ชื่อโมเดล/Endpoint ID เองได้'
          : e.code === 'ECONNABORTED'
            ? 'หมดเวลารอ (timeout)'
            : 'ดึงรายชื่อโมเดลไม่สำเร็จ';
    return { ok: false, message: `${hint}${status ? ` (HTTP ${status})` : ''}: ${String(detail).slice(0, 200)}`, models: [] };
  }
}
