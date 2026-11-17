/** รหัสโซนจากชื่อ เช่น "1.1 · หม่อมเจ้า..." -> "1.1" (ไม่มีรหัส = null) */
export const zoneCodeOf = (name: string): string | null => name.match(/^(\d+\.\d+)\s*[·・]/)?.[1] ?? null;

/** ป้ายสั้นของโซน: รหัส (1.1) หรือเลขลำดับสองหลัก (01) ถ้าไม่มีรหัส */
export const zoneTag = (name: string, index: number): string => zoneCodeOf(name) ?? String(index + 1).padStart(2, '0');

/** ชื่อโซนไม่รวมรหัสนำหน้า */
export const zoneTitleOf = (name: string): string => name.replace(/^\d+\.\d+\s*[·・]\s*/, '');
