import { db } from '../config/db';
import { config, type Language } from '../config';
import { logger } from '../config/logger';

/**
 * ค่าตั้งค่า AI ที่แก้ได้จาก Admin Portal
 * ลำดับความสำคัญ: ค่าในฐานข้อมูล (ตาราง app_settings) → ค่าใน .env → ค่าเริ่มต้น
 * แคชไว้ในหน่วยความจำสั้น ๆ เพื่อไม่ต้องอ่านฐานข้อมูลทุกข้อความแชท
 * (แอปอาจรันหลาย process — process อื่นจะเห็นค่าใหม่ภายใน CACHE_MS)
 */
export interface AiSettings {
  enabled: boolean;
  apiUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  temperature: number;
  maxTokens: number;
  /** ปฏิเสธคำถามนอกเรื่องทันทีโดยไม่เรียก AI เมื่อไม่พบข้อมูลใน Knowledge Base/ชิ้นงาน */
  strictMode: boolean;
  /** คำสั่งเพิ่มเติมสำหรับผู้ช่วย (บุคลิก น้ำเสียง ข้อห้าม) ต่อท้าย system prompt */
  extraInstructions: string;
  refusal: Record<Language, string>;
  /** ค้นข้อมูลจากเว็บเมื่อไม่มีใน Knowledge (เฉพาะคำถามที่อยู่ในขอบเขตเรื่องของนิทรรศการ) */
  webEnabled: boolean;
  webProvider: 'wikipedia' | 'brave' | 'tavily';
  webApiKey: string;
  /** คำที่บอกขอบเขตเรื่อง — คำถามและผลค้นต้องมีอย่างน้อยหนึ่งคำ (บรรทัดละคำ) */
  webScopeTerms: string;
  webMaxResults: number;
}

/** ข้อมูลที่ส่งให้หน้า Admin — ไม่ส่ง API key ตัวจริง */
export type AiSettingsPublic = Omit<AiSettings, 'apiKey' | 'webApiKey'> & {
  apiKeySet: boolean;
  apiKeyHint: string;
  webApiKeySet: boolean;
  webApiKeyHint: string;
  ready: boolean;
};

export const DEFAULT_SCOPE_TERMS =
  'เชียงราย\nchiang rai\nchiangrai\n清莱\nศาลากลางหลังเก่า\nศาลากลางจังหวัดเชียงราย\nold city hall\nพญามังราย\nมังราย\nmangrai\n孟莱\nล้านนา\nlanna\nเวียงกุมกาม\nwiang kum kam\nดอยทอง\nวัดงำเมือง\nวัดกลางเวียง';

const DEFAULT_REFUSAL: Record<Language, string> = {
  th: 'ขอบคุณสำหรับคำถามค่ะ แต่เรื่องนี้อยู่นอกเหนือข้อมูลของนิทรรศการนี้ ลองถามเกี่ยวกับชิ้นงาน ห้องจัดแสดง หรือประวัติศาสตร์ที่เกี่ยวข้องได้เลยค่ะ หรือสอบถามเจ้าหน้าที่เพิ่มเติมได้ค่ะ',
  en: "Thanks for asking — that's outside what I know about this exhibition. Feel free to ask about the exhibits, rooms, or related history, or check with our staff for anything else.",
  zh: '感谢您的提问，不过这超出了本展览的资讯范围。您可以询问关于展品、展厅或相关历史的问题，或向工作人员咨询其他事项。',
};

const KEYS = {
  enabled: 'ai.enabled',
  apiUrl: 'ai.api_url',
  apiKey: 'ai.api_key',
  model: 'ai.model',
  timeoutMs: 'ai.timeout_ms',
  temperature: 'ai.temperature',
  maxTokens: 'ai.max_tokens',
  strictMode: 'ai.strict_mode',
  extraInstructions: 'ai.extra_instructions',
  refusalTh: 'ai.refusal_th',
  refusalEn: 'ai.refusal_en',
  refusalZh: 'ai.refusal_zh',
  webEnabled: 'ai.web_enabled',
  webProvider: 'ai.web_provider',
  webApiKey: 'ai.web_api_key',
  webScopeTerms: 'ai.web_scope_terms',
  webMaxResults: 'ai.web_max_results',
} as const;

const CACHE_MS = 15_000;
let cached: { at: number; value: AiSettings } | null = null;

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : fallback;
};
const bool = (v: string | undefined, fallback: boolean) => (v === undefined ? fallback : v === 'true');
const text = (v: string | undefined, fallback: string) => (v === undefined || v === '' ? fallback : v);

async function readRows(): Promise<Record<string, string>> {
  try {
    const rows: { key: string; value: string | null }[] = await db('app_settings').where('key', 'like', 'ai.%');
    return Object.fromEntries(rows.map((r) => [r.key, r.value ?? '']));
  } catch {
    // ตารางยังไม่ถูกสร้าง (ยังไม่ได้ Restart หลังอัปเดต) → ใช้ค่าจาก .env ไปก่อน
    return {};
  }
}

