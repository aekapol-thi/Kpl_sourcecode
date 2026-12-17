import { Link, useLocation } from 'react-router-dom';
import { GamesMenu } from '@/components/GamesMenu';
import { SurveyLink } from '@/components/SurveyLink';
import { HOME_UI } from '@/data/homeUi';
import { STORY_UI } from '@/data/storyUi';
import { useLang } from '@/hooks/useLang';
import { withBase } from '@/utils/base';

/** เมนูหลัก 4 ปุ่ม (ใช้ร่วมกับหน้าแรก) — หัวข้อย่อยเข้าจากการ์ดในหน้านั้น ๆ */
export const MAIN_NAV = [
  { to: '/home', label: HOME_UI.nav.home, on: (p: string) => p === '/home' },
  // ส่วน "เลือกชมนิทรรศการ" ในหน้าแรก → นิทรรศการที่ 1 · 2 · สวนดอกไม้
  { to: '/home?go=stories', label: STORY_UI.menu.exhibitions, on: (p: string) => p.startsWith('/story') },
  // หน้าพิพิธภัณฑ์ → อาคารพิพิธภัณฑ์ · รอบพิพิธภัณฑ์
  { to: '/museum', label: STORY_UI.menu.museum, on: (p: string) => /^\/(museum|building|surroundings)/.test(p) },
  { to: '/news', label: HOME_UI.nav.news, on: (p: string) => p.startsWith('/news') },
];

/**
 * แถบเมนูหลักของเว็บไซต์ (ทุกหน้า): หน้าแรก · นิทรรศการ · พิพิธภัณฑ์ · ข่าวสาร
 * ด้านขวา: แบบสอบถาม · เกม · ภาษา · ผู้ดูแลระบบ
 */
export function SiteHeader() {
  const { ui } = useLang();
  const { pathname } = useLocation();
  return (
    <header className="tp-header">
      <Link to="/" className="tp-brand" aria-label={ui(HOME_UI.nav.home)}>
        <img className="tp-logo" src={withBase('/images/brand/king.png')} alt="สถาบันพระปกเกล้า" width="300" height="300" decoding="async" />
        <span className="tp-brand-text">
          <b>QUEEN RAMBHAI BARNI · 120 / 100</b>
          <small>{ui(HOME_UI.brandSub)}</small>
        </span>
      </Link>
      <nav className="tp-nav" aria-label="main">
        {MAIN_NAV.map((n) => (
          <Link key={n.to} to={n.to} className={`tp-nav-item${n.on(pathname) ? ' is-on' : ''}`}>
            {ui(n.label)}
          </Link>
        ))}
      </nav>
      <div className="tp-actions">
        <SurveyLink />
        <GamesMenu />
        <Link to="/admin" className="tp-admin" title={ui(HOME_UI.nav.admin)} aria-label={ui(HOME_UI.nav.admin)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5Z" /></svg>
        </Link>
      </div>
    </header>
  );
}
