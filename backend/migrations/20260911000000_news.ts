import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('news', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('slug', 120).notNullable().unique();
    t.string('category', 40).notNullable().defaultTo('news');
    t.text('title_th').notNullable();
    t.text('title_en');
    t.text('title_zh');
    t.text('summary_th');
    t.text('summary_en');
    t.text('summary_zh');
    t.text('body_th').notNullable();
    t.text('body_en');
    t.text('body_zh');
    t.text('image_url');
    t.boolean('is_published').notNullable().defaultTo(true);
    t.timestamp('published_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['is_published', 'published_at']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('news');
}
