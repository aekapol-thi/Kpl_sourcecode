import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BUILDING_UI, type MbData, type MbItem } from '@/data/buildingUi';
import { useLang } from '@/hooks/useLang';
import { addBase, withBase } from '@/utils/base';

/**
 * อาคารพิพิธภัณฑ์และพื้นที่โดยรอบ (เนื้อหาของสถาบันพระปกเกล้า — เดิมอยู่ที่ museumbuildingandsurroundingspace.com)
 * แสดงในหน้าพิพิธภัณฑ์พระปกเกล้า (/museum): BuildingStory (เล่าเรื่องอาคาร) · SurroundingsSection (วันวานรอบพิพิธภัณฑ์)
 * หน้าแรกมีการ์ด BuildingShowcase ลิงก์ไปสองส่วนนี้
 * ข้อมูลอยู่ใน /data/museum-building.json (ภาษาไทย) ภาพ /images/museum-building · วิดีโอ /videos/museum-building
 */

let cache: Promise<MbData> | null = null;
function useMbData() {
  const [data, setData] = useState<MbData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    cache ??= fetch(withBase('/data/museum-building.json')).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json().then((j) => addBase(j) as MbData);
    });
    cache.then(setData).catch(() => {
      cache = null;
      setFailed(true);
    });
  }, []);
  return { data, failed };
}

