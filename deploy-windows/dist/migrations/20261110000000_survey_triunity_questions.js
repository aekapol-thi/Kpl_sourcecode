"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * เปลี่ยนชุดคำถามแบบสอบถามที่ Admin เปิดใช้อยู่ ให้เป็นชุดตามแบบสอบถามของ triunity.thcodecraft.com/survey (คัดลอกตรงต้นฉบับ)
 * ทำเฉพาะเมื่อชุดที่บันทึกไว้ยังเป็น "ชุดร่างเดิม" (รหัสคำถาม q1..q7) เท่านั้น
 * ถ้า Admin แก้ชุดคำถามเองไปแล้ว (รหัสคำถามไม่ใช่ชุดร่าง) หรือยังไม่เคยบันทึก จะไม่แตะต้อง
 * คงสถานะ เปิด/ปิดรับคำตอบ เดิมไว้ — คำตอบที่เก็บไว้ก่อนหน้าไม่ถูกลบ (ยังอยู่ในตาราง survey_responses)
 */
const KEY = 'survey.form';
const DRAFT_IDS = 'q1,q2,q3,q4,q5,q6,q7';
const TRIUNITY = {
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
async function up(knex) {
    const row = await knex('app_settings').where({ key: KEY }).first('value');
    if (!row)
        return;
    let saved;
    try {
        saved = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
    }
    catch {
        return;
    }
    const ids = Array.isArray(saved?.questions) ? saved.questions.map((q) => q.id).join(',') : '';
    if (ids !== DRAFT_IDS)
        return;
    const next = { ...TRIUNITY, enabled: Boolean(saved.enabled) };
    await knex('app_settings').where({ key: KEY }).update({ value: JSON.stringify(next), updated_at: new Date() });
}
async function down() {
    // ย้อนกลับไม่ได้ (ชุดร่างเดิมไม่ได้เก็บไว้) — ไม่ทำอะไร
}
