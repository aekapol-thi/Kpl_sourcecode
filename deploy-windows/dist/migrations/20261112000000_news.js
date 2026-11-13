"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/** ข่าวสารและกิจกรรม (หน้า /news) — เนื้อหาสามภาษา */
async function up(knex) {
    if (await knex.schema.hasTable('news'))
        return;
    await knex.schema.createTable('news', (t) => {
        t.string('id', 36).primary();
        t.string('slug', 120).notNullable().unique();
        t.string('category', 40).notNullable().defaultTo('news');
        t.string('title_th', 500).notNullable();
        t.string('title_en', 500);
        t.string('title_zh', 500);
        t.text('summary_th');
        t.text('summary_en');
        t.text('summary_zh');
        t.text('body_th', 'mediumtext').notNullable();
        t.text('body_en', 'mediumtext');
        t.text('body_zh', 'mediumtext');
        t.string('image_url', 512);
        t.boolean('is_published').notNullable().defaultTo(true);
        t.timestamp('published_at').notNullable().defaultTo(knex.fn.now());
        t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
        t.index(['is_published', 'published_at']);
    });
}
async function down(knex) {
    await knex.schema.dropTableIfExists('news');
}
