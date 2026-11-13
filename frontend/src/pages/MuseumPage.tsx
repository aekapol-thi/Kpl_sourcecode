import { Link } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MUSEUM_INFO as M } from '@/data/museumInfo';
import { HOME_UI, KPI_CONTACT } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';

export function MuseumPage() {
  const { ui } = useLang();
  return (
    <main className="home hm sp-page">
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

        <div className="tp-section-head">
          <span className="tp-kicker">{ui(M.tech.kicker)}</span>
          <h2 className="sp-h1">{ui(M.tech.title)}</h2>
          <p>{ui(M.tech.desc)}</p>
        </div>
        <div className="sp-grid">
          {M.tech.items.map((it, i) => (
            <article className="tp-panel sp-card sp-tech" key={i}>
              <span className="sp-icon" aria-hidden="true">{it.icon}</span>
              <h3>{ui(it.title)}</h3>
              <p>{ui(it.text)}</p>
            </article>
          ))}
        </div>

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
      <SiteFooter />
    </main>
  );
}
