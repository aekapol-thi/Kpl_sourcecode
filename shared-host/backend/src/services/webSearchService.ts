import axios from 'axios';
import { logger } from '../config/logger';
import type { Language } from '../config';
import type { AiSettings } from './settingsService';
import { contentWords, wordCoverage } from './knowledgeService';

/**
 * ค้นข้อมูลจากเว็บให้ AI Chat — ใช้เมื่อไม่พบข้อมูลใน Knowledge Base เท่านั้น และอยู่ในขอบเขตเรื่องเดียวกับนิทรรศการ
 *
 * ตัวกั้นขอบเขต 3 ชั้น (ทำในโค้ด ไม่พึ่งการเชื่อฟังของ AI อย่างเดียว):
 *  1) คำถามต้องมี "คำบอกขอบเขต" (เช่น เชียงราย, พญามังราย, ศาลากลางหลังเก่า) อย่างน้อยหนึ่งคำ
 *  2) ผลค้นแต่ละรายการต้องมีคำบอกขอบเขตในหัวข้อหรือเนื้อหาด้วย — ผลที่ไม่เกี่ยวถูกทิ้ง
 *  3) คำสั่งให้ AI ใช้เฉพาะผลที่เกี่ยวข้อง และระบุว่าข้อมูลมาจากเว็บ (ดู byteplusService.buildSystemPrompt)
 */

export type WebProvider = 'wikipedia' | 'brave' | 'tavily';

export interface WebResult {
  title: string;
  url: string;
  snippet: string;
}

export interface WebSearchReport {
  provider: WebProvider;
  inScope: boolean;
  matchedTerm: string | null;
  query: string;
  results: WebResult[];
  /** ผลที่ได้จากผู้ให้บริการแต่ถูกทิ้งเพราะไม่เกี่ยวกับขอบเขต */
  dropped: number;
  message: string;
}

type WebSettings = Pick<AiSettings, 'webProvider' | 'webApiKey' | 'webScopeTerms' | 'webMaxResults'>;

const USER_AGENT = 'ChiangRaiExhibitionBot/1.0 (virtual exhibition guide; contact via site admin)';
const TIMEOUT_MS = 6_000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 200;
const cache = new Map<string, { at: number; value: WebSearchReport }>();

export const parseScopeTerms = (raw: string): string[] =>
  [...new Set(raw.split(/[\n,;]+/).map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2))];

const firstMatch = (text: string, terms: string[]) => {
  const t = text.toLowerCase();
  return terms.find((term) => t.includes(term)) ?? null;
};

/** ตัดคำบอกขอบเขตออกจากคำถาม เหลือเฉพาะ "ประเด็นที่ถาม" (เช่น ปีที่สร้าง, ผู้ก่อตั้ง) ไว้ตรวจความเกี่ยวข้องของผลค้น */
function topicWords(query: string, terms: string[]): string[] {
  let rest = query.toLowerCase();
  for (const t of [...terms].sort((a, b) => b.length - a.length)) rest = rest.split(t).join(' ');
  return contentWords(rest);
}

/** ชื่อกว้าง ๆ ที่พบในเรื่องเกี่ยวกับเชียงรายแทบทุกเรื่อง — ใช้เป็นหลักฐานว่าเรื่องตรงขอบเขตไม่ได้ลำพัง */
const GENERIC_TERMS = new Set(['เชียงราย', 'chiang rai', 'chiangrai', '清莱']);

/** ผลค้นต้องมีคำประเด็นของคำถามอย่างน้อยหนึ่งในสามส่วน — กันผลที่แค่เกี่ยวกับเชียงรายกว้าง ๆ */
const MIN_TOPIC_COVERAGE = 0.34;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
const stripTags = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

// ---------------------------------------------------------------------------
// ผู้ให้บริการ

