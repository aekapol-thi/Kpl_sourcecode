"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * ระบบนับผู้เข้าชม (Count Visitor)
 *  - visit_seen          : ผู้เข้าชมที่นับแล้วในแต่ละวัน (visitor_id สุ่มจากเบราว์เซอร์ ไม่เก็บ IP/ข้อมูลส่วนตัว) ใช้กันนับซ้ำ
 *  - visit_daily         : ยอดรวมรายวัน (ผู้เข้าชมไม่ซ้ำ + จำนวนการเปิดหน้า) — แก้ไขได้จาก Admin Portal
 *  - visit_page_daily    : จำนวนการเปิดหน้าแยกตามหน้า (หน้าแรก / แต่ละนิทรรศการ)
 *  - visit_adjustments   : ประวัติการแก้ไขจำนวนนับโดยผู้ดูแล (ตรวจสอบย้อนหลังได้)
 */
async function up(knex) {
    await knex.schema.createTable('visit_seen', (t) => {
        t.string('visitor_id', 64).notNullable();
        t.date('day').notNullable();
        t.string('lang', 5);
        t.string('device', 10);
        t.primary(['visitor_id', 'day']);
    });
    await knex.schema.raw('create index visit_seen_day_idx on visit_seen (day)');
    await knex.schema.createTable('visit_daily', (t) => {
        t.date('day').primary();
        t.integer('visitors').notNullable().defaultTo(0);
        t.integer('page_views').notNullable().defaultTo(0);
    });
    await knex.schema.createTable('visit_page_daily', (t) => {
        t.date('day').notNullable();
        t.string('page', 160).notNullable();
        t.integer('views').notNullable().defaultTo(0);
        t.primary(['day', 'page']);
    });
    await knex.schema.createTable('visit_adjustments', (t) => {
        t.uuid('id').primary();
        t.string('kind', 16).notNullable(); // total | day | reset
        t.date('day'); // เฉพาะ kind = day
        t.integer('delta').notNullable().defaultTo(0);
        t.integer('before_value').notNullable().defaultTo(0);
        t.integer('after_value').notNullable().defaultTo(0);
        t.string('note', 255);
        t.string('admin_email', 255);
        t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    });
}
async function down(knex) {
    await knex.schema.dropTableIfExists('visit_adjustments');
    await knex.schema.dropTableIfExists('visit_page_daily');
    await knex.schema.dropTableIfExists('visit_daily');
    await knex.schema.dropTableIfExists('visit_seen');
}
//# sourceMappingURL=20261011000000_visitors.js.map