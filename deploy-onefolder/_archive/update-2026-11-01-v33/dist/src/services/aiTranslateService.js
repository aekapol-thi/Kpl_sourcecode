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
    'You are a professional translator for a virtual museum exhibition about the history of Chiang Rai, Thailand (the Old Chiang Rai City Hall).',
    'Translate the Thai source texts faithfully into the requested target languages: "en" = natural English, "zh" = Simplified Chinese.',
    'Rules:',
    '- Do not add, remove or invent facts. Keep numbers, dates and names exactly as in the source.',
    '- Use conventional spellings for Thai proper nouns (e.g., King Mengrai, Wat Phra Kaew, Chiang Rai). Keep Buddhist Era years as given (e.g., "B.E. 1805").',
    '- Preserve paragraph breaks (newlines) and any bullet characters.',
    '- If a source text is empty, return an empty string for it.',
    'Output ONLY a valid JSON object, no markdown, no commentary, in this exact shape:',
    '{"<key>": {"en": "...", "zh": "..."}, ...}  (include only the requested target languages for every key).',
].join('\n');
/** ดึง JSON ออกจากคำตอบของโมเดล (เผื่อมี ```json ครอบ หรือข้อความนำหน้า) */
function extractJson(text) {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const body = (fenced ? fenced[1] : text).trim();
    const start = body.indexOf('{');
    const end = body.lastIndexOf('}');
    if (start < 0 || end <= start)
        throw new Error('no json');
    return JSON.parse(body.slice(start, end + 1));
}
async function translateTexts(input) {
    const settings = await (0, settingsService_1.getAiSettings)();
    if (!settings.enabled || !(0, settingsService_1.aiReady)(settings)) {
        throw (0, response_1.BadRequest)('ยังไม่ได้ตั้งค่า BytePlus API — ไปที่แท็บ “ตั้งค่าผู้ช่วย AI” เพื่อใส่ API Key และเลือกโมเดลก่อน');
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
    { useCache: false, temperature: 0.2, maxTokens: 4000 });
    if (reply.source !== 'byteplus') {
        throw new response_1.AppError(502, 'AI_UNAVAILABLE', 'เชื่อมต่อ BytePlus ไม่สำเร็จ — ตรวจสอบ API Key/โมเดลในแท็บ “ตั้งค่าผู้ช่วย AI”');
    }
    let parsed;
    try {
        parsed = extractJson(reply.reply);
    }
    catch {
        throw new response_1.AppError(502, 'AI_BAD_OUTPUT', 'AI ตอบกลับในรูปแบบที่อ่านไม่ได้ ลองกดแปลอีกครั้ง');
    }
    const out = {};
    for (const [key] of entries) {
        const item = parsed[key];
        if (!item || typeof item !== 'object')
            continue;
        out[key] = {};
        for (const lang of input.targets) {
            const v = item[lang];
            if (typeof v === 'string' && v.trim())
                out[key][lang] = v.trim();
        }
    }
    if (!Object.keys(out).length)
        throw new response_1.AppError(502, 'AI_BAD_OUTPUT', 'AI ไม่ได้ส่งคำแปลกลับมา ลองกดแปลอีกครั้ง');
    return out;
}
//# sourceMappingURL=aiTranslateService.js.map