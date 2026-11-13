"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/** ค่าตั้งค่าที่แก้ได้จาก Admin Portal (เช่น ตั้งค่า AI) — เก็บแบบ key/value */
async function up(knex) {
    await knex.schema.createTable('app_settings', (t) => {
        t.string('key', 120).primary();
        t.text('value');
        t.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    });
}
async function down(knex) {
    await knex.schema.dropTableIfExists('app_settings');
}
//# sourceMappingURL=20261009000000_app_settings.js.map