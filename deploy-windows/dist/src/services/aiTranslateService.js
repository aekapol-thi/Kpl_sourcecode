"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.translateSchema = void 0;
exports.translateTexts = translateTexts;
const zod_1 = require("zod");
const response_1 = require("../utils/response");
const settingsService_1 = require("./settingsService");
const byteplusService_1 = require("./byteplusService");
/**
 * แปลข้อความภาษาไทย → อังกฤษ / จีน ด้วย BytePlus ModelArk ที่ตั้งค่าไว้ในแท็บ "ตั้งค่าผู้ช่วย AI"
 * ใช้ช่วย Admin กรอกชื่อ/เนื้อหาหลายภาษา (Admin ตรวจและแก้ไขก่อนบันทึกได้เสมอ)
 */
exports.translateSchema = zod_1.z.object({
    texts: zod_1.z
        .record(zod_1.z.string().min(1).max(40), zod_1.z.string().max(6000))
        .refine((o) => Object.keys(o).length >= 1 && Object.keys(o).length <= 12, 'จำนวนข้อความไม่ถูกต้อง'),
    targets: zod_1.z.array(zod_1.z.enum(['en', 'zh'])).min(1).max(2).default(['en', 'zh']),
});
const SYSTEM = [
    'You are a professional translator for a virtual museum exhibition honouring Her Majesty Queen Rambhai Barni, consort of King Prajadhipok (King Rama VII) of Thailand.',
    'Translate the Thai source texts faithfully into the requested target languages: "en" = natural English, "zh" = Simplified Chinese.',
    'Rules:',
    '- Do not add, remove or invent facts. Keep numbers, dates and names exactly as in the source.',
    '- Use conventional spellings for Thai proper nouns (e.g., Queen Rambhai Barni, King Prajadhipok). Keep Buddhist Era years as given (e.g., "B.E. 2468").',
    '- Preserve paragraph breaks (newlines) and any bullet characters.',
    '- If a source text is empty, return an empty string for it.',
    'Output ONLY a valid JSON object, no markdown, no commentary, in this exact shape:',
    '{"<key>": {"en": "...", "zh": "..."}, ...}  (include only the requested target languages for every key).',
].join('\n');
/** ดึง JSON ออกจากคำตอบของโมเดล (เผื่อมี ```json ครอบ หรือข้อความนำหน้า) */
function extractJson(text) {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const body = (fenced ? fenced[1] : text).trim();
    // อ็อบเจ็กต์ {…} หรืออาร์เรย์ […] — เอาแบบที่เริ่มก่อน (โมเดลบางตัวตอบเป็นอาร์เรย์พร้อมข้อความนำหน้า)
    const o = body.indexOf('{');
    const a = body.indexOf('[');
    const useArray = a >= 0 && (o < 0 || a < o);
    const start = useArray ? a : o;
    const end = body.lastIndexOf(useArray ? ']' : '}');
    if (start < 0 || end <= start)
        throw new Error('no json');
    return JSON.parse(body.slice(start, end + 1));
}
/** ชื่อภาษาที่โมเดลมักใช้แทน en / zh */
const LANG_ALIASES = {
    en: ['en', 'EN', 'English', 'english', 'en-US', 'en_US'],
    zh: ['zh', 'ZH', 'zh-CN', 'zh_CN', 'zh-Hans', 'zh_Hans', 'Chinese', 'chinese', 'cn', 'CN', '中文'],
};
/** โมเดลบางตัวห่อผลไว้ใน {"translations": {...}} หรือส่งเป็นอาร์เรย์ — แกะให้เป็น { key: { en, zh } } */
function normalizeOutput(parsed, keys) {
    let obj = parsed;
    if (Array.isArray(obj)) {
        const m = {};
        obj.forEach((it, i) => {
            if (it && typeof it === 'object') {
                const rec = it;
                const k = typeof rec.key === 'string' ? rec.key : keys[i];
                if (k)
                    m[k] = rec;
            }
        });
        return m;
    }
    if (obj && typeof obj === 'object') {
        const rec = obj;
        const own = Object.keys(rec);
        // มีคีย์เดียวที่ไม่ใช่คีย์ที่เราส่งไป และค่าเป็นอ็อบเจ็กต์ → ถือเป็นตัวห่อ
        if (own.length === 1 && !keys.includes(own[0]) && rec[own[0]] && typeof rec[own[0]] === 'object') {
            return normalizeOutput(rec[own[0]], keys);
        }
        // จับคู่คีย์แบบไม่สนตัวพิมพ์ใหญ่/เล็ก
        const lower = new Map(own.map((k) => [k.toLowerCase(), k]));
        const m = {};
        for (const k of keys) {
            const hit = rec[k] ?? rec[lower.get(k.toLowerCase()) ?? ''];
            if (hit && typeof hit === 'object')
                m[k] = hit;
        }
        return m;
    }
    return {};
}
async function translateTexts(input) {
    const settings = await (0, settingsService_1.getAiSettings)();
    // แปลภาษาไม่ต้องเปิดแชทผู้ช่วย AI — ขอแค่ข้อมูลเชื่อมต่อ BytePlus ครบ
    if (!(0, settingsService_1.aiCredentialsReady)(settings)) {
        throw (0, response_1.BadRequest)(`ยังตั้งค่า BytePlus ไม่ครบ: ขาด ${(0, settingsService_1.aiMissing)(settings).join(', ')} — ไปที่แท็บ “ตั้งค่าผู้ช่วย AI” แล้วกดบันทึก`);
    }
    const entries = Object.entries(input.texts).filter(([, v]) => v.trim());
    if (!entries.length)
        throw (0, response_1.BadRequest)('ไม่มีข้อความภาษาไทยให้แปล');
    const payload = JSON.stringify({ targets: input.targets, texts: Object.fromEntries(entries) });
    const reply = await (0, byteplusService_1.sendChatMessage)([
        { role: 'system', content: SYSTEM },
        { role: 'user', content: payload },
    ], 'en', 
    // เนื้อหายาวต้องการโทเค็นมากกว่าแชททั่วไป และไม่ใช้ cache (ผลแปลเปลี่ยนตามข้อความ)
    // แปลหลายข้อความใช้เวลานานกว่าแชท → รอได้นานขึ้น (อย่างน้อย 25 วินาที) แต่ลองไม่เกิน 2 รอบ
    // รวมแล้วไม่เกินเวลาที่เว็บเซิร์ฟเวอร์ (Plesk/nginx ~60 วินาที) จะตัดการเชื่อมต่อ
    { useCache: false, temperature: 0.2, maxTokens: 4000, ignoreEnabled: true, timeoutMs: Math.max(settings.timeoutMs, 25_000), attempts: 2 });
    if (reply.source !== 'byteplus') {
        // 502 ที่มีสาเหตุจริงต่อท้าย (หมดเวลา / คีย์ผิด / ไม่พบโมเดล ฯลฯ) — Admin จะได้รู้ว่าต้องแก้อะไร
        throw new response_1.AppError(502, 'AI_UNAVAILABLE', `เชื่อมต่อ BytePlus ไม่สำเร็จ — ${reply.reason ?? 'ไม่ทราบสาเหตุ'}`);
    }
    let parsed;
    try {
        parsed = extractJson(reply.reply);
    }
    catch {
        throw new response_1.AppError(502, 'AI_BAD_OUTPUT', 'AI ตอบกลับในรูปแบบที่อ่านไม่ได้ ลองกดแปลอีกครั้ง');
    }
    const out = {};
    const normalized = normalizeOutput(parsed, entries.map(([k]) => k));
    for (const [key] of entries) {
        const item = normalized[key];
        if (!item || typeof item !== 'object')
            continue;
        out[key] = {};
        for (const lang of input.targets) {
            const alias = LANG_ALIASES[lang].find((a) => typeof item[a] === 'string' && item[a].trim());
            if (alias)
                out[key][lang] = item[alias].trim();
        }
    }
    if (!Object.keys(out).length)
        throw new response_1.AppError(502, 'AI_BAD_OUTPUT', 'AI ไม่ได้ส่งคำแปลกลับมา ลองกดแปลอีกครั้ง');
    return out;
}
//# sourceMappingURL=aiTranslateService.js.map