"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/** บันทึกว่าเนื้อหานิทรรศการชุดไหนอัปเดตถึงเวอร์ชันอะไรแล้ว (ใช้กับระบบอัปเดตอัตโนมัติ) */
async function up(knex) {
    await knex.schema.createTable('content_versions', (t) => {
        t.string('slug', 120).primary();
        t.integer('version').notNullable();
        t.timestamp('applied_at').notNullable().defaultTo(knex.fn.now());
    });
}
async function down(knex) {
    await knex.schema.dropTableIfExists('content_versions');
}
//# sourceMappingURL=20261008000000_content_versions.js.map