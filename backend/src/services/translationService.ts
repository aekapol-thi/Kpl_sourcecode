import { db } from '../config/db';
import { cache } from '../config/redis';
import type { Language } from '../config';

export type EntityKind = 'exhibition' | 'room' | 'exhibit' | 'hotspot' | 'tour';

type TranslationRow = {
  entity_type: EntityKind;
  entity_id: string;
  field: string;
  value: string;
};

/** map: `${entity_type}:${entity_id}:${field}` -> value */
export type TranslationMap = Map<string, string>;

const trKey = (type: EntityKind, id: string, field: string) => `${type}:${id}:${field}`;

export async function loadTranslations(
  language: Language,
  entities: Array<{ type: EntityKind; id: string }>
): Promise<TranslationMap> {
  const map: TranslationMap = new Map();
  if (entities.length === 0) return map;

  const ids = [...new Set(entities.map((e) => e.id))];
  const types = [...new Set(entities.map((e) => e.type))];

  const rows: TranslationRow[] = await db('translations')
    .select('entity_type', 'entity_id', 'field', 'value')
    .where('language', language)
    .whereIn('entity_type', types)
    .whereIn('entity_id', ids);

  for (const r of rows) map.set(trKey(r.entity_type, r.entity_id, r.field), r.value);
  return map;
}

/** ใช้คำแปลถ้ามี ไม่มีก็ fallback เป็นค่าใน column หลัก */
export function translate<T extends Record<string, unknown>>(
  row: T,
  type: EntityKind,
  map: TranslationMap,
  fields: string[]
): T {
  const out = { ...row } as Record<string, unknown>;
  const id = String(row.id);
  for (const field of fields) {
    const translated = map.get(trKey(type, id, field));
    if (translated) out[field] = translated;
  }
  return out as T;
}

/** ตารางคำแปลทั้งภาษา (ใช้เติม i18n ฝั่ง client) */
export async function getAllTranslations(language: Language) {
  const cacheKey = `translations:${language}`;
  const cached = await cache.get<Record<string, Record<string, Record<string, string>>>>(cacheKey);
  if (cached) return cached;

  const rows: TranslationRow[] = await db('translations')
    .select('entity_type', 'entity_id', 'field', 'value')
    .where('language', language);

  const grouped: Record<string, Record<string, Record<string, string>>> = {};
  for (const r of rows) {
    grouped[r.entity_type] ??= {};
    grouped[r.entity_type][r.entity_id] ??= {};
    grouped[r.entity_type][r.entity_id][r.field] = r.value;
  }

  await cache.set(cacheKey, grouped);
  return grouped;
}

export async function getEntityTranslation(type: EntityKind, id: string, language: Language) {
  const rows: TranslationRow[] = await db('translations')
    .select('entity_type', 'entity_id', 'field', 'value')
    .where({ entity_type: type, entity_id: id, language });

  return Object.fromEntries(rows.map((r) => [r.field, r.value]));
}
