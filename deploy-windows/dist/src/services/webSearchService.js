"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseScopeTerms = void 0;
exports.searchWebDetailed = searchWebDetailed;
exports.searchWeb = searchWeb;
const axios_1 = __importDefault(require("axios"));
const logger_1 = require("../config/logger");
const knowledgeService_1 = require("./knowledgeService");
const USER_AGENT = 'RambhaiVirtualExhibitionBot/1.0 (virtual exhibition guide; contact via site admin)';
const TIMEOUT_MS = 6_000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const CACHE_MAX = 200;
const cache = new Map();
const parseScopeTerms = (raw) => [...new Set(raw.split(/[\n,;]+/).map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 2))];
exports.parseScopeTerms = parseScopeTerms;
const firstMatch = (text, terms) => {
    const t = text.toLowerCase();
    return terms.find((term) => t.includes(term)) ?? null;
};
/** ตัดคำบอกขอบเขตออกจากคำถาม เหลือเฉพาะ "ประเด็นที่ถาม" (เช่น ปีที่สร้าง, ผู้ก่อตั้ง) ไว้ตรวจความเกี่ยวข้องของผลค้น */
function topicWords(query, terms) {
    let rest = query.toLowerCase();
    for (const t of [...terms].sort((a, b) => b.length - a.length))
        rest = rest.split(t).join(' ');
    return (0, knowledgeService_1.contentWords)(rest);
}
/** ชื่อกว้าง ๆ ที่พบในเรื่องของนิทรรศการนี้แทบทุกเรื่อง — ใช้เป็นหลักฐานว่าเรื่องตรงขอบเขตไม่ได้ลำพัง */
const GENERIC_TERMS = new Set(['พระบรมราชินี', 'queen', 'รัชกาลที่ 7', 'rama vii', 'ประเทศไทย', 'thailand', 'สยาม', 'siam', '泰国']);
/** ผลค้นต้องมีคำประเด็นของคำถามอย่างน้อยหนึ่งในสามส่วน — กันผลที่แค่เกี่ยวกับหัวข้อกว้าง ๆ */
const MIN_TOPIC_COVERAGE = 0.34;
const clip = (s, n) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
const stripTags = (s) => s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
// ---------------------------------------------------------------------------
// ผู้ให้บริการ
async function wikipedia(query, language, limit) {
    // ส่งข้อความเดิมโดยตัดแค่คำถามท้ายประโยคออก — ตัวตัดคำไทยมักแยกชื่อเฉพาะ (เช่น "งำเมือง") เป็นสองท่อนจนค้นไม่เจอ
    const words = query
        .replace(/(คืออะไร|เมื่อไหร่|เมื่อไร|เมื่อใด|อย่างไร|ที่ไหน|หรือไม่|หรือเปล่า|เท่าไร|เท่าไหร่|อะไร|ใคร|ไหม|ครับ|ค่ะ|คะ|หน่อย|ช่วยบอก|ช่วยเล่า|บอก|เล่า)/g, ' ')
        .replace(/[?？!！]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || query;
    // ภาษาของผู้ชมก่อน แล้วค่อยลองไทย/อังกฤษ (เนื้อหาเรื่องพระราชประวัติภาษาไทยมักครบกว่า)
    const langs = [...new Set([language, 'th', 'en'])];
    const out = [];
    for (const lang of langs) {
        if (out.length >= limit)
            break;
        const { data } = await axios_1.default.get(`https://${lang === 'zh' ? 'zh' : lang}.wikipedia.org/w/api.php`, {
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
        const pages = Object.values(data?.query?.pages ?? {});
        pages.sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
        for (const p of pages) {
            if (!p?.extract)
                continue;
            out.push({ title: String(p.title), url: String(p.fullurl), snippet: clip(String(p.extract).replace(/\s+/g, ' ').trim(), 1200) });
        }
    }
    return out;
}
async function brave(query, language, key, limit) {
    const { data } = await axios_1.default.get('https://api.search.brave.com/res/v1/web/search', {
        timeout: TIMEOUT_MS,
        headers: { Accept: 'application/json', 'X-Subscription-Token': key, 'User-Agent': USER_AGENT },
        params: { q: query, count: limit * 2, search_lang: language === 'zh' ? 'zh-hans' : language, safesearch: 'moderate' },
    });
    return (data?.web?.results ?? []).map((r) => ({
        title: stripTags(String(r.title ?? '')),
        url: String(r.url ?? ''),
        snippet: clip(stripTags(String(r.description ?? '')), 1200),
    }));
}
async function tavily(query, key, limit) {
    const { data } = await axios_1.default.post('https://api.tavily.com/search', { query, max_results: limit * 2, search_depth: 'basic', include_answer: false }, { timeout: TIMEOUT_MS, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': USER_AGENT } });
    return (data?.results ?? []).map((r) => ({
        title: stripTags(String(r.title ?? '')),
        url: String(r.url ?? ''),
        snippet: clip(stripTags(String(r.content ?? '')), 1200),
    }));
}
// ---------------------------------------------------------------------------
/** ค้นเว็บพร้อมรายงานรายละเอียด (ใช้ทั้งในแชทและปุ่มทดลองในหน้า Admin) */
async function searchWebDetailed(query, language, s, options = {}) {
    const terms = (0, exports.parseScopeTerms)(s.webScopeTerms);
    const matchedTerm = firstMatch(query, terms);
    const base = {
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
    if (options.useCache !== false && hit && Date.now() - hit.at < CACHE_TTL_MS)
        return hit.value;
    let raw;
    try {
        raw =
            s.webProvider === 'brave'
                ? await brave(query, language, s.webApiKey, s.webMaxResults)
                : s.webProvider === 'tavily'
                    ? await tavily(query, s.webApiKey, s.webMaxResults)
                    : await wikipedia(query, language, s.webMaxResults);
    }
    catch (err) {
        const e = err;
        const status = e.response?.status;
        return {
            ...base,
            message: status === 401 || status === 403 || status === 422
                ? 'API Key ของบริการค้นเว็บไม่ถูกต้องหรือไม่มีสิทธิ์'
                : status === 429
                    ? 'บริการค้นเว็บถูกจำกัดจำนวนครั้ง (429) — ลองใหม่ภายหลัง'
                    : `ค้นเว็บไม่สำเร็จ: ${String(e.message ?? '').slice(0, 120)}`,
        };
    }
    // ชั้นที่ 2: เก็บเฉพาะผลที่พูดถึงเรื่องในขอบเขตจริง ๆ และตัดรายการซ้ำ
    const seen = new Set();
    const topic = topicWords(query, terms);
    const kept = raw.filter((r) => {
        if (!r.url || !r.snippet || seen.has(r.url))
            return false;
        seen.add(r.url);
        const text = `${r.title}\n${r.snippet}`;
        if (!firstMatch(text, terms))
            return false;
        // ถ้าคำถามมีประเด็นเฉพาะมากพอ ผลต้องพูดถึงประเด็นนั้นด้วย (ไม่ใช่แค่ชื่อจังหวัด)
        // หน้าที่ชื่อเรื่องเป็นเรื่องเฉพาะในขอบเขตเอง (เช่น หน้า "สวนบ้านแก้ว") ถือว่าเกี่ยวข้อง
        const titleHit = firstMatch(r.title, terms.filter((t) => !GENERIC_TERMS.has(t)));
        return Boolean(titleHit) || topic.length < 3 || (0, knowledgeService_1.wordCoverage)(topic, text) >= MIN_TOPIC_COVERAGE;
    });
    const report = {
        ...base,
        results: kept.slice(0, s.webMaxResults),
        dropped: raw.length - kept.length,
        message: kept.length ? `พบ ${Math.min(kept.length, s.webMaxResults)} รายการที่เกี่ยวข้อง` : 'ค้นแล้วไม่พบข้อมูลที่เกี่ยวข้องกับขอบเขตของนิทรรศการ',
    };
    if (cache.size >= CACHE_MAX)
        cache.delete(cache.keys().next().value);
    cache.set(cacheKey, { at: Date.now(), value: report });
    return report;
}
/** สำหรับแชท: คืนเฉพาะผลที่ใช้ได้ — ถ้าผิดพลาดใด ๆ ถือว่าไม่พบ (ไม่ทำให้แชทล่ม) */
async function searchWeb(query, language, s) {
    try {
        const report = await searchWebDetailed(query, language, s);
        return report.results;
    }
    catch (err) {
        logger_1.logger.warn(`Web search failed: ${err.message.slice(0, 200)}`);
        return [];
    }
}
//# sourceMappingURL=webSearchService.js.map