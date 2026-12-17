import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { HOME_UI } from '@/data/homeUi';
import { STORY_UI } from '@/data/storyUi';
import { useLang } from '@/hooks/useLang';
import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/** ลิงก์ไปหน้าอื่นของเว็บ (ในนิทรรศการเสมือนไม่มีแถบเมนูบน) */
const ITEMS: { to: string; ico: string; label: L3Text }[] = [
  { to: '/home', ico: '🏛', label: HOME_UI.nav.home },
  { to: '/museum', ico: '🏺', label: STORY_UI.menu.museum },
  { to: '/news', ico: '📰', label: HOME_UI.nav.news },
  { to: '/game', ico: '🃏', label: t('เกมจับคู่ประวัติศาสตร์', 'Matching game', '配对游戏') },
  { to: '/quiz', ico: '❓', label: t('เกมตอบคำถาม', 'History quiz', '历史问答') },
  { to: '/survey', ico: '📝', label: t('แบบสอบถาม', 'Survey', '问卷') },
];

/** ปุ่ม ☰ มุมขวาบนของนิทรรศการเสมือน → เมนูไปหน้าอื่น (หน้าแรก · พิพิธภัณฑ์ · ข่าว · เกม · แบบสอบถาม) */
export function SiteMenu() {
  const { ui } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="site-menu" ref={box}>
      <button type="button" className="icon-btn" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={ui(t('เมนูเว็บไซต์', 'Site menu', '网站菜单'))}>
        ☰
      </button>
      {open && (
        <nav className="site-menu-panel" aria-label="site">
          {ITEMS.map((i) => (
            <Link key={i.to} to={i.to} onClick={() => setOpen(false)}>
              <span aria-hidden="true">{i.ico}</span> {ui(i.label)}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
