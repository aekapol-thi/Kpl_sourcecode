import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '@/services/api';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { GamesMenu } from '@/components/GamesMenu';
import { SurveyLink } from '@/components/SurveyLink';
import { HOME_UI, KPI_CONTACT } from '@/data/homeUi';
import { zoneTag, zoneTitleOf } from '@/utils/zoneCode';
import { DeveloperCredit } from '@/components/DeveloperCredit';
import type { ExhibitionSummary, HomeHistory, L3Text, Room } from '@/types';
import { DEFAULT_HISTORY } from '@/data/homeHistoryDefault';

const FEATURE_KEYS = ['tour', 'lang'] as const;
const FEATURE_ICONS: Record<(typeof FEATURE_KEYS)[number], string> = {
  tour: '🏛️',
  lang: '🌐',
};

const DUST = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  size: 2 + (i % 4),
  delay: `${(i * 1.7) % 12}s`,
  dur: `${14 + (i % 7) * 3}s`,
}));

/** สีของขั้นบันได: ไล่จากทอง (อดีต) ไปน้ำเงินอ่อน (ปัจจุบัน) */
function stepColor(i: number, n: number) {
  const a = [227, 184, 102];
  const b = [155, 217, 177];
  const k = n <= 1 ? 0 : i / (n - 1);
  return `rgb(${a.map((v, c) => Math.round(v + (b[c] - v) * k)).join(',')})`;
}

