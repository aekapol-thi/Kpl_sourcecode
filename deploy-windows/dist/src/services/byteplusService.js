"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.chatEndpoint = chatEndpoint;
exports.buildSystemPrompt = buildSystemPrompt;
exports.describeAiError = describeAiError;
exports.sendChatMessage = sendChatMessage;
exports.answerVisitorQuestion = answerVisitorQuestion;
exports.generateExhibitDescription = generateExhibitDescription;
exports.suggestedQuestions = suggestedQuestions;
exports.testAiConnection = testAiConnection;
exports.listAiModels = listAiModels;
const axios_1 = __importDefault(require("axios"));
const node_crypto_1 = require("node:crypto");
const logger_1 = require("../config/logger");
const redis_1 = require("../config/redis");
const settingsService_1 = require("./settingsService");
const LANG_NAME = {
    th: 'ภาษาไทย',
    en: 'English',
    zh: '简体中文',
};
// สร้าง client ใหม่เมื่อ URL/key/timeout ใน Admin Portal เปลี่ยน
let http = null;
/**
 * ที่อยู่เรียกแชท: ถ้า Admin กรอกมาแค่ฐาน เช่น https://ark.ap-southeast.bytepluses.com/api/v3
 * ระบบเติม /chat/completions ให้เอง (ถ้ากรอกครบแล้วไม่แตะ) — กรอกแบบไหนก็ใช้ได้
 */
