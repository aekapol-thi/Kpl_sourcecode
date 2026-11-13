import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('create extension if not exists "pgcrypto"');

  // ---------- exhibitions ----------
  await knex.schema.createTable('exhibitions', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('slug', 120).notNullable().unique();
    t.string('title', 255).notNullable(); // fallback (ภาษาไทย) — คำแปลอยู่ใน translations
    t.text('description');
    t.string('floor_plan_url', 512);
    t.boolean('is_published').notNullable().defaultTo(false);
    t.timestamps(true, true);
  });

  // ---------- rooms ----------
  await knex.schema.createTable('rooms', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('exhibition_id').notNullable().references('id').inTable('exhibitions').onDelete('CASCADE');
    t.string('slug', 120).notNullable();
    t.string('name', 255).notNullable();
    t.text('description');
    t.integer('floor_level').notNullable().defaultTo(1);
    t.float('position_x').notNullable().defaultTo(0);
    t.float('position_y').notNullable().defaultTo(0);
    t.float('position_z').notNullable().defaultTo(0);
    t.float('size_width').notNullable().defaultTo(10);
    t.float('size_height').notNullable().defaultTo(10);
    t.string('thumbnail_url', 512);
    t.integer('display_order').notNullable().defaultTo(0);
    t.timestamps(true, true);
    t.unique(['exhibition_id', 'slug']);
  });
  await knex.schema.raw('create index rooms_exhibition_floor_idx on rooms (exhibition_id, floor_level)');

  // ---------- exhibits ----------
  await knex.raw(`
    create type exhibit_category as enum ('art','artifact','history','document','photo','multimedia','other')
  `);
  await knex.schema.createTable('exhibits', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('room_id').notNullable().references('id').inTable('rooms').onDelete('CASCADE');
    t.string('slug', 120).notNullable();
    t.string('title', 255).notNullable();
    t.text('description');
    t.specificType('category', 'exhibit_category').notNullable().defaultTo('other');
    t.jsonb('image_urls').notNullable().defaultTo('[]');
    t.string('model_3d_url', 512);
    t.string('audio_url', 512);
    t.float('position_x').notNullable().defaultTo(0);
    t.float('position_y').notNullable().defaultTo(1.5);
    t.float('position_z').notNullable().defaultTo(0);
    t.integer('display_order').notNullable().defaultTo(0);
    t.timestamps(true, true);
    t.unique(['room_id', 'slug']);
  });
  await knex.schema.raw('create index exhibits_room_order_idx on exhibits (room_id, display_order)');
  await knex.schema.raw('create index exhibits_category_idx on exhibits (category)');

  // ---------- hotspots ----------
  await knex.raw(`create type hotspot_action as enum ('info','video','model','link','audio')`);
  await knex.schema.createTable('hotspots', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('exhibit_id').notNullable().references('id').inTable('exhibits').onDelete('CASCADE');
    t.float('position_x').notNullable().defaultTo(0);
    t.float('position_y').notNullable().defaultTo(0);
    t.float('position_z').notNullable().defaultTo(0);
    t.string('title', 255).notNullable();
    t.text('description');
    t.specificType('action_type', 'hotspot_action').notNullable().defaultTo('info');
    t.jsonb('action_data').notNullable().defaultTo('{}');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamps(true, true);
  });
  await knex.schema.raw('create index hotspots_exhibit_active_idx on hotspots (exhibit_id, is_active)');

  // ---------- translations ----------
  await knex.raw(`create type entity_kind as enum ('exhibition','room','exhibit','hotspot','tour')`);
  await knex.schema.createTable('translations', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.specificType('entity_type', 'entity_kind').notNullable();
    t.uuid('entity_id').notNullable();
    t.string('language', 5).notNullable();
    t.string('field', 64).notNullable();
    t.text('value').notNullable();
    t.timestamps(true, true);
    t.unique(['entity_type', 'entity_id', 'language', 'field']);
  });
  await knex.schema.raw(
    'create index translations_lookup_idx on translations (language, entity_type, entity_id)'
  );

  // ---------- tour_routes ----------
  await knex.raw(`create type tour_difficulty as enum ('easy','medium','hard')`);
  await knex.schema.createTable('tour_routes', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('exhibition_id').notNullable().references('id').inTable('exhibitions').onDelete('CASCADE');
    t.string('slug', 120).notNullable();
    t.string('name', 255).notNullable();
    t.text('description');
    t.jsonb('room_sequence').notNullable().defaultTo('[]'); // [{room_id, exhibit_ids[], note}]
    t.integer('duration_minutes').notNullable().defaultTo(30);
    t.specificType('difficulty', 'tour_difficulty').notNullable().defaultTo('easy');
    t.boolean('is_published').notNullable().defaultTo(true);
    t.timestamps(true, true);
    t.unique(['exhibition_id', 'slug']);
  });

  // ---------- users ----------
  await knex.raw(`create type user_role as enum ('visitor','curator','admin')`);
  await knex.schema.createTable('users', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('email', 255).notNullable().unique();
    t.string('password_hash', 255).notNullable();
    t.string('display_name', 120);
    t.specificType('role', 'user_role').notNullable().defaultTo('visitor');
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamps(true, true);
  });

  // ---------- chat_messages ----------
  await knex.schema.createTable('chat_messages', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('session_id', 64).notNullable();
    t.string('role', 16).notNullable(); // user | assistant | system
    t.text('content').notNullable();
    t.string('language', 5).notNullable().defaultTo('th');
    t.uuid('room_id').references('id').inTable('rooms').onDelete('SET NULL');
    t.uuid('exhibit_id').references('id').inTable('exhibits').onDelete('SET NULL');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });
  await knex.schema.raw('create index chat_session_idx on chat_messages (session_id, created_at)');

  // ---------- analytics ----------
  await knex.schema.createTable('analytics', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('session_id', 64).notNullable();
    t.string('event_type', 64).notNullable(); // page_view | enter_room | view_exhibit | chat | tour_complete
    t.string('user_agent', 512);
    t.string('language', 5);
    t.uuid('room_id');
    t.uuid('exhibit_id');
    t.jsonb('payload').notNullable().defaultTo('{}');
    t.integer('duration_seconds');
    t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });
  await knex.schema.raw('create index analytics_session_idx on analytics (session_id)');
  await knex.schema.raw('create index analytics_type_time_idx on analytics (event_type, created_at)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('analytics');
  await knex.schema.dropTableIfExists('chat_messages');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('tour_routes');
  await knex.schema.dropTableIfExists('translations');
  await knex.schema.dropTableIfExists('hotspots');
  await knex.schema.dropTableIfExists('exhibits');
  await knex.schema.dropTableIfExists('rooms');
  await knex.schema.dropTableIfExists('exhibitions');
  await knex.raw(`
    drop type if exists user_role;
    drop type if exists tour_difficulty;
    drop type if exists entity_kind;
    drop type if exists hotspot_action;
    drop type if exists exhibit_category;
  `);
}
