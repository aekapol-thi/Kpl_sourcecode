import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { api } from '@/services/api';
import { HOME_UI } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';
import type { ExhibitionSummary } from '@/types';

export function VirtualPage() {
  const { ui } = useLang();
  const [list, setList] = useState<ExhibitionSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // โฮสต์ร่วมอาจใช้เวลาเริ่มระบบใหม่ — ลองซ้ำก่อนแจ้งว่าเชื่อมต่อไม่ได้
    const load = (n: number) => {
      api
        .listExhibitions()
        .then((l) => {
          if (!cancelled) setList(l);
        })
        .catch(() => {
          if (cancelled) return;
          if (n < 4) timer = setTimeout(() => load(n + 1), 3000);
          else setFailed(true);
        });
    };
    load(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <main className="home hm sp-page">
      <SiteHeader />
      <section className="sp-wrap">
        <div className="tp-section-head">
          <span className="tp-kicker">{ui(HOME_UI.virtual.kicker)}</span>
          <h1 className="sp-h1">{ui(HOME_UI.virtual.title)}</h1>
          <p>{ui(HOME_UI.virtual.desc)}</p>
        </div>
        {failed && <p className="home-error">{ui(HOME_UI.virtual.error)}</p>}
        {!failed && !list && <p className="hm-loading">…</p>}
        {list?.length === 0 && <p>{ui(HOME_UI.virtual.empty)}</p>}
        <div className="sp-grid">
          {list?.map((ex) => (
            <article className="tp-panel sp-card" key={ex.id}>
              <h3>{ex.title}</h3>
              {ex.description && <p>{ex.description}</p>}
              <p className="sp-meta">
                {ex.room_count} {ui(HOME_UI.virtual.rooms)} · {ex.exhibit_count} {ui(HOME_UI.halls.boards)}
              </p>
              <Link to={`/exhibition/${ex.slug}`} className="tp-game-btn">🌐 {ui(HOME_UI.halls.enter)}</Link>
            </article>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
