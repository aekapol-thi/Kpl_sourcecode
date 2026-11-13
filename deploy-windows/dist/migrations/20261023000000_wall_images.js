"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * ภาพพื้นหลังของผนังแต่ละด้านที่ Admin เลือกเอง
 * rooms.wall_images = JSON เช่น {"0":"/uploads/exhibits/xxx.jpg","2":"https://..."} (คีย์ผนัง 0=หลัง 1=ซ้าย 2=ขวา 3=หน้า)
 */
async function up(knex) {
    await knex.schema.alterTable('rooms', (t) => {
        t.json('wall_images').nullable();
    });
}
async function down(knex) {
    await knex.schema.alterTable('rooms', (t) => {
        t.dropColumn('wall_images');
    });
}
//# sourceMappingURL=20261023000000_wall_images.js.map