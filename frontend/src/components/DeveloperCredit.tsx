import { useEffect, useRef } from 'react';
import { CREDIT } from '@/data/credit';

/**
 * เครดิตผู้พัฒนา "… ThCodeCraft" พร้อมลิงก์ — ป้องกันการแก้ไข/ลบ/ซ่อน
 *
 * - เนื้อหาข้างในสร้างด้วย DOM โดยตรง (React ดูแลแค่กล่องห่อภายนอก) แล้วมีตัวเฝ้า (MutationObserver + ตรวจเป็นระยะ)
 *   ถ้าข้อความถูกลบ ซ่อนด้วย CSS เปลี่ยนลิงก์ หรือกล่องห่อหายไป จะสร้างคืน
 * - ปลอดภัยต่อหน้าเว็บ: ตัดสินจากค่าสไตล์เท่านั้น (ไม่ใช้ขนาดบนจอ) และจำกัดจำนวนครั้งที่คืนค่าต่อช่วงเวลา
 *   เกินกำหนดจะเลิกใช้ตัวเฝ้าแบบทันที เหลือเพียงตรวจเป็นระยะ — ไม่มีทางวนซ้ำจนหน้าค้าง
 * - ข้อจำกัด: โค้ดฝั่งเบราว์เซอร์ป้องกันได้เฉพาะการแก้ไขทั่วไป ผู้ที่แก้ไฟล์บนเซิร์ฟเวอร์โดยตรงยังแก้ได้
 */
const IMPORTANT = 'important';
const MAX_RESTORES_PER_WINDOW = 6;
const WINDOW_MS = 3000;

function build(prefix: string): HTMLElement {
  const wrap = document.createElement('span');
  wrap.setAttribute('data-credit', '1');
  wrap.className = 'tp-credit';

  const mark = document.createElement('i');
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '◆';

  const text = document.createElement('span');
  text.setAttribute('data-credit-prefix', '1');
  text.textContent = ` ${prefix} `;

  const link = document.createElement('a');
  link.setAttribute('data-credit-link', '1');
  link.href = CREDIT.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = CREDIT.name;
  link.title = CREDIT.url;

  wrap.append(mark, text, link);
  for (const el of [wrap, link]) {
    el.style.setProperty('display', 'inline', IMPORTANT);
    el.style.setProperty('visibility', 'visible', IMPORTANT);
    el.style.setProperty('opacity', '1', IMPORTANT);
  }
  return wrap;
}

/** ซ่อนหรือไม่ — ดูจากสไตล์ที่คำนวณแล้วเท่านั้น (ไม่ดูขนาดบนจอ เพื่อไม่ให้เข้าใจผิดตอนแท็บถูกซ่อน) */
function styleOk(el: Element): boolean {
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility === 'visible' && Number(cs.opacity) >= 0.6 && parseFloat(cs.fontSize) >= 9;
}

/** บังคับให้กล่องห่อแสดงผล (inline + important ชนะสไตล์ชีตทั่วไป) */
function forceShow(host: HTMLElement) {
  host.removeAttribute('hidden');
  host.style.setProperty('display', 'block', IMPORTANT);
  host.style.setProperty('visibility', 'visible', IMPORTANT);
  host.style.setProperty('opacity', '1', IMPORTANT);
}

function intact(host: HTMLElement): boolean {
  const el = host.querySelector<HTMLElement>('[data-credit]');
  const link = el?.querySelector<HTMLAnchorElement>('a[data-credit-link]');
  if (!el || !link) return false;
  if (link.getAttribute('href') !== CREDIT.url || link.textContent !== CREDIT.name) return false;
  return styleOk(host) && styleOk(el) && styleOk(link);
}

export function DeveloperCredit({ prefix }: { prefix: string }) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const prefixRef = useRef(prefix);
  prefixRef.current = prefix;

  useEffect(() => {
    const host = hostRef.current;
    const parent = host?.parentElement;
    if (!host || !parent) return;

    let observer: MutationObserver | null = null;
    let restoreTimes: number[] = [];

    const syncPrefix = () => {
      const p = host.querySelector('[data-credit-prefix]');
      const want = ` ${prefixRef.current} `;
      if (p && p.textContent !== want) p.textContent = want;
    };

    /** คืนค่าถ้าจำเป็น; คืน true เมื่อมีการแก้ DOM */
    const restore = (): boolean => {
      if (!parent.contains(host)) {
        parent.appendChild(host);
      }
      forceShow(host);
      if (intact(host)) {
        syncPrefix();
        return false;
      }
      forceShow(host);
      host.replaceChildren(build(prefixRef.current));
      return true;
    };

    const guarded = () => {
      const now = Date.now();
      restoreTimes = restoreTimes.filter((t) => now - t < WINDOW_MS);
      if (restoreTimes.length >= MAX_RESTORES_PER_WINDOW) {
        // คืนค่าถี่ผิดปกติ → เลิกใช้ตัวเฝ้าแบบทันที (กันวนซ้ำ) เหลือตรวจเป็นระยะ
        observer?.disconnect();
        observer = null;
        return;
      }
      if (restore()) restoreTimes.push(now);
    };

    guarded();
    observer = new MutationObserver(() => guarded());
    observer.observe(host, { childList: true, subtree: true, attributes: true, characterData: true });
    observer.observe(parent, { childList: true });

    // สไตล์ที่ซ่อนจากสไตล์ชีต (ไม่เกิด mutation ใน DOM) → ตรวจซ้ำเป็นระยะ
    const timer = window.setInterval(() => {
      restoreTimes = restoreTimes.filter((t) => Date.now() - t < WINDOW_MS);
      if (restore()) restoreTimes.push(Date.now());
      // กลับมาเฝ้าอีกครั้งถ้าเคยเลิกเฝ้าเพราะถี่เกิน
      if (!observer) {
        observer = new MutationObserver(() => guarded());
        observer.observe(host, { childList: true, subtree: true, attributes: true, characterData: true });
        observer.observe(parent, { childList: true });
      }
    }, 4000);

    return () => {
      observer?.disconnect();
      window.clearInterval(timer);
    };
  }, [prefix]);

  return <span ref={hostRef} className="tp-credit-host" />;
}
