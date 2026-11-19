import { Link, NavLink } from 'react-router-dom';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { HOME_UI } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';

/** แถบเมนูหลักของเว็บไซต์: หน้าแรก · พิพิธภัณฑ์ · ข่าวสาร · วาระสำคัญ */
export function SiteHeader() {
  const { ui } = useLang();
  const cls = ({ isActive }: { isActive: boolean }) => `tp-nav-item${isActive ? ' is-on' : ''}`;
  return (
    <header className="tp-header">
      <Link to="/" className="tp-brand" aria-label={ui(HOME_UI.nav.home)}>
        <img className="tp-logo" src="/images/brand/king.png" alt="สถาบันพระปกเกล้า" width="300" height="300" decoding="async" />
        <span className="tp-brand-text">
          <b>QUEEN RAMBHAI BARNI · 120 / 100</b>
          <small>{ui(HOME_UI.brandSub)}</small>
        </span>
      </Link>
      <nav className="tp-nav" aria-label="main">
        <NavLink to="/" end className={cls}>{ui(HOME_UI.nav.home)}</NavLink>
        <NavLink to="/museum" className={cls}>{ui(HOME_UI.nav.museum)}</NavLink>
        <NavLink to="/news" className={cls}>{ui(HOME_UI.nav.news)}</NavLink>
      </nav>
      <div className="tp-actions">
        <LanguageSwitcher />
      </div>
    </header>
  );
}