/** หน้าต่างอ่านเรื่องราว: ภาพหลัก + ภาพย่อ · ข้อความ · วิดีโอ (กดภาพเพื่อขยาย, Esc ปิด) */
function MbModal({ item, onClose }: { item: MbItem; onClose: () => void }) {
  const { ui } = useLang();
  const [pic, setPic] = useState(0);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (zoom ? setZoom(false) : onClose());
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [zoom, onClose]);
  const main = item.images[pic];
  const media = item.images.length > 0 || item.videos.length > 0;
  const hasText = item.text.some((p) => p.trim());
  // มีแต่ภาพ/วิดีโอ ไม่มีข้อความ → แสดงสื่อเต็มกว้าง ชื่อเรื่องเป็นแถบใต้สื่อ (ไม่มีแผงข้างว่าง)
  const layout = !media ? ' is-text' : hasText ? '' : ' is-media';
  return (
    <div className="mb-modal" role="dialog" aria-modal="true" aria-label={item.title} onClick={onClose}>
      <div className={`mb-sheet${layout}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="sr-x" onClick={onClose} aria-label={ui(BUILDING_UI.close)}>×</button>
        {media && (
          <div className="mb-media">
            {item.videos.map((v, i) => (
              // คลิกเปิดแล้วเล่นทันที (วิดีโอแรก) — ผู้ใช้กดเองจึงเล่นพร้อมเสียงได้
              <video key={v} src={v} controls preload="metadata" playsInline autoPlay={i === 0} />
            ))}
            {main && (
              <button type="button" className="mb-main" onClick={() => setZoom(true)}>
                <img src={main} alt={item.title} />
              </button>
            )}
            {item.images.length > 1 && (
              <div className="mb-thumbs">
                {item.images.map((src, i) => (
                  <button type="button" key={src} className={i === pic ? 'is-on' : ''} onClick={() => setPic(i)} aria-label={`${i + 1}`}>
                    <img src={src} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="mb-text">
          {item.year && <span className="mb-year">พ.ศ. {item.year}</span>}
          <h2>{item.title}</h2>
          {item.text.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
      {zoom && main && (
        <div className="sr-zoom" onClick={(e) => { e.stopPropagation(); setZoom(false); }}>
          <img src={main} alt={item.title} />
        </div>
      )}
    </div>
  );
}

function ItemCard({ item, onOpen, delay = 0, fallback }: { item: MbItem; onOpen: () => void; delay?: number; fallback?: string }) {
  const { ui } = useLang();
  return (
    <button type="button" className="mb-card rv" style={{ ['--d' as string]: `${Math.min(delay, 8) * 0.06}s` }} onClick={onOpen}>
      <span className="mb-card-img">
        {item.images[0] ? (
          <img src={item.images[0]} alt="" loading="lazy" decoding="async" />
        ) : (
          <>
            {fallback && (
              <img className="is-map" src={fallback} alt="" loading="lazy" decoding="async" style={{ objectPosition: `${(delay * 37) % 100}% ${(delay * 53) % 100}%` }} />
            )}
            <i aria-hidden="true">❖</i>
          </>
        )}
        {item.videos.length > 0 && <em className="mb-play">▶ {ui(BUILDING_UI.video)}</em>}
      </span>
      <span className="mb-card-body">
        <b>{item.title}</b>
        {item.text[0] && <span>{item.text[0]}</span>}
        <small>{ui(BUILDING_UI.readMore)} →</small>
      </span>
    </button>
  );
}

/**
 * ค่อย ๆ ปรากฏเมื่อเลื่อนมาถึง: ทุกองค์ประกอบที่มีคลาส .rv จะได้คลาส .is-in (หน่วงเวลาตาม --d)
 * ตรวจซ้ำเมื่อเนื้อหาเปลี่ยน (โหลดข้อมูลเสร็จ / เปลี่ยนโซน)
 */
function useReveal(dep: unknown) {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('.mb-page .rv:not(.is-in)');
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
      { threshold: 0.12 }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}

/** ประกายทองลอยขึ้นช้า ๆ บนภาพหัวหน้า */
const SPARKS = Array.from({ length: 16 }, (_, i) => ({ left: `${(i * 61 + 7) % 100}%`, delay: `${(i * 1.3) % 9}s`, dur: `${9 + (i % 5) * 2.2}s`, size: 2 + (i % 3) }));
function Sparks() {
  return (
    <span className="mb-sparks" aria-hidden="true">
      {SPARKS.map((s, i) => (
        <i key={i} style={{ left: s.left, animationDelay: s.delay, animationDuration: s.dur, width: s.size, height: s.size }} />
      ))}
    </span>
  );
}

/**
 * เล่าเรื่องอาคาร จากห้างฝรั่งสู่พิพิธภัณฑ์ (แสดงในหน้าพิพิธภัณฑ์พระปกเกล้า /museum):
 * ภาพโถงบันไดเต็มจอพร้อมหมุด · เส้นเวลากิจการนานมา · คุณค่าทางสถาปัตยกรรม
 */
export function BuildingStory() {
  const { ui } = useLang();
  const { data, failed } = useMbData();
  const [open, setOpen] = useState<MbItem | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const b = data?.building;
  useReveal(b);

  const pins = b
    ? [
        { x: '18%', y: '62%', icon: '1', label: BUILDING_UI.pinTimeline, act: () => go('mb-timeline') },
        { x: '50%', y: '80%', icon: '▶', label: BUILDING_UI.pinHistory, act: () => setOpen({ title: ui(BUILDING_UI.pinHistory), text: [], images: [], videos: [b.video] }) },
        { x: '82%', y: '62%', icon: '2', label: BUILDING_UI.pinArch, act: () => go('mb-arch') },
      ]
    : [];

  return (
    <>
      {failed && <p className="home-error">{ui(BUILDING_UI.error)}</p>}
      {!failed && !b && <p className="hm-loading">{ui(BUILDING_UI.loading)}</p>}
      {b && (
        <>
          {/* ภาพโถงบันไดในอาคารเต็มความกว้าง ซูมช้า ๆ + หัวเรื่องทอง + หมุด 3 จุด */}
          <section className="mb-hero" id="building">
            <span className="mb-hero-img" style={{ backgroundImage: `url(${b.hero})` }} aria-hidden="true" />
            <span className="mb-hero-shade" aria-hidden="true" />
            <Sparks />
            <div className="mb-hero-copy">
              <span className="mb-kicker">{ui(BUILDING_UI.buildingKicker)}</span>
              <h1 className="mb-gold">{ui(BUILDING_UI.buildingTitle)}</h1>
              <span className="mb-rule" aria-hidden="true">
                <i />◆<i />
              </span>
              <p>{ui(BUILDING_UI.buildingLead)}</p>
            </div>
            {pins.map((p, i) => (
              <button type="button" key={i} className="mb-pin" style={{ left: p.x, top: p.y, ['--d' as string]: `${0.6 + i * 0.25}s` }} onClick={p.act}>
                <i aria-hidden="true">{p.icon}</i>
                <span>{ui(p.label)}</span>
              </button>
            ))}
            <span className="mb-scroll" aria-hidden="true" />
          </section>

          <section className="tp-section mb-timeline" id="mb-timeline">
            <header className="tp-section-head rv">
              <div>
                <span className="tp-kicker">✦ 2455 – 2545</span>
                <h2>{ui(BUILDING_UI.timelineTitle)}</h2>
              </div>
            </header>
            <ol className="mb-eras">
              {b.eras.map((e, i) => (
                <li key={e.year} className="rv" style={{ ['--d' as string]: `${i * 0.1}s` }}>
                  <b>{e.year}</b>
                  <span>{e.title}</span>
                </li>
              ))}
            </ol>
            <ol className="mb-steps">
              {b.timeline.map((it, i) => (
                <li key={i} className="rv">
                  <span className="mb-dot" aria-hidden="true" />
                  <button type="button" className="mb-step" onClick={() => setOpen(it)}>
                    <b className="mb-step-year" data-year={it.year ?? ''}>
                      {it.title}
                    </b>
                    {it.text[0] && <span className="mb-step-text">{it.text[0]}</span>}
                    {(it.images.length > 0 || it.videos.length > 0) && (
                      <span className="mb-step-media">
                        {it.images.slice(0, 3).map((src) => (
                          <img key={src} src={src} alt="" loading="lazy" />
                        ))}
                        {it.videos.length > 0 && <em className="mb-play">▶ {ui(BUILDING_UI.video)}</em>}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ol>
            <div className="mb-film-wrap rv">
              <button type="button" className="mb-film" onClick={() => setOpen({ title: ui(BUILDING_UI.watchFull), text: [], images: [], videos: [b.timelineVideo] })}>
                <i aria-hidden="true">▶</i> {ui(BUILDING_UI.watchFull)}
              </button>
            </div>
          </section>

          <section className="tp-section" id="mb-arch">
            <header className="tp-section-head rv">
              <div>
                <span className="tp-kicker">✦ NEO-CLASSICAL</span>
                <h2>{ui(BUILDING_UI.archTitle)}</h2>
                {b.architectureIntro && <p>{b.architectureIntro}</p>}
              </div>
            </header>
            <div className="mb-grid">
              {b.architecture.map((it, i) => (
                <ItemCard key={i} item={it} delay={i} fallback={b.hero} onOpen={() => setOpen(it)} />
              ))}
            </div>
          </section>
        </>
      )}
      {open && <MbModal item={open} onClose={close} />}
    </>
  );
}

/** วันวานรอบพิพิธภัณฑ์ (แสดงในหน้าพิพิธภัณฑ์พระปกเกล้า /museum): แผนที่ภาพวาด 3 โซน · การ์ดสถานที่ */
export function SurroundingsSection() {
  const { ui } = useLang();
  const { data, failed } = useMbData();
  const [zone, setZone] = useState(0);
  const [open, setOpen] = useState<MbItem | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const zones = data?.surroundings.zones ?? [];
  const z = zones[zone];
  useReveal(`${!!data}-${zone}`);

  return (
    <div id="surroundings">
      {failed && <p className="home-error">{ui(BUILDING_UI.error)}</p>}
      {!failed && !data && <p className="hm-loading">{ui(BUILDING_UI.loading)}</p>}
      {z && (
        <>
          {/* แผนที่ภาพวาดเต็มความกว้าง เลื่อนช้า ๆ — เปลี่ยนโซนแล้วจางเข้า */}
          <section className="mb-hero mb-hero-map" key={z.key}>
            <span className="mb-hero-img mb-pan" style={{ backgroundImage: `url(${z.map})` }} aria-hidden="true" />
            <span className="mb-hero-shade" aria-hidden="true" />
            <Sparks />
            <div className="mb-hero-copy">
              <span className="mb-kicker">{ui(BUILDING_UI.surKicker)}</span>
              <h2 className="mb-gold">{z.title}</h2>
              <span className="mb-rule" aria-hidden="true">
                <i />◆<i />
              </span>
              <p>{z.lead}</p>
              <span className="mb-count">
                <b>{z.items.length}</b> {ui(BUILDING_UI.places)}
              </span>
            </div>
          </section>
          <div className="mb-tabs" role="tablist">
            {zones.map((zz, i) => (
              <button type="button" role="tab" aria-selected={i === zone} key={zz.key} className={i === zone ? 'is-on' : ''} onClick={() => setZone(i)}>
                <b>{i + 1}</b> {zz.title}
              </button>
            ))}
          </div>
          <section className="tp-section" key={`grid-${z.key}`}>
            <div className="mb-grid">
              {z.items.map((it, i) => (
                <ItemCard key={`${z.key}-${i}`} item={it} delay={i} fallback={z.map} onOpen={() => setOpen(it)} />
              ))}
            </div>
          </section>
        </>
      )}
      {open && <MbModal item={open} onClose={close} />}
    </div>
  );
}

/** หน้าแรก: การ์ดเข้าหมวดอาคารพิพิธภัณฑ์และพื้นที่โดยรอบ */
export function BuildingShowcase() {
  const { ui } = useLang();
  const { data } = useMbData();
  const cards = [
    { to: '/museum?go=building', kicker: BUILDING_UI.buildingKicker, title: BUILDING_UI.buildingTitle, img: data?.building.hero },
    { to: '/museum?go=surroundings', kicker: BUILDING_UI.surKicker, title: BUILDING_UI.surTitle, img: data?.surroundings.zones[2]?.map },
  ];
  return (
    <section className="tp-section ss-section" id="museum-building">
      <header className="tp-section-head">
        <div>
          <span className="tp-kicker">⌂ {ui(BUILDING_UI.homeKicker)}</span>
          <h2>{ui(BUILDING_UI.homeTitle)}</h2>
          <p>{ui(BUILDING_UI.homeDesc)}</p>
        </div>
      </header>
      <div className="mb-home-grid">
        {cards.map((c) => (
          <Link key={c.to} to={c.to} className="mb-home-card">
            {c.img && <span className="mb-home-img" style={{ backgroundImage: `url(${c.img})` }} aria-hidden="true" />}
            <span className="mb-home-copy">
              <small>{ui(c.kicker)}</small>
              <b>{ui(c.title)}</b>
              <em className="ss-cta">{ui(BUILDING_UI.enter)} →</em>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
