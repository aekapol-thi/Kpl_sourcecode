"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadTranslations = loadTranslations;
exports.translate = translate;
exports.getAllTranslations = getAllTranslations;
exports.getEntityTranslation = getEntityTranslation;
const db_1 = require("../config/db");
const redis_1 = require("../config/redis");
const trKey = (type, id, field) => `${type}:${id}:${field}`;
async function loadTranslations(language, entities) {
    const map = new Map();
    if (entities.length === 0)
        return map;
    const ids = [...new Set(entities.map((e) => e.id))];
    const types = [...new Set(entities.map((e) => e.type))];
    const rows = await (0, db_1.db)('translations')
        .select('entity_type', 'entity_id', 'field', 'value')
        .where('language', language)
        .whereIn('entity_type', types)
        .whereIn('entity_id', ids);
    for (const r of rows)
        map.set(trKey(r.entity_type, r.entity_id, r.field), r.value);
    return map;
}
/** ใช้คำแปลถ้ามี ไม่มีก็ fallback เป็นค่าใน column หลัก */
function translate(row, type, map, fields) {
    const out = { ...row };
    const id = String(row.id);
    for (const field of fields) {
        const translated = map.get(trKey(type, id, field));
        if (translated)
            out[field] = translated;
    }
    return out;
}
/** ตารางคำแปลทั้งภาษา (ใช้เติม i18n ฝั่ง client) */
async function getAllTranslations(language) {
    const cacheKey = `translations:${language}`;
    const cached = await redis_1.cache.get(cacheKey);
    if (cached)
        return cached;
    const rows = await (0, db_1.db)('translations')
        .select('entity_type', 'entity_id', 'field', 'value')
        .where('language', language);
    const grouped = {};
    for (const r of rows) {
        grouped[r.entity_type] ??= {};
        grouped[r.entity_type][r.entity_id] ??= {};
        grouped[r.entity_type][r.entity_id][r.field] = r.value;
    }
    await redis_1.cache.set(cacheKey, grouped);
    return grouped;
}
async function getEntityTranslation(type, id, language) {
    const rows = await (0, db_1.db)('translations')
        .select('entity_type', 'entity_id', 'field', 'value')
        .where({ entity_type: type, entity_id: id, language });
    return Object.fromEntries(rows.map((r) => [r.field, r.value]));
}
//# sourceMappingURL=translationService.js.map