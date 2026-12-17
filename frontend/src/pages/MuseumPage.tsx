import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MUSEUM_INFO as M } from '@/data/museumInfo';
import { HOME_UI, KPI_CONTACT } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';
import { BUILDING_UI } from '@/data/buildingUi';
import { BuildingStory, SurroundingsSection } from '@/pages/MuseumBuildingPages';

/**
 * หน้าพิพิธภัณฑ์พระปกเกล้า: ข้อมูลพิพิธภัณฑ์ → เล่าเรื่องอาคาร (ภาพโถงมีหมุด · กิจการนานมา · คุณค่าทางสถาปัตยกรรม)
 * → วันวานรอบพิพิธภัณฑ์ (แผนที่ 3 โซน) → บริการ · การเข้าชม
 * ลิงก์ /museum?go=building หรือ ?go=surroundings เลื่อนไปที่ส่วนนั้น
 */
export function MuseumPage() {
  const { ui } = useLang();
  const [params] = useSearchParams();
  const goTo = params.get('go');
  useEffect(() => {
    if (!goTo) return;
    let tries = 0;
    const id = setInterval(() => {
      const el = document.getElementById(goTo);
      if (el || ++tries > 20) {
        clearInterval(id);
        setTimeout(() => el?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
      }
    }, 300);
    return () => clearInterval(id);
  }, [goTo]);

  return (
    <main className="home hm sp-page mb-page">
      <SiteHeader />
      <section className="sp-wrap">
        <article className="tp-panel sp-hero">
          <span className="tp-kicker">{ui(M.kicker)}</span>
          <h1>{ui(M.title)}</h1>
          <p>{ui(M.intro)}</p>
          <Link to="/virtual" className="tp-game-btn">🌐 {ui(M.cta)}</Link>
        </article>

        <div className="sp-grid">
          {M.sections.map((s, i) => (
            <article className="tp-panel sp-card" key={i}>
              <span className="sp-icon" aria-hidden="true">{s.icon}</span>
              <h3>{ui(s.title)}</h3>
              <p>{ui(s.text)}</p>
            </article>
          ))}
        </div>
      </section>

      {/* เล่าเรื่องอาคาร จากห้างฝรั่งสู่พิพิธภัณฑ์ · วันวานรอบพิพิธภัณฑ์ (เนื้อหาของสถาบันพระปกเกล้า) */}
      <BuildingStory />
      <SurroundingsSection />

      <section className="sp-wrap">
        <article className="tp-panel sp-services">
          <h2>{ui(M.services.title)}</h2>
          <p>{ui(M.services.lead)}</p>
          <ul className="sp-chips">
            {M.services.items.map((it, i) => (
              <li key={i}><span aria-hidden="true">{it.icon}</span> {ui(it.text)}</li>
            ))}
          </ul>
          <a href={KPI_CONTACT.webUrl} target="_blank" rel="noopener noreferrer" className="sp-more">{ui(M.services.link)} →</a>
        </article>

        <article className="tp-panel sp-visit">
          <h2>{ui(M.visit.title)}</h2>
          <dl>
            <dt>{ui(M.visit.address)}</dt>
            <dd>{ui(HOME_UI.footer.address)}</dd>
            <dt>{ui(M.visit.hours)}</dt>
            <dd>{ui(M.visit.hoursValue)}</dd>
            <dt>{ui(M.visit.contact)}</dt>
            <dd>
              ☎ {KPI_CONTACT.tel} · Fax {KPI_CONTACT.fax} ·{' '}
              <a href={KPI_CONTACT.webUrl} target="_blank" rel="noopener noreferrer">{KPI_CONTACT.web}</a>
            </dd>
          </dl>
        </article>
      </section>
      <p className="mb-source">{ui(BUILDING_UI.source)}</p>
      <SiteFooter />
    </main>
  );
}