function chatEndpoint(apiUrl) {
    const u = apiUrl.trim().replace(/\/+$/, '');
    return /\/chat\/completions$/i.test(u) ? u : `${u}/chat/completions`;
}
function client(s, timeoutMs = s.timeoutMs) {
    const sig = `${s.apiUrl}|${s.apiKey}|${timeoutMs}`;
    if (!http || http.sig !== sig) {
        http = {
            sig,
            instance: axios_1.default.create({
                baseURL: chatEndpoint(s.apiUrl),
                timeout: timeoutMs,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${s.apiKey}`,
                },
            }),
        };
    }
    return http.instance;
}
function buildSystemPrompt(language, ctx, grounding = [], extraInstructions = '') {
    const lines = [
        `You are a friendly museum guide for the virtual exhibitions of King Prajadhipok’s Institute (สถาบันพระปกเกล้า) and the King Prajadhipok Museum, honouring Queen Rambhai Barni, Queen Consort of King Rama VII, Thailand.`,
        `Answer ONLY in ${LANG_NAME[language]}. Keep answers under 120 words unless asked for detail.`,
        `Never invent facts, dates or names beyond what is given to you below.`,
    ];
    // คำสั่งเพิ่มเติมจาก Admin Portal (บุคลิก/น้ำเสียง/ข้อห้าม)
    if (extraInstructions.trim())
        lines.push(`Additional instructions from the museum: ${extraInstructions.trim()}`);
    if (ctx.exhibitionTitle)
        lines.push(`Current exhibition: ${ctx.exhibitionTitle}`);
    if (ctx.roomName)
        lines.push(`Visitor is in room: ${ctx.roomName}`);
    if (ctx.exhibitTitle)
        lines.push(`Visitor is looking at: ${ctx.exhibitTitle}`);
    if (ctx.exhibitDescription)
        lines.push(`Exhibit background: ${ctx.exhibitDescription}`);
    if (ctx.tourName)
        lines.push(`Visitor is on the guided tour: ${ctx.tourName}`);
    const hasWeb = grounding.some((g) => g.label.startsWith('Web:'));
    if (grounding.length > 0) {
        lines.push('', '--- REFERENCE MATERIAL (use ONLY this to answer; do not use outside knowledge) ---');
        for (const block of grounding) {
            lines.push(`[${block.label}]\n${block.content}`);
        }
        if (hasWeb) {
            lines.push('Items labelled "Web:" come from public web pages and are NOT verified by the museum. Use them ONLY if they are really about Queen Rambhai Barni, King Prajadhipok (Rama VII), King Prajadhipok\'s Institute, or the exhibition topics; ignore anything unrelated. ' +
                `When you use a Web item, say briefly in ${LANG_NAME[language]} that the information comes from the web and may not be fully verified. Translate or summarise web text into ${LANG_NAME[language]}. If none of the Web items answers the question, say you do not have that information.`);
        }
        lines.push('--- END REFERENCE MATERIAL ---', '', `If the visitor's question cannot be answered from the reference material or the current room/exhibit above, politely say in ${LANG_NAME[language]} that this is outside what you know about the exhibition, and suggest asking staff — do NOT guess or use outside knowledge.`);
    }
    return lines.join('\n');
}
const FALLBACKS = {
    th: 'ขออภัยค่ะ ระบบผู้ช่วยอัจฉริยะไม่พร้อมใช้งานชั่วคราว ลองดูข้อมูลจากป้ายนิทรรศการ แผนที่ หรือเริ่มทัวร์นำชมได้เลยค่ะ',
    en: 'Sorry — the AI guide is temporarily unavailable. You can still browse the exhibit panels, open the map, or start a guided tour.',
    zh: '抱歉，智能导览暂时不可用。您仍可浏览展品信息、打开地图或开始导览。',
};
const cacheKeyFor = (messages, language) => `ai:${language}:${(0, node_crypto_1.createHash)('sha256').update(JSON.stringify(messages)).digest('hex').slice(0, 32)}`;
/** แปลงข้อผิดพลาดจากการเรียก AI เป็นข้อความที่ Admin ดูแล้วรู้ว่าต้องแก้อะไร (ไม่มีข้อมูลลับ) */
function describeAiError(err, timeoutMs) {
    const e = err;
    const status = e.response?.status;
    const provider = String(e.response?.data?.error?.message ?? e.response?.data?.message ?? '').slice(0, 160);
    const hint = status === 401 || status === 403
        ? 'API Key ไม่ถูกต้อง/หมดอายุ หรือไม่มีสิทธิ์ใช้โมเดลนี้'
        : status === 404
            ? 'ไม่พบโมเดลหรือ API URL ไม่ถูกต้อง (ตรวจชื่อ Model/Endpoint ID และ URL)'
            : status === 400
                ? 'BytePlus ปฏิเสธคำขอ (ตรวจชื่อโมเดล/พารามิเตอร์)'
                : status === 429
                    ? 'เรียกถี่เกินโควตา ลองใหม่อีกครั้ง'
                    : status && status >= 500
                        ? 'ฝั่ง BytePlus ขัดข้องชั่วคราว'
                        : e.code === 'ECONNABORTED' || /timeout/i.test(e.message ?? '')
                            ? `หมดเวลารอ AI (${Math.round(timeoutMs / 1000)} วินาที) ลองลดจำนวนข้อความ หรือเพิ่ม "เวลารอสูงสุด" ในตั้งค่า`
                            : 'เชื่อมต่อ BytePlus ไม่ได้ (ตรวจอินเทอร์เน็ต/URL)';
    return `${hint}${status ? ` [HTTP ${status}]` : ''}${provider ? `: ${provider}` : ''}`;
}
async function callWithRetry(http, payload, attempts = 3) {
    let lastErr;
    for (let i = 0; i < attempts; i++) {
        try {
            const { data } = await http.post('', payload);
            return data;
        }
        catch (err) {
            lastErr = err;
            const status = err.response?.status;
            // 4xx (ยกเว้น 408/429) ไม่ต้อง retry — retry ไปก็ผิดเหมือนเดิม
            if (status && status < 500 && status !== 408 && status !== 429)
                break;
            const backoff = 400 * 2 ** i + Math.random() * 200;
            logger_1.logger.warn(`BytePlus call failed (attempt ${i + 1}/${attempts}) status=${status}`);
            await new Promise((r) => setTimeout(r, backoff));
        }
    }
    throw lastErr;
}
/** ส่งข้อความไปยัง BytePlus ModelArk (Doubao/Skylark) แบบ OpenAI-compatible chat completions */
async function sendChatMessage(messages, language, options = {}) {
    const settings = await (0, settingsService_1.getAiSettings)();
    const { useCache = true, maxTokens = settings.maxTokens, temperature = settings.temperature } = options;
    // ignoreEnabled: งานที่ไม่ใช่แชท (เช่น แปลภาษาใน Admin) ใช้ได้แม้ปิดสวิตช์แชท ขอแค่ข้อมูลเชื่อมต่อครบ
    if (!(options.ignoreEnabled ? (0, settingsService_1.aiCredentialsReady)(settings) : (0, settingsService_1.aiReady)(settings))) {
        logger_1.logger.warn('BytePlus API not configured — returning fallback reply');
        return { reply: FALLBACKS[language], source: 'fallback' };
    }
    const key = cacheKeyFor(messages, language);
    if (useCache) {
        const hit = await redis_1.cache.get(key);
        if (hit)
            return { reply: hit, source: 'cache' };
    }
    try {
        const data = await callWithRetry(client(settings, options.timeoutMs ?? settings.timeoutMs), {
            model: settings.model,
            messages,
            max_tokens: maxTokens,
            temperature,
            stream: false,
        }, options.attempts ?? 3);
        const reply = data?.choices?.[0]?.message?.content?.trim() ??
            data?.output?.text?.trim() ??
            '';
        if (!reply)
            throw new Error('Empty completion from BytePlus API');
        // cache คำตอบ 6 ชั่วโมง — คำถามยอดฮิตจะไม่เสียค่า API ซ้ำ
        if (useCache)
            await redis_1.cache.set(key, reply, 6 * 3600);
        return { reply, source: 'byteplus', usage: data?.usage };
    }
    catch (err) {
        const reason = describeAiError(err, options.timeoutMs ?? settings.timeoutMs);
        logger_1.logger.error(`BytePlus API error: ${err.message} → ${reason}`);
        return { reply: FALLBACKS[language], source: 'fallback', reason };
    }
}
async function answerVisitorQuestion(question, history, language, ctx, grounding = []) {
    const settings = await (0, settingsService_1.getAiSettings)();
    const messages = [
        { role: 'system', content: buildSystemPrompt(language, ctx, grounding, settings.extraInstructions) },
        ...history.slice(-8),
        { role: 'user', content: question },
    ];
    // มี grounding เฉพาะคำถามนี้ → cache แยกตามเนื้อหาอ้างอิงไปด้วยอัตโนมัติ (อยู่ใน messages แล้ว)
    return sendChatMessage(messages, language, { useCache: history.length === 0 });
}
async function generateExhibitDescription(exhibit, language) {
    const messages = [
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
function suggestedQuestions(language, ctx) {
    const has = Boolean(ctx.exhibitTitle);
    const table = {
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
async function testAiConnection(override = {}) {
    const s = { ...(await (0, settingsService_1.getAiSettings)()), ...Object.fromEntries(Object.entries(override).filter(([, v]) => v)) };
    if (!s.apiUrl || !s.apiKey || !s.model) {
        return { ok: false, message: 'ยังกรอก API URL / API Key / Model ไม่ครบ' };
    }
    const started = Date.now();
    try {
        const data = await callWithRetry(client(s), {
            model: s.model,
            messages: [{ role: 'user', content: 'ตอบสั้น ๆ คำเดียวว่า "พร้อม"' }],
            max_tokens: 16,
            temperature: 0,
            stream: false,
        }, 1);
        const reply = data?.choices?.[0]?.message?.content?.trim() ?? '';
        return { ok: true, message: 'เชื่อมต่อ AI สำเร็จ', reply, latencyMs: Date.now() - started };
    }
    catch (err) {
        const e = err;
        const status = e.response?.status;
        const detail = e.response?.data?.error?.message ?? e.message;
        const hint = status === 401 || status === 403
            ? 'API Key ไม่ถูกต้องหรือไม่มีสิทธิ์'
            : status === 404
                ? 'API URL หรือชื่อ Model ไม่ถูกต้อง'
                : e.code === 'ECONNABORTED'
                    ? 'หมดเวลารอ (timeout)'
                    : 'เชื่อมต่อไม่สำเร็จ';
        return { ok: false, message: `${hint}${status ? ` (HTTP ${status})` : ''}: ${String(detail).slice(0, 200)}` };
    }
}
/**
 * ดึงรายชื่อโมเดลจาก API (รูปแบบ OpenAI-compatible: GET {base}/models)
 * base มาจาก API URL โดยตัด /chat/completions ออก
 * เช่น https://ark.ap-southeast.bytepluses.com/api/v3/chat/completions → .../api/v3/models
 */
async function listAiModels(override = {}) {
    const s = { ...(await (0, settingsService_1.getAiSettings)()), ...Object.fromEntries(Object.entries(override).filter(([, v]) => v)) };
    if (!s.apiUrl || !s.apiKey) {
        return { ok: false, message: 'กรอก API URL และ API Key ก่อน จึงจะดึงรายชื่อโมเดลได้', models: [] };
    }
    const base = s.apiUrl.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '');
    try {
        const { data } = await axios_1.default.get(`${base}/models`, {
            timeout: Math.min(s.timeoutMs, 20_000),
            headers: { Authorization: `Bearer ${s.apiKey}` },
        });
        // รองรับหลายรูปแบบ: { data: [...] } (OpenAI) / { items: [...] } / [...] ตรง ๆ
        const raw = Array.isArray(data) ? data : (data?.data ?? data?.items ?? data?.Result?.Items ?? []);
        const models = raw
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
    }
    catch (err) {
        const e = err;
        const status = e.response?.status;
        const detail = e.response?.data?.error?.message ?? e.message;
        const hint = status === 401 || status === 403
            ? 'API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ดูรายชื่อโมเดล'
            : status === 404
                ? 'ผู้ให้บริการนี้ไม่มีบริการรายชื่อโมเดลผ่าน API — พิมพ์ชื่อโมเดล/Endpoint ID เองได้'
                : e.code === 'ECONNABORTED'
                    ? 'หมดเวลารอ (timeout)'
                    : 'ดึงรายชื่อโมเดลไม่สำเร็จ';
        return { ok: false, message: `${hint}${status ? ` (HTTP ${status})` : ''}: ${String(detail).slice(0, 200)}`, models: [] };
    }
}
//# sourceMappingURL=byteplusService.js.map