/** ตัวเลขที่นับขึ้นจาก 0 เมื่อปรากฏ */
function CountUp({ value }: { value: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 1100;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{n}</>;
}

/** ตราสัญลักษณ์วาระสำคัญ: 120 ปีพระราชสมภพ · 100 ปีสถาปนาพระบรมราชินี (วงแหวนที่เรืองแสงตามการ์ดที่เลือก) */
function CentenarySeal({ active }: { active: number }) {
  const ring = (i: number) => `hm-zone${active === i ? ' is-active' : ''}`;
  return (
    <svg className="hm-section-art" viewBox="0 0 560 360" role="img" aria-label="120 / 100">
      <g className={ring(0)}>
        <circle className="hm-art-line" cx="280" cy="170" r="150" fill="none" />
      </g>
      <g className={ring(1)}>
        <circle className="hm-art-line" cx="280" cy="170" r="122" fill="none" />
      </g>
      <g className={ring(2)}>
        <circle className="hm-art-line" cx="280" cy="170" r="94" fill="none" />
      </g>
      <path className="hm-art-line" d="M280 20 V320 M130 170 H430" opacity="0.25" />
      <text x="280" y="160" textAnchor="middle" fontSize="64" fontWeight="700" fill="#e18ca5">120</text>
      <text x="280" y="196" textAnchor="middle" fontSize="20" fill="#f1b5c7">YEARS · BIRTH</text>
      <text x="280" y="250" textAnchor="middle" fontSize="44" fontWeight="700" fill="#e1e6cb">100</text>
      <text x="280" y="276" textAnchor="middle" fontSize="16" fill="#f1cfe2">YEARS · QUEEN CONSORT</text>
    </svg>
  );
}

export function HomePage() {
  const { t, i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const pick = (v?: L3Text) => (v ? v[lang] || v.th : '');

  const [exhibitions, setExhibitions] = useState<ExhibitionSummary[]>([]);
  // ห้องจัดแสดงของแต่ละนิทรรศการ (ใช้ทำการ์ดโซนจัดแสดง)
  const [roomsBySlug, setRoomsBySlug] = useState<Record<string, Room[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [visitors, setVisitors] = useState<{ enabled: boolean; total: number } | null>(null);
  // เริ่มด้วยข้อความที่ฝังในหน้าเว็บ (แสดงทันที) แล้วใช้ฉบับจากเซิร์ฟเวอร์ถ้า Admin แก้ไขไว้
  const [history, setHistory] = useState<HomeHistory>(DEFAULT_HISTORY);
  const [zone, setZone] = useState(0);
  const zoneHold = useRef(false);
  const mainRef = useRef<HTMLElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // เซิร์ฟเวอร์บนโฮสต์ร่วมจะหยุดเมื่อว่างนาน แล้วใช้เวลาเริ่มใหม่ 10–20 วินาที (ช่วงนั้นตอบ 502)
    // จึงลองใหม่อัตโนมัติหลายครั้งก่อนแจ้งว่าเชื่อมต่อไม่ได้
    const load = (attempt: number) => {
      api
        .listExhibitions()
        .then((list) => {
          if (cancelled) return;
          setError(null);
          setExhibitions(list);
        })
        .catch((err) => {
          if (cancelled) return;
          // ระบบยังไม่ได้ติดตั้ง → พาไปหน้าติดตั้ง (โหลดเต็มหน้า ไม่ผ่าน React Router)
          if (err?.response?.data?.error?.code === 'NOT_INSTALLED') {
            window.location.assign('/install/');
            return;
          }
          if (attempt < 8) {
            timer = setTimeout(() => load(attempt + 1), 4000);
            return;
          }
          setError(t('errors.network'));
        });
    };
    load(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [i18n.language, t]);

  useEffect(() => {
    if (exhibitions.length === 0) return;
    let cancelled = false;
    Promise.all(
      exhibitions.map((ex) =>
        api
          .getExhibition(ex.slug)
          .then((full) => [ex.slug, [...(full.rooms ?? [])].sort((a, b) => a.display_order - b.display_order)] as const)
          .catch(() => [ex.slug, [] as Room[]] as const)
      )
    ).then((pairs) => {
      if (!cancelled) setRoomsBySlug(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [exhibitions, i18n.language]);

  useEffect(() => {
    api
      .getHomeHistory()
      .then(setHistory)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const load = () =>
      api
        .getVisitSummary()
        .then(setVisitors)
        .catch(() => undefined);
    void load();
    // การนับของหน้านี้ส่งไปพร้อมกัน — ดึงซ้ำอีกครั้งให้ตัวเลขรวมการเข้าชมครั้งนี้
    const id = setTimeout(() => void load(), 2000);
    return () => clearTimeout(id);
  }, []);

  // โซนในภาพตัดขวางหมุนไปทีละโซนอัตโนมัติ (หยุดเมื่อผู้ชมเอาเมาส์ชี้การ์ด)
  useEffect(() => {
    const id = setInterval(() => {
      if (!zoneHold.current) setZone((z) => (z + 1) % Math.max(1, Math.min(3, history.highlights.length)));
    }, 3800);
    return () => clearInterval(id);
  }, [history.highlights.length]);

  // เลื่อนหน้าแล้วค่อย ๆ ปรากฏ (ส่วนประวัติ/ไทม์ไลน์)
  useEffect(() => {
    const root = mainRef.current;
    if (!root || !history) return;
    const els = root.querySelectorAll<HTMLElement>('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-in');
            io.unobserve(e.target);
          }
        }
      },
      { root, threshold: 0.12 }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [history, i18n.language]);

  // ภาพลายเส้นด้านหลังขยับตามเมาส์เล็กน้อย (parallax)
  const onPointerMove = (e: React.PointerEvent) => {
    const bg = bgRef.current;
    if (!bg) return;
    const x = (e.clientX / window.innerWidth - 0.5) * 2;
    const y = (e.clientY / window.innerHeight - 0.5) * 2;
    bg.style.setProperty('--px', x.toFixed(3));
    bg.style.setProperty('--py', y.toFixed(3));
  };

  const primary = exhibitions[0];
  const others = exhibitions.slice(1);
  const ui = (v: L3Text) => v[lang] || v.th;
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const hallCount = Object.values(roomsBySlug).reduce((n, list) => n + list.length, 0);

  // ลิงก์จากหน้าย่อย (/?go=milestones) — เลื่อนไปยังส่วนที่ระบุเมื่อโหลดหน้าแรกเสร็จ
  const [params] = useSearchParams();
  const goTo = params.get('go');
  useEffect(() => {
    if (!goTo) return;
    const id = setTimeout(() => scrollTo(goTo), 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goTo, history]);

  return (
    <main className="home hm" ref={mainRef} onPointerMove={onPointerMove}>
      {/* พื้นหลัง: แสง + ลายไทย + ฝุ่นทองลอย */}
      <div className="hm-bg" ref={bgRef} aria-hidden="true">
        <div className="home-glow home-glow-1" />
        <div className="home-glow home-glow-2" />
        <div className="home-pattern" />
        {DUST.map((d, i) => (
          <span key={i} className="hm-dust" style={{ left: d.left, width: d.size, height: d.size, animationDelay: d.delay, animationDuration: d.dur }} />
        ))}
      </div>

      <header className="tp-header">
        <button type="button" className="tp-brand" onClick={() => scrollTo('top')} aria-label={ui(HOME_UI.nav.home)}>
          <span className="tp-brand-mark" aria-hidden="true">◆</span>
          <span className="tp-brand-text">
            <b>QUEEN RAMBHAI BARNI · 120 / 100</b>
            <small>{ui(HOME_UI.brandSub)}</small>
          </span>
        </button>

        <nav className="tp-nav" aria-label="main">
          <button type="button" className="tp-nav-item is-on" onClick={() => scrollTo('top')}>{ui(HOME_UI.nav.home)}</button>
          <Link to="/museum" className="tp-nav-item">{ui(HOME_UI.nav.museum)}</Link>
          <Link to="/news" className="tp-nav-item">{ui(HOME_UI.nav.news)}</Link>
          <button type="button" className="tp-nav-item" onClick={() => scrollTo('milestones')}>{ui(HOME_UI.nav.milestones)}</button>
        </nav>

        <div className="tp-actions">
          <SurveyLink />
          <GamesMenu />
          <LanguageSwitcher />
          <Link to="/admin" className="tp-admin" title={ui(HOME_UI.nav.admin)} aria-label={ui(HOME_UI.nav.admin)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5Z" /></svg>
          </Link>
        </div>
      </header>

      <div id="top" />

      {/* ── หัวหน้าเว็บ: แนะนำนิทรรศการ + ปุ่มเริ่มเข้าชม (อยู่บนสุด) ─────────────── */}
      <section className="hm-grid">
        {/* ── CONTENT ─────────────────────────────── */}
        <article className="hm-card hm-content hm-rise" style={{ animationDelay: '0.05s' }}>
          <span className="home-kicker hm-kicker">{t('app.kicker')}</span>
          <h1 className="hm-title">{t('app.title')}</h1>
          <p className="hm-subtitle">{t('app.subtitle')}</p>

          <div className="hm-features">
            {FEATURE_KEYS.map((key) => (
              <div className="hm-feature" key={key}>
                <span className="hm-feature-icon">{FEATURE_ICONS[key]}</span>
                <div>
                  <h3>{t(`home.features.${key}.title`)}</h3>
                  <p>{t(`home.features.${key}.desc`)}</p>
                </div>
              </div>
            ))}
          </div>

          {error && <p className="home-error">{error}</p>}
          {!error && exhibitions.length === 0 && <p className="hm-loading">{t('loading.assets')}</p>}

          {visitors?.enabled && (
            <div className="hm-stats tp-stats">
              <div className="hm-stat hm-stat-visitors" title={t('home.visitors')}>
                <strong><CountUp value={visitors.total} /></strong>
                <span>👥 {t('home.visitors')}</span>
              </div>
              <span className="tp-online"><i aria-hidden="true" /> {ui(HOME_UI.online)}</span>
            </div>
          )}
        </article>

        {/* ── AR / เข้าชมนิทรรศการ ──────────────────── */}
        <aside className="hm-card hm-ar hm-rise" style={{ animationDelay: '0.18s' }}>
          <div className="hm-ar-orb" aria-hidden="true">
            <span className="hm-ring hm-ring-1" />
            <span className="hm-ring hm-ring-2" />
            <span className="hm-ring hm-ring-3" />
            <svg viewBox="0 0 64 64" className="hm-cube">
              <path d="M32 6 L56 19 V45 L32 58 L8 45 V19 Z" />
              <path d="M8 19 L32 32 L56 19 M32 32 V58" />
            </svg>
          </div>
          <span className="hm-badge">{t('home.ar.badge')}</span>
          <h2>{t('home.ar.title')}</h2>
          <p>{t('home.ar.desc')}</p>
          {primary ? (
            <Link to={`/exhibition/${primary.slug}`} className="hm-cta">
              <span>{t('home.ar.cta')}</span>
              <b aria-hidden="true">→</b>
            </Link>
          ) : (
            <span className="hm-cta is-disabled">
              <span>{t('home.ar.cta')}</span>
            </span>
          )}
          {others.length > 0 && (
            <div className="hm-others">
              <small>{t('home.ar.others')}</small>
              {others.map((ex) => (
                <Link key={ex.id} to={`/exhibition/${ex.slug}`}>
                  {ex.title} →
                </Link>
              ))}
            </div>
          )}
        </aside>
      </section>

      {/* ── โซนจัดแสดงและไฮไลต์ (การ์ดห้องของทุกนิทรรศการ) ─────────────── */}
      <section className="tp-section" id="halls" data-reveal>
        <header className="tp-section-head">
          <div>
            <span className="tp-kicker">▣ {ui(HOME_UI.halls.kicker)}</span>
            <h2>{ui(HOME_UI.halls.title)}</h2>
            <p>{ui(HOME_UI.halls.desc)}</p>
          </div>
          {hallCount > 0 && (
            <span className="tp-count">
              {ui(HOME_UI.halls.total)} <b>{hallCount}</b>
            </span>
          )}
        </header>

        {exhibitions.map((ex) => {
          const list = roomsBySlug[ex.slug] ?? [];
          if (list.length === 0) return null;
          return (
            <div className="tp-ex" key={ex.id}>
              <h3 className="tp-ex-title">{ex.title}</h3>
              <div className="tp-photogrid">
                {list.map((room, i) => (
                  <Link
                    to={`/exhibition/${ex.slug}`}
                    className="tp-tile"
                    key={room.id}
                    aria-label={`${ui(HOME_UI.halls.zone)} ${zoneTag(room.name, i)} · ${zoneTitleOf(room.name)}`}
                  >
                    {room.thumbnail_url && (
                      <img
                        src={room.thumbnail_url}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    )}
                    <span className="tp-tile-shade" aria-hidden="true" />
                    <span className="tp-zone-tag">{ui(HOME_UI.halls.zone)} {zoneTag(room.name, i)}</span>
                    <span className="tp-tile-cap">
                      {room.description && <small>{room.description}</small>}
                      <strong>{zoneTitleOf(room.name)}</strong>
                      {typeof room.exhibit_count === 'number' && room.exhibit_count > 0 && (
                        <em>◈ {room.exhibit_count} {ui(HOME_UI.halls.boards)}</em>
                      )}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </section>

      {/* ── วาระสำคัญ เทิดพระเกียรติ ─────────────── */}
      {history && (
        <section className="hm-card hm-history" id="milestones" data-reveal>
          <header className="hm-history-head">
            <span className="hm-orn" aria-hidden="true">
              <i />◆ ❖ ◆<i />
            </span>
            <small>{t('home.history.kicker')}</small>
            <h2>{pick(history.title)}</h2>
            <blockquote className="hm-intro">{pick(history.intro)}</blockquote>
          </header>

          {history.highlights.length > 0 && (
            <div className="hm-building" data-reveal>
              <div className="hm-building-art">
                <CentenarySeal active={zone} />
                <span className="hm-building-cap">{t('home.history.spaces')}</span>
              </div>
              <div
                className="hm-spaces"
                onMouseEnter={() => (zoneHold.current = true)}
                onMouseLeave={() => (zoneHold.current = false)}
              >
                {history.highlights.map((h, i) => (
                  <button
                    type="button"
                    className={`hm-space${zone === i ? ' is-active' : ''}`}
                    key={i}
                    onMouseEnter={() => setZone(i)}
                    onFocus={() => setZone(i)}
                    onClick={() => setZone(i)}
                  >
                    <span className="hm-space-no">{String(i + 1).padStart(2, '0')}</span>
                    <span className="hm-space-icon">{h.icon}</span>
                    <span className="hm-space-body">
                      <h4>{pick(h.title)}</h4>
                      <p>{pick(h.text)}</p>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {history.timeline.length > 0 && (
            <>
              <h3 className="hm-sub">{t('home.history.timeline')}</h3>
              <ol className="hm-steps" style={{ ['--n' as string]: history.timeline.length }}>
                {history.timeline.map((it, i) => {
                  const big = it.year.th.match(/\d{4}/)?.[0];
                  const n = history.timeline.length;
                  return (
                    <li
                      key={i}
                      data-reveal
                      style={{ ['--i' as string]: i, ['--c' as string]: stepColor(i, n), transitionDelay: `${Math.min(i, 3) * 0.07}s` }}
                    >
                      <span className="hm-step-node" aria-hidden="true" />
                      <div className="hm-step-card">
                        {big && <span className="hm-step-big" aria-hidden="true">{big}</span>}
                        <div className="hm-step-head">
                          <span className="hm-step-no">{String(i + 1).padStart(2, '0')}</span>
                          <span className="hm-year">{pick(it.year)}</span>
                        </div>
                        <h4>{pick(it.title)}</h4>
                        <p>{pick(it.text)}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          )}

          {pick(history.source) && <p className="hm-source">{pick(history.source)}</p>}
        </section>
      )}

      {/* ── เกมประวัติศาสตร์ ─────────────── */}
      <section className="tp-solo" id="games" data-reveal>
        <article className="tp-panel tp-games">
          <span className="tp-kicker">🏆 {ui(HOME_UI.games.kicker)}</span>
          <h2>{ui(HOME_UI.games.title)}</h2>
          <p>{ui(HOME_UI.games.desc)}</p>
          <div className="tp-game-btns">
            <Link to="/game" className="tp-game-btn">🎴 {ui(HOME_UI.games.match)}</Link>
            <Link to="/quiz" className="tp-game-btn">❓ {ui(HOME_UI.games.quiz)}</Link>
          </div>
        </article>
      </section>

      <footer className="tp-footer">
        <div className="tp-foot-grid">
          <div>
            <b className="tp-foot-brand">◆ QUEEN RAMBHAI BARNI · 120 / 100</b>
            <p>{ui(HOME_UI.footer.about)}</p>
            {visitors?.enabled && (
              <span className="tp-foot-pill">
                {ui(HOME_UI.footer.visitors)}: <b>{visitors.total}</b>
              </span>
            )}
          </div>
          <div>
            <h5>{ui(HOME_UI.footer.exhibitions)}</h5>
            <ul>
              {exhibitions.map((ex) => (
                <li key={ex.id}>
                  <Link to={`/exhibition/${ex.slug}`}>{ex.title}</Link>
                </li>
              ))}
              <li><Link to="/game">{ui(HOME_UI.games.match)}</Link></li>
              <li><Link to="/quiz">{ui(HOME_UI.games.quiz)}</Link></li>
              <li><SurveyLink variant="text" /></li>
            </ul>
          </div>
          <div>
            <h5>{ui(HOME_UI.footer.contact)}</h5>
            <ul className="tp-contact">
              <li>{ui(HOME_UI.footer.address)}</li>
              <li>☎ {KPI_CONTACT.tel} · Fax {KPI_CONTACT.fax}</li>
              <li><a href={KPI_CONTACT.webUrl} target="_blank" rel="noopener noreferrer">{KPI_CONTACT.web}</a></li>
            </ul>
          </div>
        </div>
        <div className="tp-foot-bottom">
          <span className="tp-copy">
            <span>© 2569 / 2026 {ui(HOME_UI.footer.rights)}</span>
            <DeveloperCredit prefix={ui(HOME_UI.footer.creditPrefix)} />
          </span>
          <Link to="/admin">{t('nav.admin')}</Link>
        </div>
      </footer>

    </main>
  );
}