async function wikipedia(query: string, language: Language, limit: number): Promise<WebResult[]> {
  // ส่งข้อความเดิมโดยตัดแค่คำถามท้ายประโยคออก — ตัวตัดคำไทยมักแยกชื่อเฉพาะ (เช่น "งำเมือง") เป็นสองท่อนจนค้นไม่เจอ
  const words =
    query
      .replace(/(คืออะไร|เมื่อไหร่|เมื่อไร|เมื่อใด|อย่างไร|ที่ไหน|หรือไม่|หรือเปล่า|เท่าไร|เท่าไหร่|อะไร|ใคร|ไหม|ครับ|ค่ะ|คะ|หน่อย|ช่วยบอก|ช่วยเล่า|บอก|เล่า)/g, ' ')
      .replace(/[?？!！]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || query;
  // ภาษาของผู้ชมก่อน แล้วค่อยลองไทย/อังกฤษ (เนื้อหาเรื่องเชียงรายภาษาไทยมักครบกว่า)
  const langs = [...new Set<string>([language, 'th', 'en'])];
  const out: WebResult[] = [];
  for (const lang of langs) {
    if (out.length >= limit) break;
    const { data } = await axios.get(`https://${lang === 'zh' ? 'zh' : lang}.wikipedia.org/w/api.php`, {
      timeout: TIMEOUT_MS,
      headers: { 'User-Agent': USER_AGENT },
      params: {
        action: 'query',
        generator: 'search',
        gsrsearch: words,
        gsrlimit: limit,
        prop: 'extracts|info',
        exintro: 1,
        explaintext: 1,
        exchars: 1200,
        exlimit: 'max',
        inprop: 'url',
        format: 'json',
        utf8: 1,
      },
    });
    const pages: any[] = Object.values(data?.query?.pages ?? {});
    pages.sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
    for (const p of pages) {
      if (!p?.extract) continue;
      out.push({ title: String(p.title), url: String(p.fullurl), snippet: clip(String(p.extract).replace(/\s+/g, ' ').trim(), 1200) });
    }
  }
  return out;
}

async function brave(query: string, language: Language, key: string, limit: number): Promise<WebResult[]> {
  const { data } = await axios.get('https://api.search.brave.com/res/v1/web/search', {
    timeout: TIMEOUT_MS,
    headers: { Accept: 'application/json', 'X-Subscription-Token': key, 'User-Agent': USER_AGENT },
    params: { q: query, count: limit * 2, search_lang: language === 'zh' ? 'zh-hans' : language, safesearch: 'moderate' },
  });
  return (data?.web?.results ?? []).map((r: any) => ({
    title: stripTags(String(r.title ?? '')),
    url: String(r.url ?? ''),
    snippet: clip(stripTags(String(r.description ?? '')), 1200),
  }));
}

async function tavily(query: string, key: string, limit: number): Promise<WebResult[]> {
  const { data } = await axios.post(
    'https://api.tavily.com/search',
    { query, max_results: limit * 2, search_depth: 'basic', include_answer: false },
    { timeout: TIMEOUT_MS, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': USER_AGENT } }
  );
  return (data?.results ?? []).map((r: any) => ({
    title: stripTags(String(r.title ?? '')),
    url: String(r.url ?? ''),
    snippet: clip(stripTags(String(r.content ?? '')), 1200),
  }));
}

// ---------------------------------------------------------------------------

/** ค้นเว็บพร้อมรายงานรายละเอียด (ใช้ทั้งในแชทและปุ่มทดลองในหน้า Admin) */
export async function searchWebDetailed(
  query: string,
  language: Language,
  s: WebSettings,
  options: { useCache?: boolean } = {}
): Promise<WebSearchReport> {
  const terms = parseScopeTerms(s.webScopeTerms);
  const matchedTerm = firstMatch(query, terms);
  const base: WebSearchReport = {
    provider: s.webProvider,
    inScope: Boolean(matchedTerm),
    matchedTerm,
    query,
    results: [],
    dropped: 0,
    message: '',
  };

  if (!matchedTerm) {
    return { ...base, message: 'คำถามนี้ไม่เกี่ยวกับขอบเขตของนิทรรศการ (ไม่พบคำบอกขอบเขต) — จึงไม่ค้นเว็บ' };
  }
  if (s.webProvider !== 'wikipedia' && !s.webApiKey) {
    return { ...base, message: `ยังไม่ได้ใส่ API Key ของ ${s.webProvider === 'brave' ? 'Brave Search' : 'Tavily'}` };
  }

  const cacheKey = `${s.webProvider}|${language}|${query.toLowerCase()}|${s.webMaxResults}|${terms.join(',')}`;
  const hit = cache.get(cacheKey);
  if (options.useCache !== false && hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  let raw: WebResult[];
  try {
    raw =
      s.webProvider === 'brave'
        ? await brave(query, language, s.webApiKey, s.webMaxResults)
        : s.webProvider === 'tavily'
          ? await tavily(query, s.webApiKey, s.webMaxResults)
          : await wikipedia(query, language, s.webMaxResults);
  } catch (err) {
    const e = err as { response?: { status?: number }; message?: string };
    const status = e.response?.status;
    return {
      ...base,
      message:
        status === 401 || status === 403 || status === 422
          ? 'API Key ของบริการค้นเว็บไม่ถูกต้องหรือไม่มีสิทธิ์'
          : status === 429
            ? 'บริการค้นเว็บถูกจำกัดจำนวนครั้ง (429) — ลองใหม่ภายหลัง'
            : `ค้นเว็บไม่สำเร็จ: ${String(e.message ?? '').slice(0, 120)}`,
    };
  }

  // ชั้นที่ 2: เก็บเฉพาะผลที่พูดถึงเรื่องในขอบเขตจริง ๆ และตัดรายการซ้ำ
  const seen = new Set<string>();
  const topic = topicWords(query, terms);
  const kept = raw.filter((r) => {
    if (!r.url || !r.snippet || seen.has(r.url)) return false;
    seen.add(r.url);
    const text = `${r.title}\n${r.snippet}`;
    if (!firstMatch(text, terms)) return false;
    // ถ้าคำถามมีประเด็นเฉพาะมากพอ ผลต้องพูดถึงประเด็นนั้นด้วย (ไม่ใช่แค่ชื่อจังหวัด)
    // หน้าที่ชื่อเรื่องเป็นเรื่องเฉพาะในขอบเขตเอง (เช่น หน้า "พญามังราย") ถือว่าเกี่ยวข้อง
    const titleHit = firstMatch(r.title, terms.filter((t) => !GENERIC_TERMS.has(t)));
    return Boolean(titleHit) || topic.length < 3 || wordCoverage(topic, text) >= MIN_TOPIC_COVERAGE;
  });
  const report: WebSearchReport = {
    ...base,
    results: kept.slice(0, s.webMaxResults),
    dropped: raw.length - kept.length,
    message: kept.length ? `พบ ${Math.min(kept.length, s.webMaxResults)} รายการที่เกี่ยวข้อง` : 'ค้นแล้วไม่พบข้อมูลที่เกี่ยวข้องกับขอบเขตของนิทรรศการ',
  };

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(cacheKey, { at: Date.now(), value: report });
  return report;
}

/** สำหรับแชท: คืนเฉพาะผลที่ใช้ได้ — ถ้าผิดพลาดใด ๆ ถือว่าไม่พบ (ไม่ทำให้แชทล่ม) */
export async function searchWeb(query: string, language: Language, s: WebSettings): Promise<WebResult[]> {
  try {
    const report = await searchWebDetailed(query, language, s);
    return report.results;
  } catch (err) {
    logger.warn(`Web search failed: ${(err as Error).message.slice(0, 200)}`);
    return [];
  }
}
