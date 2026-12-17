/** รหัสโซนจากชื่อ เช่น "1.1 · หม่อมเจ้า..." -> "1.1" (ไม่มีรหัส = null) */
export const zoneCodeOf = (name: string): string | null => name.match(/^(\d+\.\d+)\s*[·・]/)?.[1] ?? null;

/** ป้ายสั้นของโซน: รหัส (1.1) หรือเลขลำดับสองหลัก (01) ถ้าไม่มีรหัส */
export const zoneTag = (name: string, index: number, slug?: string): string => {
  // ผังของลูกค้า: โซน 1 · โซน 2 มีเลข ส่วนห้องแสดงหลักกับห้องเกมไม่ใช่ "โซน" จึงไม่มีเลข
  if (slug === 'zone-1-100-years') return '1';
  if (slug === 'zone-2-unesco') return '2';
  if (slug === 'zone-intro' || slug === 'zone-game') return '';
  return zoneCodeOf(name) ?? String(index + 1).padStart(2, '0');
};

/** ชื่อโซนไม่รวมรหัสนำหน้า */
export const zoneTitleOf = (name: string): string => name.replace(/^\d+\.\d+\s*[·・]\s*/, '');
