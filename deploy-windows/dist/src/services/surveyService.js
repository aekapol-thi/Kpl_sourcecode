"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SurveyError = exports.DEFAULT_SURVEY = exports.surveySchema = exports.QUESTION_TYPES = void 0;
exports.getSurvey = getSurvey;
exports.saveSurvey = saveSurvey;
exports.validateAnswers = validateAnswers;
exports.submitResponse = submitResponse;
exports.parseRange = parseRange;
exports.summarize = summarize;
exports.clearResponses = clearResponses;
const zod_1 = require("zod");
const uuid_1 = require("uuid");
const db_1 = require("../config/db");
const logger_1 = require("../config/logger");
/**
 * แบบสอบถาม: Admin สร้าง/แก้คำถามเอง (3 ภาษา) · ผู้ชมตอบแบบไม่ระบุตัวตน · สรุปผลและส่งออกรายงาน PDF
 * นิยามเก็บใน app_settings (คีย์ survey.form) — ถ้ายังไม่เคยบันทึก ใช้ชุดคำถามความพึงพอใจเริ่มต้นด้านล่าง
 */
const KEY = 'survey.form';
const text = (max) => zod_1.z.object({ th: zod_1.z.string().max(max), en: zod_1.z.string().max(max).default(''), zh: zod_1.z.string().max(max).default('') });
const label = text(300).refine((v) => v.th.trim().length > 0, 'ต้องมีข้อความภาษาไทย');
const longText = text(1500);
const id = zod_1.z.string().regex(/^[a-z0-9_-]{1,24}$/, 'รหัสต้องเป็น a-z 0-9 _ - ไม่เกิน 24 ตัว');
exports.QUESTION_TYPES = ['rating', 'single', 'multi', 'yesno', 'text'];
const questionSchema = zod_1.z
    .object({
    id,
    type: zod_1.z.enum(exports.QUESTION_TYPES),
    text: label,
    required: zod_1.z.boolean().default(false),
    options: zod_1.z.array(zod_1.z.object({ id, text: label })).max(12).default([]),
})
    .superRefine((q, ctx) => {
    if ((q.type === 'single' || q.type === 'multi') && q.options.length < 2) {
        ctx.addIssue({ code: 'custom', message: 'คำถามแบบเลือกตอบต้องมีอย่างน้อย 2 ตัวเลือก', path: ['options'] });
    }
    const ids = new Set(q.options.map((o) => o.id));
    if (ids.size !== q.options.length)
        ctx.addIssue({ code: 'custom', message: 'รหัสตัวเลือกซ้ำกัน', path: ['options'] });
});
exports.surveySchema = zod_1.z
    .object({
    enabled: zod_1.z.boolean(),
    title: label,
    intro: longText,
    thanks: longText,
    questions: zod_1.z.array(questionSchema).min(1, 'ต้องมีอย่างน้อย 1 คำถาม').max(30),
})
    .refine((s) => new Set(s.questions.map((q) => q.id)).size === s.questions.length, {
    message: 'รหัสคำถามซ้ำกัน',
    path: ['questions'],
});
const t = (th, en, zh) => ({ th, en, zh });
const opt = (oid, th, en, zh) => ({ id: oid, text: t(th, en, zh) });
// ชุดคำถามตามแบบสอบถามของ triunity.thcodecraft.com/survey (คัดลอกตรงตามต้นฉบับ ไม่แก้ถ้อยคำ)
exports.DEFAULT_SURVEY = {
    "enabled": true,
    "title": {
        "th": "แบบสอบถามความพึงพอใจ",
        "en": "Visitor Satisfaction Survey",
        "zh": "访客满意度调查"
    },
    "intro": {
        "th": "ขอเชิญตอบแบบสอบถามสั้น ๆ เพื่อนำความคิดเห็นไปปรับปรุงนิทรรศการเสมือนจริงให้ดียิ่งขึ้น ไม่มีการเก็บชื่อ อีเมล หรือข้อมูลที่ระบุตัวตน",
        "en": "Please take a short survey to help us improve the virtual exhibition. We do not collect your name, e-mail or any identifying information.",
        "zh": "诚邀您填写简短问卷，帮助我们改进虚拟展览。我们不会收集您的姓名、电子邮箱或任何可识别身份的信息。"
    },
    "thanks": {
        "th": "ขอบคุณที่สละเวลาตอบแบบสอบถาม ความคิดเห็นของท่านเป็นประโยชน์ต่อการพัฒนานิทรรศการ",
        "en": "Thank you for your time. Your feedback helps us improve the exhibition.",
        "zh": "感谢您抽出时间填写问卷，您的意见将有助于我们改进展览。"
    },
    "questions": [
        {
            "id": "qw8em",
            "type": "single",
            "text": {
                "th": "ช่วงอายุของผู้ตอบแบบบสอบถาม",
                "en": "Age range of survey respondents",
                "zh": "受访者年龄区间"
            },
            "required": true,
            "options": [
                {
                    "id": "orbg0",
                    "text": {
                        "th": "10 ปี - 20 ปี  ",
                        "en": "10 years - 20 years",
                        "zh": "10岁 - 20岁"
                    }
                },
                {
                    "id": "ooqc0",
                    "text": {
                        "th": "21 ปี - 30 ปี",
                        "en": "21 years - 30 years",
                        "zh": "21岁 - 30岁"
                    }
                },
                {
                    "id": "o87aj",
                    "text": {
                        "th": "31 ปี - 40 ปี",
                        "en": "31 years - 40 years",
                        "zh": "31岁 - 40岁"
                    }
                },
                {
                    "id": "oledb",
                    "text": {
                        "th": "41 ปี - 50 ปี",
                        "en": "41 years - 50 years",
                        "zh": "41岁 - 50岁"
                    }
                },
                {
                    "id": "ow18n",
                    "text": {
                        "th": "50 ปี ขึ้นไป",
                        "en": "50 years and above",
                        "zh": "50岁及以上"
                    }
                }
            ]
        },
        {
            "id": "qyf68",
            "type": "single",
            "text": {
                "th": "เพศของผู้ตอบแบบสอบถาม",
                "en": "Gender of survey respondents",
                "zh": "受访者的性别"
            },
            "required": true,
            "options": [
                {
                    "id": "o63o7",
                    "text": {
                        "th": "ชาย",
                        "en": "Man",
                        "zh": "男子"
                    }
                },
                {
                    "id": "oeapj",
                    "text": {
                        "th": "หญิง",
                        "en": "Woman",
                        "zh": "女性"
                    }
                }
            ]
        },
        {
            "id": "qov0m",
            "type": "single",
            "text": {
                "th": "กลุ่มของผู้ตอบแบบสอบถาม",
                "en": "Group of survey respondents",
                "zh": "问卷调查受访者群体"
            },
            "required": true,
            "options": [
                {
                    "id": "otsrj",
                    "text": {
                        "th": "นักเรียน/นักศึกษา",
                        "en": "School students / University students",
                        "zh": "中小学生/高校学生"
                    }
                },
                {
                    "id": "out2a",
                    "text": {
                        "th": "ครู/อาจารย์",
                        "en": "Teachers / Lecturers",
                        "zh": "教师/讲师"
                    }
                },
                {
                    "id": "o4svv",
                    "text": {
                        "th": "ข้าราชการ/พนักงาน",
                        "en": "Civil servants / Employees",
                        "zh": "公务员/职员"
                    }
                },
                {
                    "id": "o66n2",
                    "text": {
                        "th": "นักท่องเที่ยว",
                        "en": "Tourists",
                        "zh": "游客"
                    }
                },
                {
                    "id": "ocuii",
                    "text": {
                        "th": "ประชาชนทั่วไป",
                        "en": "General public",
                        "zh": "普通民众"
                    }
                }
            ]
        },
        {
            "id": "qms8w",
            "type": "rating",
            "text": {
                "th": "เนื้อหาของนิทรรศการมีความถูกต้องและน่าเชื่อถือ",
                "en": "The exhibition content is accurate and reliable.",
                "zh": "本次展览的内容准确可信。"
            },
            "required": true,
            "options": []
        },
        {
            "id": "q4ke1",
            "type": "rating",
            "text": {
                "th": "เนื้อหาของนิทรรศการมีความน่าสนใจและครบถ้วน",
                "en": "The exhibition content is interesting and comprehensive.",
                "zh": "本次展览的内容丰富有趣、完整全面。"
            },
            "required": true,
            "options": []
        },
        {
            "id": "qjf6u",
            "type": "rating",
            "text": {
                "th": "นิทรรศการช่วยให้ท่านมีความรู้ความเข้าใจเกี่ยวกับพระราชประวัติและพระราชกรณียกิจของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 เพิ่มมากขึ้น",
                "en": "This exhibition helps you gain greater knowledge and understanding of the life and royal works of Her Majesty Queen Rambhai Barni, Queen of King Rama VII.",
                "zh": "本次展览帮助您进一步了解拉玛七世王后兰拜·巴妮王后陛下的生平与王室功绩、增长相关知识。"
            },
            "required": true,
            "options": []
        },
        {
            "id": "qj08f",
            "type": "rating",
            "text": {
                "th": "นิทรรศการทั้งนี้มีสิ่งอำนวยความสะดวก (ที่จอดรถ ห้องน้ำ) เพียงพอหรือไม่",
                "en": "Does this exhibition have sufficient facilities (parking, restrooms)?",
                "zh": "本次展览的配套设施（停车场、卫生间）是否充足？"
            },
            "required": true,
            "options": []
        },
        {
            "id": "q63jd",
            "type": "rating",
            "text": {
                "th": "การจัดกิจกรรมครั้งนี้มีความชัดเจนของป้ายบอร์ดและแสงสว่างเพียงพอหรือไม่",
                "en": "Are the event's signage clear and is the lighting sufficient for this exhibition?",
                "zh": "本次展览的标识标牌是否清晰、照明是否充足？"
            },
            "required": true,
            "options": []
        },
        {
            "id": "qijd6",
            "type": "rating",
            "text": {
                "th": "ท่านมีความพึงพอใจต่อการจัดนิทรรศการโดยภาพรวมในระดับใด",
                "en": "What is your overall level of satisfaction with the exhibition arrangement?",
                "zh": "您对本次展览的整体布置满意度处于什么水平？"
            },
            "required": true,
            "options": []
        },
        {
            "id": "qw6na",
            "type": "text",
            "text": {
                "th": "สิ่งที่ท่านประทับใจมากที่สุด และข้อเสนอแนะเพิ่มเติมเพื่อการปรับปรุงนิทรรศการ",
                "en": "What impressed you the most, and any additional suggestions for improving the exhibition.",
                "zh": "您印象最深刻的部分，以及您对改进本次展览的其他建议。"
            },
            "required": false,
            "options": []
        }
    ]
};
function parseSaved(raw) {
    if (raw == null)
        return null;
    try {
        const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
        const r = exports.surveySchema.safeParse(value);
        return r.success ? r.data : null;
    }
    catch {
        return null;
    }
}
async function getSurvey() {
    try {
        const row = await (0, db_1.db)('app_settings').where({ key: KEY }).first('value');
        const saved = parseSaved(row?.value);
        if (saved)
            return { survey: saved, custom: true };
    }
    catch (err) {
        logger_1.logger.warn(`survey read failed: ${err.message}`);
    }
    return { survey: exports.DEFAULT_SURVEY, custom: false };
}
/** null = กลับไปใช้ชุดคำถามเริ่มต้น */
async function saveSurvey(survey) {
    await db_1.db.transaction(async (trx) => {
        await trx('app_settings').where({ key: KEY }).del();
        if (survey)
            await trx('app_settings').insert({ key: KEY, value: JSON.stringify(survey), updated_at: new Date() });
    });
}
// ---------------------------------------------------------------------------
// ส่งคำตอบ
class SurveyError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
exports.SurveyError = SurveyError;
/** ตรวจคำตอบตามนิยามปัจจุบัน — เก็บเฉพาะคำถามที่มีอยู่จริง ค่าไม่ถูกต้อง/ข้อบังคับที่ไม่ตอบ = ปฏิเสธ */
function validateAnswers(survey, input) {
    if (!input || typeof input !== 'object' || Array.isArray(input))
        throw new SurveyError('INVALID', 'รูปแบบคำตอบไม่ถูกต้อง');
    const raw = input;
    const out = {};
    for (const q of survey.questions) {
        const v = raw[q.id];
        const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
        if (empty) {
            if (q.required)
                throw new SurveyError('REQUIRED', `กรุณาตอบคำถามข้อบังคับ: ${q.text.th}`);
            continue;
        }
        switch (q.type) {
            case 'rating':
                if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 5)
                    throw new SurveyError('INVALID', 'คะแนนต้องเป็น 1–5');
                out[q.id] = v;
                break;
            case 'yesno':
                if (typeof v !== 'boolean')
                    throw new SurveyError('INVALID', 'คำตอบ ใช่/ไม่ใช่ ไม่ถูกต้อง');
                out[q.id] = v;
                break;
            case 'single':
                if (typeof v !== 'string' || !q.options.some((o) => o.id === v))
                    throw new SurveyError('INVALID', 'ตัวเลือกไม่ถูกต้อง');
                out[q.id] = v;
                break;
            case 'multi': {
                if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || !q.options.some((o) => o.id === x))) {
                    throw new SurveyError('INVALID', 'ตัวเลือกไม่ถูกต้อง');
                }
                out[q.id] = Array.from(new Set(v));
                break;
            }
            case 'text': {
                if (typeof v !== 'string')
                    throw new SurveyError('INVALID', 'ข้อความไม่ถูกต้อง');
                const s = v.trim().slice(0, 1000);
                if (s)
                    out[q.id] = s;
                else if (q.required)
                    throw new SurveyError('REQUIRED', `กรุณาตอบคำถามข้อบังคับ: ${q.text.th}`);
                break;
            }
        }
    }
    if (Object.keys(out).length === 0)
        throw new SurveyError('EMPTY', 'ยังไม่ได้ตอบคำถามใด');
    return out;
}
async function submitResponse(answers, lang) {
    const { survey } = await getSurvey();
    if (!survey.enabled)
        throw new SurveyError('CLOSED', 'แบบสอบถามปิดรับคำตอบแล้ว');
    const clean = validateAnswers(survey, answers);
    await (0, db_1.db)('survey_responses').insert({
        id: (0, uuid_1.v4)(),
        answers: JSON.stringify(clean),
        lang: ['th', 'en', 'zh'].includes(lang ?? '') ? lang : null,
        created_at: new Date(),
    });
}
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
function parseRange(q) {
    const r = {};
    if (typeof q.from === 'string' && DAY.test(q.from))
        r.from = q.from;
    if (typeof q.to === 'string' && DAY.test(q.to))
        r.to = q.to;
    return r;
}
async function summarize(range = {}, commentLimit = 100) {
    const { survey } = await getSurvey();
    const q = (0, db_1.db)('survey_responses').select('answers', 'created_at').orderBy('created_at', 'desc').limit(50000);
    if (range.from)
        q.where('created_at', '>=', new Date(`${range.from}T00:00:00`));
    if (range.to)
        q.where('created_at', '<=', new Date(`${range.to}T23:59:59.999`));
    const rows = (await q);
    const parsed = rows.map((r) => {
        let a = {};
        try {
            a = (typeof r.answers === 'string' ? JSON.parse(r.answers) : r.answers);
        }
        catch {
            /* ข้ามแถวที่เสีย */
        }
        return { at: new Date(r.created_at), a: a ?? {} };
    });
    const daily = new Map();
    for (const p of parsed)
        daily.set(dayKey(p.at), (daily.get(dayKey(p.at)) ?? 0) + 1);
    const questions = survey.questions.map((question) => {
        const base = { id: question.id, type: question.type, text: question.text, required: question.required, answered: 0 };
        const values = parsed.map((p) => ({ at: p.at, v: p.a[question.id] })).filter((x) => x.v !== undefined && x.v !== null);
        if (question.type === 'rating') {
            const dist = [0, 0, 0, 0, 0];
            let sum = 0;
            let n = 0;
            for (const { v } of values) {
                if (typeof v === 'number' && v >= 1 && v <= 5) {
                    dist[v - 1] += 1;
                    sum += v;
                    n += 1;
                }
            }
            return { ...base, answered: n, average: n ? Math.round((sum / n) * 100) / 100 : 0, distribution: dist };
        }
        if (question.type === 'single' || question.type === 'multi') {
            const counts = new Map(question.options.map((o) => [o.id, 0]));
            let n = 0;
            for (const { v } of values) {
                const list = Array.isArray(v) ? v : [v];
                let used = false;
                for (const x of list) {
                    if (typeof x === 'string' && counts.has(x)) {
                        counts.set(x, (counts.get(x) ?? 0) + 1);
                        used = true;
                    }
                }
                if (used)
                    n += 1;
            }
            return { ...base, answered: n, options: question.options.map((o) => ({ id: o.id, text: o.text, count: counts.get(o.id) ?? 0 })) };
        }
        if (question.type === 'yesno') {
            let yes = 0;
            let no = 0;
            for (const { v } of values) {
                if (v === true)
                    yes += 1;
                else if (v === false)
                    no += 1;
            }
            return {
                ...base,
                answered: yes + no,
                options: [
                    { id: 'yes', text: t('ใช่', 'Yes', '是'), count: yes },
                    { id: 'no', text: t('ไม่ใช่', 'No', '否'), count: no },
                ],
            };
        }
        // text
        const comments = values
            .filter((x) => typeof x.v === 'string' && x.v.trim())
            .map((x) => ({ at: x.at.toISOString(), text: String(x.v) }));
        return { ...base, answered: comments.length, comments: comments.slice(0, commentLimit), commentTotal: comments.length };
    });
    return {
        survey,
        summary: {
            total: parsed.length,
            firstAt: parsed.length ? parsed[parsed.length - 1].at.toISOString() : null,
            lastAt: parsed.length ? parsed[0].at.toISOString() : null,
            daily: Array.from(daily.entries())
                .map(([day, count]) => ({ day, count }))
                .sort((a, b) => a.day.localeCompare(b.day)),
            questions,
        },
    };
}
/** ลบคำตอบทั้งหมด (ใช้ล้างข้อมูลทดสอบ) — คืนจำนวนที่ลบ */
async function clearResponses() {
    return (0, db_1.db)('survey_responses').del();
}
//# sourceMappingURL=surveyService.js.map