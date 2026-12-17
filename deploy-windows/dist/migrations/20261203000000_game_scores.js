"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * คะแนนเกม (ตารางคะแนนสูงสุด 10 อันดับ): เกมจับคู่ (แยกระดับ easy/normal/hard) และเกมตอบคำถาม
 * คะแนน (points) คำนวณที่เซิร์ฟเวอร์จากจำนวนครั้ง/เวลา/ข้อที่ตอบถูก — ไม่รับคะแนนที่ส่งมาจากเบราว์เซอร์ตรง ๆ
 */
async function up(knex) {
    if (await knex.schema.hasTable('game_scores'))
        return;
    await knex.schema.createTable('game_scores', (t) => {
        t.increments('id').primary();
        t.string('game', 20).notNullable();
        t.string('level', 20).notNullable().defaultTo('');
        t.string('player', 40).notNullable();
        t.integer('points').notNullable();
        t.integer('moves');
        t.integer('correct');
        t.integer('seconds').notNullable();
        t.string('ip_hash', 64);
        t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
        t.index(['game', 'level', 'points']);
    });
}
async function down(knex) {
    await knex.schema.dropTableIfExists('game_scores');
}
