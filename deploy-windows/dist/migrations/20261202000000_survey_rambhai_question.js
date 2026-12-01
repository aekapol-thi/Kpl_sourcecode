"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * แบบสอบถาม: ข้อ qjf6u ของชุดคำถามเดิม (คัดลอกจากแบบสอบถามต้นแบบ) ยังถามเรื่อง "ประวัติศาสตร์เมืองเชียงรายและศาลากลางหลังเก่า"
 * ซึ่งไม่ตรงกับนิทรรศการนี้ — เปลี่ยนเป็นเรื่องพระราชประวัติและพระราชกรณียกิจของสมเด็จพระนางเจ้ารำไพพรรณี
 *  - แก้เฉพาะเมื่อข้อความข้อนั้นยังพูดถึงเชียงราย (ถ้า Admin แก้ข้อความเองไปแล้ว จะไม่แตะ)
 *  - คงรหัสข้อเดิม คำตอบที่เก็บไว้ยังผูกกับข้อนี้และนับในรายงานตามเดิม
 */
const KEY = 'survey.form';
const NEXT = {
    th: 'นิทรรศการช่วยให้ท่านมีความรู้ความเข้าใจเกี่ยวกับพระราชประวัติและพระราชกรณียกิจของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 เพิ่มมากขึ้น',
    en: 'This exhibition helps you gain greater knowledge and understanding of the life and royal works of Her Majesty Queen Rambhai Barni, Queen of King Rama VII.',
    zh: '本次展览帮助您进一步了解拉玛七世王后兰拜·巴妮王后陛下的生平与王室功绩、增长相关知识。',
};
async function up(knex) {
    if (!(await knex.schema.hasTable('app_settings')))
        return;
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
    if (!Array.isArray(saved?.questions))
        return;
    let changed = false;
    for (const q of saved.questions) {
        const th = String(q?.text?.th ?? '');
        if (/เชียงราย|ศาลากลาง/.test(th)) {
            q.text = { ...q.text, ...NEXT };
            changed = true;
        }
    }
    if (changed)
        await knex('app_settings').where({ key: KEY }).update({ value: JSON.stringify(saved), updated_at: new Date() });
}
async function down() {
    // ไม่ย้อนกลับ (ข้อความเดิมไม่ตรงกับนิทรรศการ)
}
