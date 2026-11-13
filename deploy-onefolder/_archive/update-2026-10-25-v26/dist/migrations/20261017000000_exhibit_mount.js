"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * รูปแบบการวางภาพ: layout_mount = 'standee' (ตั้งบนขาตั้ง — ค่าเดิม) หรือ 'wall' (แขวนติดผนัง)
 * layout_height = ความสูงจากพื้นถึงกึ่งกลางภาพ (เมตร) ใช้กับภาพติดผนัง (NULL = ระดับสายตา)
 */
async function up(knex) {
    await knex.schema.alterTable('exhibits', (t) => {
        t.string('layout_mount', 10).nullable();
        t.float('layout_height').nullable();
    });
}
async function down(knex) {
    await knex.schema.alterTable('exhibits', (t) => {
        t.dropColumn('layout_mount');
        t.dropColumn('layout_height');
    });
}
//# sourceMappingURL=20261017000000_exhibit_mount.js.map