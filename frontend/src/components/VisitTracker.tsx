import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '@/services/api';
import i18n from '@/i18n';

const KEY = 'visitor-id';

/** รหัสสุ่มประจำเบราว์เซอร์ (ไม่ใช่ข้อมูลส่วนตัว ไม่ผูกกับ IP/ชื่อ) ใช้แยกว่า "คนเดิมกลับมา" เพื่อไม่นับซ้ำในวันเดียวกัน */
function visitorId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // บล็อกการเก็บข้อมูล (โหมดส่วนตัว) — ใช้รหัสชั่วคราวต่อการเปิดหน้านี้
    return crypto.randomUUID();
  }
}

/**
 * นับผู้เข้าชมทุกครั้งที่เปิดหน้าแรก/หน้านิทรรศการ (ไม่นับ /admin และ /install)
 * เคารพ "Do Not Track" ของเบราว์เซอร์
 */
export function VisitTracker() {
  const { pathname } = useLocation();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (pathname.startsWith('/admin') || pathname.startsWith('/install')) return;
    if (navigator.doNotTrack === '1') return;
    if (last.current === pathname) return; // กัน React StrictMode ยิงซ้ำ
    last.current = pathname;
    void api.hitVisit(visitorId(), pathname, i18n.language?.split('-')[0] ?? 'th');
  }, [pathname]);

  return null;
}
