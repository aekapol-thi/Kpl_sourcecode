"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.aiMissing = exports.aiReady = exports.aiCredentialsReady = exports.DEFAULT_SCOPE_TERMS = void 0;
exports.getAiSettings = getAiSettings;
exports.toPublic = toPublic;
exports.updateAiSettings = updateAiSettings;
const db_1 = require("../config/db");
const config_1 = require("../config");
const logger_1 = require("../config/logger");
// คำบอกขอบเขต: คำถามต้องมีคำใดคำหนึ่งนี้ ผู้ช่วย AI จึงค้นเว็บเพิ่ม (แก้ได้ที่ Admin > ตั้งค่าผู้ช่วย AI)
exports.DEFAULT_SCOPE_TERMS = 'รำไพพรรณี\nrambhai\nrambai\n兰芭\n兰帕\nพระบรมราชินี\nพระนางเจ้า\nqueen\n王后\nพระปกเกล้า\nประชาธิปก\nprajadhipok\nrama vii\nรัชกาลที่ 7\nรัชกาลที่ ๗\n拉玛七世\n巴差提勃\nสถาบันพระปกเกล้า\nking prajadhipok\nkpi\nสวัสดิวัตน์\nsvastivatana\nสวนบ้านแก้ว\nban kaeo\nจันทบุรี\nchanthaburi\n尖竹汶\nวังศุโขทัย\nsukhothai palace\nสละราชสมบัติ\nabdication';
const DEFAULT_REFUSAL = {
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
};
const CACHE_MS = 15_000;
let cached = null;
const num = (v, fallback) => {
    const n = Number(v);
    return v !== undefined && v !== '' && Number.isFinite(n) ? n : fallback;
};
const bool = (v, fallback) => (v === undefined ? fallback : v === 'true');
const text = (v, fallback) => (v === undefined || v === '' ? fallback : v);
async function readRows() {
    try {
        const rows = await (0, db_1.db)('app_settings').where('key', 'like', 'ai.%');
        return Object.fromEntries(rows.map((r) => [r.key, r.value ?? '']));
    }
    catch {
        // ตารางยังไม่ถูกสร้าง (ยังไม่ได้ Restart หลังอัปเดต) → ใช้ค่าจาก .env ไปก่อน
        return {};
    }
}
async function getAiSettings() {
    if (cached && Date.now() - cached.at < CACHE_MS)
        return cached.value;
    const r = await readRows();
    const value = {
        enabled: bool(r[KEYS.enabled], true),
        apiUrl: text(r[KEYS.apiUrl], config_1.config.byteplus.apiUrl),
        apiKey: text(r[KEYS.apiKey], config_1.config.byteplus.apiKey),
        model: text(r[KEYS.model], config_1.config.byteplus.model),
        timeoutMs: num(r[KEYS.timeoutMs], config_1.config.byteplus.timeoutMs),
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
        webProvider: (['wikipedia', 'brave', 'tavily'].includes(r[KEYS.webProvider]) ? r[KEYS.webProvider] : 'wikipedia'),
        webApiKey: text(r[KEYS.webApiKey], ''),
        webScopeTerms: text(r[KEYS.webScopeTerms], exports.DEFAULT_SCOPE_TERMS),
        webMaxResults: Math.min(5, Math.max(1, num(r[KEYS.webMaxResults], 3))),
    };
    cached = { at: Date.now(), value };
    return value;
}
/** ข้อมูลเชื่อมต่อ AI ครบหรือไม่ (มี URL + key + model) — ไม่ดูสวิตช์เปิดแชท */
const aiCredentialsReady = (s) => Boolean(s.apiUrl && s.apiKey && s.model);
exports.aiCredentialsReady = aiCredentialsReady;
/** แชทผู้ช่วย AI พร้อมใช้หรือไม่ (เปิดสวิตช์ + ข้อมูลเชื่อมต่อครบ) — การแปลภาษาใน Admin ใช้ aiCredentialsReady แทน */
const aiReady = (s) => s.enabled && (0, exports.aiCredentialsReady)(s);
exports.aiReady = aiReady;
/** ชื่อสิ่งที่ยังขาด (ไม่เปิดเผยค่า) ใช้แจ้ง Admin ให้ตรงจุด */
const aiMissing = (s) => [
    ...(s.apiUrl ? [] : ['API URL']),
    ...(s.apiKey ? [] : ['API Key']),
    ...(s.model ? [] : ['โมเดล (Model/Endpoint ID)']),
];
exports.aiMissing = aiMissing;
function toPublic(s) {
    const { apiKey, webApiKey, ...rest } = s;
    return {
        ...rest,
        webApiKeySet: Boolean(webApiKey),
        webApiKeyHint: webApiKey ? `••••${webApiKey.slice(-4)}` : '',
        apiKeySet: Boolean(apiKey),
        // แสดงแค่ 4 ตัวท้าย ให้แอดมินรู้ว่าใช้ key ไหนอยู่ โดยไม่เปิดเผย key จริง
        apiKeyHint: apiKey ? `••••${apiKey.slice(-4)}` : '',
        ready: (0, exports.aiReady)(s),
        credentialsReady: (0, exports.aiCredentialsReady)(s),
    };
}
async function updateAiSettings(input) {
    const entries = [];
    const put = (key, v) => {
        if (v !== undefined)
            entries.push([key, String(v)]);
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
    await db_1.db.transaction(async (trx) => {
        for (const [key, value] of entries) {
            await trx('app_settings').where({ key }).del();
            await trx('app_settings').insert({ key, value, updated_at: new Date() });
        }
    });
    cached = null;
    logger_1.logger.info(`Admin updated AI settings: ${entries.map(([k]) => k).join(', ')}`);
    return getAiSettings();
}
//# sourceMappingURL=settingsService.js.map