"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * แบบสอบถาม (Survey)
 *  - นิยามแบบสอบถาม (ชื่อ/คำถาม/ตัวเลือก 3 ภาษา) เก็บใน app_settings คีย์ survey.form (Admin แก้ไขได้)
 *  - survey_responses : คำตอบของผู้ชมแต่ละคน แบบไม่ระบุตัวตน (ไม่เก็บชื่อ อีเมล เบอร์ หรือ IP)
 *    answers = JSON { รหัสคำถาม: คำตอบ } เช่น {"q1":5,"q4":"phone","q5":["room1","game"],"q6":true,"q7":"..."}
 */
async function up(knex) {
    await knex.schema.createTable('survey_responses', (t) => {
        t.uuid('id').primary();
        t.json('answers').notNullable();
        t.string('lang', 5);
        t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    });
    await knex.schema.raw('create index survey_responses_created_idx on survey_responses (created_at)');
}
async function down(knex) {
    await knex.schema.dropTableIfExists('survey_responses');
}
//# sourceMappingURL=20261024000000_survey.js.map