export async function getAiSettings(): Promise<AiSettings> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  const r = await readRows();
  const value: AiSettings = {
    enabled: bool(r[KEYS.enabled], true),
    apiUrl: text(r[KEYS.apiUrl], config.byteplus.apiUrl),
    apiKey: text(r[KEYS.apiKey], config.byteplus.apiKey),
    model: text(r[KEYS.model], config.byteplus.model),
    timeoutMs: num(r[KEYS.timeoutMs], config.byteplus.timeoutMs),
    temperature: num(r[KEYS.temperature], 0.6),
    maxTokens: num(r[KEYS.maxTokens], 512),
    strictMode: bool(r[KEYS.strictMode], true),
    extraInstructions: r[KEYS.extraInstructions] ?? '',
    refusal: {
      th: text(r[KEYS.refusalTh], DEFAULT_REFUSAL.th),
      en: text(r[KEYS.refusalEn], DEFAULT_REFUSAL.en),
      zh: text(r[KEYS.refusalZh], DEFAULT_REFUSAL.zh),
    },
    webEnabled: bool(r[KEYS.webEnabled], false),
    webProvider: (['wikipedia', 'brave', 'tavily'].includes(r[KEYS.webProvider]) ? r[KEYS.webProvider] : 'wikipedia') as AiSettings['webProvider'],
    webApiKey: text(r[KEYS.webApiKey], ''),
    webScopeTerms: text(r[KEYS.webScopeTerms], DEFAULT_SCOPE_TERMS),
    webMaxResults: Math.min(5, Math.max(1, num(r[KEYS.webMaxResults], 3))),
  };
  cached = { at: Date.now(), value };
  return value;
}

/** พร้อมเรียก AI จริงหรือไม่ (เปิดใช้งาน + มี URL + key + model) */
export const aiReady = (s: AiSettings) => s.enabled && Boolean(s.apiUrl && s.apiKey && s.model);

export function toPublic(s: AiSettings): AiSettingsPublic {
  const { apiKey, webApiKey, ...rest } = s;
  return {
    ...rest,
    webApiKeySet: Boolean(webApiKey),
    webApiKeyHint: webApiKey ? `••••${webApiKey.slice(-4)}` : '',
    apiKeySet: Boolean(apiKey),
    // แสดงแค่ 4 ตัวท้าย ให้แอดมินรู้ว่าใช้ key ไหนอยู่ โดยไม่เปิดเผย key จริง
    apiKeyHint: apiKey ? `••••${apiKey.slice(-4)}` : '',
    ready: aiReady(s),
  };
}

export interface AiSettingsUpdate {
  enabled?: boolean;
  apiUrl?: string;
  /** undefined = ไม่เปลี่ยน, '' = ลบ (กลับไปใช้ค่าใน .env) */
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  temperature?: number;
  maxTokens?: number;
  strictMode?: boolean;
  extraInstructions?: string;
  refusal?: Partial<Record<Language, string>>;
  webEnabled?: boolean;
  webProvider?: AiSettings['webProvider'];
  /** undefined = ไม่เปลี่ยน, '' = ลบ */
  webApiKey?: string;
  webScopeTerms?: string;
  webMaxResults?: number;
}

export async function updateAiSettings(input: AiSettingsUpdate): Promise<AiSettings> {
  const entries: [string, string][] = [];
  const put = (key: string, v: unknown) => {
    if (v !== undefined) entries.push([key, String(v)]);
  };
  put(KEYS.enabled, input.enabled);
  put(KEYS.apiUrl, input.apiUrl?.trim());
  put(KEYS.apiKey, input.apiKey?.trim());
  put(KEYS.model, input.model?.trim());
  put(KEYS.timeoutMs, input.timeoutMs);
  put(KEYS.temperature, input.temperature);
  put(KEYS.maxTokens, input.maxTokens);
  put(KEYS.strictMode, input.strictMode);
  put(KEYS.extraInstructions, input.extraInstructions);
  put(KEYS.refusalTh, input.refusal?.th);
  put(KEYS.refusalEn, input.refusal?.en);
  put(KEYS.refusalZh, input.refusal?.zh);
  put(KEYS.webEnabled, input.webEnabled);
  put(KEYS.webProvider, input.webProvider);
  put(KEYS.webApiKey, input.webApiKey?.trim());
  put(KEYS.webScopeTerms, input.webScopeTerms);
  put(KEYS.webMaxResults, input.webMaxResults);

  await db.transaction(async (trx) => {
    for (const [key, value] of entries) {
      await trx('app_settings').where({ key }).del();
      await trx('app_settings').insert({ key, value, updated_at: new Date() });
    }
  });
  cached = null;
  logger.info(`Admin updated AI settings: ${entries.map(([k]) => k).join(', ')}`);
  return getAiSettings();
}
