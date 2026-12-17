/**
 * ล้างแคชอัตโนมัติเมื่อมีการอัปโหลดเว็บรุ่นใหม่ — ผู้ชมไม่ต้องกด Ctrl+Shift+R เอง
 * เทียบรหัสรุ่นของหน้าที่เปิดอยู่กับ build.txt บนเซิร์ฟเวอร์ (สร้างใหม่ทุกครั้งที่บิลด์ ดู vite.config.ts)
 * ถ้าไม่ตรง: ถอน service worker ลบแคชของเว็บนี้ แล้วโหลดหน้าใหม่หนึ่งครั้ง
 */
import { BASE } from './base';

declare const __BUILD_ID__: string;

const DONE_KEY = 'kpi-updated-to'; // กันโหลดซ้ำไม่รู้จบ ถ้าเซิร์ฟเวอร์ยังส่งไฟล์เก่ามา

async function check() {
  try {
    const res = await fetch(`${BASE}/build.txt?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const latest = (await res.text()).trim();
    // ไม่มีไฟล์ บางเซิร์ฟเวอร์ตอบ index.html แทน — ต้องเป็นรหัสรุ่นจริงเท่านั้น
    if (!/^b[a-z0-9]{6,12}$/.test(latest) || latest === __BUILD_ID__) return;
    if (sessionStorage.getItem(DONE_KEY) === latest) return;
    sessionStorage.setItem(DONE_KEY, latest);

    const scope = `${window.location.origin}${BASE}/`;
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(regs.filter((r) => r.scope === scope).map((r) => r.unregister()));
    // ลบเฉพาะแคชของเว็บนี้ (โดเมนเดียวกันอาจมีเว็บอื่นอยู่ด้วย)
    const mine = (name: string) => name.startsWith('exhibition-') || (name.startsWith('workbox-') && name.endsWith(scope));
    const names = window.caches ? await caches.keys() : [];
    await Promise.all(names.filter(mine).map((name) => caches.delete(name)));
    window.location.reload();
  } catch {
    // ออฟไลน์หรือเบราว์เซอร์ปิดพื้นที่เก็บข้อมูล: ใช้รุ่นที่มีอยู่ต่อไป
  }
}

/** ตรวจตอนเปิดหน้า และตอนกลับมาที่แท็บ (หน้า Admin ไม่โหลดใหม่กลางคัน ข้อมูลที่กรอกค้างจะหาย) */
export function startAutoUpdate() {
  if (import.meta.env.DEV) return;
  void check();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !window.location.pathname.startsWith(`${BASE}/admin`)) void check();
  });
}
