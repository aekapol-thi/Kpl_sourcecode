import type { Knex } from 'knex';

/**
 * ภาพพื้นหลังของผนังแต่ละด้านที่ Admin เลือกเอง
 * rooms.wall_images = JSON เช่น {"0":"/uploads/exhibits/xxx.jpg","2":"https://..."} (คีย์ผนัง 0=หลัง 1=ซ้าย 2=ขวา 3=หน้า)
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rooms', (t) => {
    t.json('wall_images').nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('rooms', (t) => {
    t.dropColumn('wall_images');
  });
}
