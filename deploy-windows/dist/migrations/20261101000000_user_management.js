"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * ระบบจัดการผู้ใช้ (User Management)
 *  - เพิ่มค่า 'manager' (= บทบาท Admin) ใน enum users.role (ค่าเดิม admin = Superadmin, curator = Editor ไม่เปลี่ยน)
 *  - users.last_login_at : เวลาเข้าสู่ระบบล่าสุด
 *  - admin_audit_log     : บันทึกการจัดการผู้ใช้ (ใคร ทำอะไร กับใคร เมื่อไร)
 * ปลอดภัยต่อการรันซ้ำ (ตรวจก่อนเพิ่มทุกอย่าง)
 */
async function up(knex) {
    const client = String(knex.client.config.client || '');
    const isMysql = /mysql|maria/i.test(client);
    const isPg = /pg|postgres/i.test(client);
    if (isMysql) {
        await knex.raw("ALTER TABLE `users` MODIFY COLUMN `role` ENUM('visitor','curator','admin','manager') NOT NULL DEFAULT 'visitor'");
    }
    else if (isPg) {
        await knex.raw("ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'manager'");
    }
    // (ฐานข้อมูลอื่น เช่น SQLite ที่ใช้ทดสอบ: คอลัมน์ role เป็นข้อความอยู่แล้ว)
    if (!(await knex.schema.hasColumn('users', 'last_login_at'))) {
        await knex.schema.alterTable('users', (t) => {
            t.timestamp('last_login_at').nullable();
        });
    }
    if (!(await knex.schema.hasTable('admin_audit_log'))) {
        await knex.schema.createTable('admin_audit_log', (t) => {
            t.uuid('id').primary();
            t.uuid('actor_id').nullable();
            t.string('actor_email', 255).nullable();
            t.string('actor_role', 20).nullable();
            t.string('action', 40).notNullable();
            t.uuid('target_id').nullable();
            t.string('target_email', 255).nullable();
            t.string('target_role', 20).nullable();
            t.text('detail').nullable();
            t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
            t.index(['created_at']);
        });
    }
}
async function down(knex) {
    await knex.schema.dropTableIfExists('admin_audit_log');
    if (await knex.schema.hasColumn('users', 'last_login_at')) {
        await knex.schema.alterTable('users', (t) => {
            t.dropColumn('last_login_at');
        });
    }
    // ไม่ถอนค่า 'manager' ออกจาก enum อัตโนมัติ (อาจมีผู้ใช้บทบาทนี้อยู่แล้ว)
}
