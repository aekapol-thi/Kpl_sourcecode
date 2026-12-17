/**
 * เว็บอยู่ในโฟลเดอร์ย่อย (เช่น https://โดเมน/kpl/) — ค่าจาก `base` ของ Vite ตอน build
 * BASE = '' (รันที่ราก) หรือ '/kpl' (ไม่มีเครื่องหมาย / ท้าย)
 */
const BUILD_BASE = import.meta.env.BASE_URL.replace(/\/+$/, '');
// ตรวจตอนรันจริง: เปิดผ่าน /kpl/... → ใช้ /kpl · เปิดที่รากโดเมน (เช่น https://kpl.thcodecraft.com/exhibition/...) → ไม่มีโฟลเดอร์ย่อย
// (ไฟล์ JS/CSS ยังโหลดจาก /kpl/assets ซึ่งเซิร์ฟเวอร์ตอบได้ทั้งสองแบบ)
export const BASE =
  BUILD_BASE && typeof location !== 'undefined' && !(location.pathname === BUILD_BASE || location.pathname.startsWith(BUILD_BASE + '/')) ? '' : BUILD_BASE;

/** โฟลเดอร์ไฟล์สาธารณะที่ย้ายไปอยู่ใต้โฟลเดอร์ย่อยพร้อมเว็บ (ภาพ · วิดีโอ · โมเดล 3 มิติ · ข้อมูล · ไฟล์อัปโหลด) */
const PUBLIC_PATH = /^\/(images|videos|uploads|models|data|audio|icons)\//;

/** '/images/x.webp' → '/kpl/images/x.webp' (ไม่แตะ URL เต็ม · data: · blob: · ที่มีโฟลเดอร์ย่อยอยู่แล้ว) */
export const withBase = (p: string): string => (BASE && PUBLIC_PATH.test(p) ? BASE + p : p);

/** ย้อนกลับ: '/kpl/images/x.webp' → '/images/x.webp' (ก่อนส่งกลับไปบันทึกที่เซิร์ฟเวอร์ — ในฐานข้อมูลเก็บพาธแบบไม่มีโฟลเดอร์ย่อย) */
export const withoutBase = (p: string): string => (BASE && p.startsWith(BASE + '/') && PUBLIC_PATH.test(p.slice(BASE.length)) ? p.slice(BASE.length) : p);

const mapStrings = (v: unknown, fn: (s: string) => string): unknown => {
  if (typeof v === 'string') return fn(v);
  if (Array.isArray(v)) return v.map((x) => mapStrings(x, fn));
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = mapStrings(x, fn);
    return out;
  }
  return v;
};

/** ข้อมูลจากเซิร์ฟเวอร์: เติมโฟลเดอร์ย่อยให้ทุกพาธไฟล์สาธารณะ */
export const addBase = <T>(data: T): T => (BASE ? (mapStrings(data, withBase) as T) : data);
/** ข้อมูลที่ส่งกลับเซิร์ฟเวอร์ (หน้า Admin): ตัดโฟลเดอร์ย่อยออก */
export const stripBase = <T>(data: T): T => (BASE ? (mapStrings(data, withoutBase) as T) : data);
