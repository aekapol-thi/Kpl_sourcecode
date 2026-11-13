"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.up = up;
exports.down = down;
/**
 * เวอร์ชัน MySQL/MariaDB สำหรับ Shared Hosting (cPanel)
 * ต่างจากเวอร์ชัน PostgreSQL หลักตรงนี้:
 * - UUID เป็น CHAR(36) ธรรมดา ไม่มี default จากฝั่ง DB — แอปต้อง generate เอง (ดู src/utils/id.ts)
 * - ENUM ใช้ native MySQL enum แทน CREATE TYPE
 * - JSON ใช้ native MySQL JSON type (ไม่มี default เป็น literal — ให้ค่าตอน insert เสมอ)
 * - ไม่มี pgcrypto/pg_trgm (ดูการค้นหาแบบ fuzzy ในตาราง knowledge_entries ที่ migration 2)
 */
async function up(knex) {
    // ---------- exhibitions ----------
    await knex.schema.createTable('exhibitions', (t) => {
        t.uuid('id').primary();
        t.string('slug', 120).notNullable().unique();
        t.string('title', 255).notNullable();
        t.text('description');
        t.string('floor_plan_url', 512);
        t.boolean('is_published').notNullable().defaultTo(false);
        t.timestamps(true, true);
    });
    // ---------- rooms ----------
    await knex.schema.createTable('rooms', (t) => {
        t.uuid('id').primary();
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
    await knex.schema.createTable('exhibits', (t) => {
        t.uuid('id').primary();
        t.uuid('room_id').notNullable().references('id').inTable('rooms').onDelete('CASCADE');
        t.string('slug', 120).notNullable();
        t.string('title', 255).notNullable();
        t.text('description');
        t.enu('category', ['art', 'artifact', 'history', 'document', 'photo', 'multimedia', 'other'], {
            useNative: true,
            enumName: 'exhibit_category',
        })
            .notNullable()
            .defaultTo('other');
        t.json('image_urls');
        t.string('model_3d_url', 512);
        t.string('audio_url', 512);
        t.string('video_url', 512);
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
    await knex.schema.createTable('hotspots', (t) => {
        t.uuid('id').primary();
        t.uuid('exhibit_id').notNullable().references('id').inTable('exhibits').onDelete('CASCADE');
        t.float('position_x').notNullable().defaultTo(0);
        t.float('position_y').notNullable().defaultTo(0);
        t.float('position_z').notNullable().defaultTo(0);
        t.string('title', 255).notNullable();
        t.text('description');
        t.enu('action_type', ['info', 'video', 'model', 'link', 'audio'], {
            useNative: true,
            enumName: 'hotspot_action',
        })
            .notNullable()
            .defaultTo('info');
        t.json('action_data');
        t.boolean('is_active').notNullable().defaultTo(true);
        t.timestamps(true, true);
    });
    await knex.schema.raw('create index hotspots_exhibit_active_idx on hotspots (exhibit_id, is_active)');
    // ---------- translations ----------
    await knex.schema.createTable('translations', (t) => {
        t.uuid('id').primary();
        t.enu('entity_type', ['exhibition', 'room', 'exhibit', 'hotspot', 'tour'], {
            useNative: true,
            enumName: 'entity_kind',
        }).notNullable();
        t.uuid('entity_id').notNullable();
        t.string('language', 5).notNullable();
        t.string('field', 64).notNullable();
        t.text('value').notNullable();
        t.timestamps(true, true);
        t.unique(['entity_type', 'entity_id', 'language', 'field']);
    });
    await knex.schema.raw('create index translations_lookup_idx on translations (language, entity_type, entity_id(36))');
    // ---------- tour_routes ----------
    await knex.schema.createTable('tour_routes', (t) => {
        t.uuid('id').primary();
        t.uuid('exhibition_id').notNullable().references('id').inTable('exhibitions').onDelete('CASCADE');
        t.string('slug', 120).notNullable();
        t.string('name', 255).notNullable();
        t.text('description');
        t.json('room_sequence'); // [{room_id, exhibit_ids[], step}]
        t.integer('duration_minutes').notNullable().defaultTo(30);
        t.enu('difficulty', ['easy', 'medium', 'hard'], { useNative: true, enumName: 'tour_difficulty' })
            .notNullable()
            .defaultTo('easy');
        t.boolean('is_published').notNullable().defaultTo(true);
        t.timestamps(true, true);
        t.unique(['exhibition_id', 'slug']);
    });
    // ---------- users ----------
    await knex.schema.createTable('users', (t) => {
        t.uuid('id').primary();
        t.string('email', 255).notNullable().unique();
        t.string('password_hash', 255).notNullable();
        t.string('display_name', 120);
        t.enu('role', ['visitor', 'curator', 'admin'], { useNative: true, enumName: 'user_role' })
            .notNullable()
            .defaultTo('visitor');
        t.boolean('is_active').notNullable().defaultTo(true);
        t.timestamps(true, true);
    });
    // ---------- chat_messages ----------
    await knex.schema.createTable('chat_messages', (t) => {
        t.uuid('id').primary();
        t.string('session_id', 64).notNullable();
        t.string('role', 16).notNullable();
        t.text('content').notNullable();
        t.string('language', 5).notNullable().defaultTo('th');
        t.uuid('room_id').references('id').inTable('rooms').onDelete('SET NULL');
        t.uuid('exhibit_id').references('id').inTable('exhibits').onDelete('SET NULL');
        t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    });
    await knex.schema.raw('create index chat_session_idx on chat_messages (session_id, created_at)');
    // ---------- analytics ----------
    await knex.schema.createTable('analytics', (t) => {
        t.uuid('id').primary();
        t.string('session_id', 64).notNullable();
        t.string('event_type', 64).notNullable();
        t.string('user_agent', 512);
        t.string('language', 5);
        t.uuid('room_id');
        t.uuid('exhibit_id');
        t.json('payload');
        t.integer('duration_seconds');
        t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    });
    await knex.schema.raw('create index analytics_session_idx on analytics (session_id)');
    await knex.schema.raw('create index analytics_type_time_idx on analytics (event_type, created_at)');
}
async function down(knex) {
    await knex.schema.dropTableIfExists('analytics');
    await knex.schema.dropTableIfExists('chat_messages');
    await knex.schema.dropTableIfExists('users');
    await knex.schema.dropTableIfExists('tour_routes');
    await knex.schema.dropTableIfExists('translations');
    await knex.schema.dropTableIfExists('hotspots');
    await knex.schema.dropTableIfExists('exhibits');
    await knex.schema.dropTableIfExists('rooms');
    await knex.schema.dropTableIfExists('exhibitions');
}
//# sourceMappingURL=20260909000000_init.js.map