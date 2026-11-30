"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * ความปลอดภัยของบัญชีผู้ดูแล (User Management กลุ่ม 1)
 *  - users.failed_login_count   : จำนวนครั้งที่ใส่รหัสผิดติดกัน
 *  - users.locked_until         : ล็อกบัญชีถึงเวลานี้ (ผิด 5 ครั้งติด → ล็อก 15 นาที)
 *  - users.must_change_password : ต้องตั้งรหัสผ่านใหม่ก่อนใช้งาน (บัญชีที่ผู้ดูแลสร้าง/รีเซ็ตรหัสให้)
 *  - users.session_version      : เพิ่มค่าเมื่อสั่ง "ออกจากระบบทุกเครื่อง" (โทเค็นเก่าใช้ไม่ได้ทันที)
 *  - admin_login_log            : ประวัติการเข้าสู่ระบบ ทั้งสำเร็จและล้มเหลว (เวลา IP เบราว์เซอร์)
 * ปลอดภัยต่อการรันซ้ำ (ตรวจก่อนเพิ่มทุกอย่าง)
 */
async function up(knex) {
    const cols = [
        ['failed_login_count', (t) => t.integer('failed_login_count').notNullable().defaultTo(0)],
        ['locked_until', (t) => t.timestamp('locked_until').nullable()],
        ['must_change_password', (t) => t.boolean('must_change_password').notNullable().defaultTo(false)],
        ['session_version', (t) => t.integer('session_version').notNullable().defaultTo(0)],
    ];
    for (const [name, add] of cols) {
        if (!(await knex.schema.hasColumn('users', name))) {
            await knex.schema.alterTable('users', (t) => add(t));
        }
    }
    if (!(await knex.schema.hasTable('admin_login_log'))) {
        await knex.schema.createTable('admin_login_log', (t) => {
            t.uuid('id').primary();
            t.uuid('user_id').nullable();
            t.string('email', 255).nullable();
            t.string('user_role', 20).nullable();
            t.boolean('success').notNullable().defaultTo(false);
            t.string('reason', 30).nullable();
            t.string('ip', 64).nullable();
            t.string('user_agent', 255).nullable();
            t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
            t.index(['created_at']);
            t.index(['user_id']);
        });
    }
}
async function down(knex) {
    await knex.schema.dropTableIfExists('admin_login_log');
    for (const name of ['failed_login_count', 'locked_until', 'must_change_password', 'session_version']) {
        if (await knex.schema.hasColumn('users', name)) {
            await knex.schema.alterTable('users', (t) => t.dropColumn(name));
        }
    }
}
