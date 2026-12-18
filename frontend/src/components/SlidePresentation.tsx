import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import { withBase } from '@/utils/base';
import decks from '@/data/slides.json';
import lotusA from '@/assets/slides/fl-lotus-a.jpg';
import lotusB from '@/assets/slides/fl-lotus-b.jpg';
import orchidPink from '@/assets/slides/fl-orchid-pink.jpg';
import orchidA from '@/assets/slides/fl-orchid-purple-a.jpg';
import orchidB from '@/assets/slides/fl-orchid-purple-b.jpg';

type Lang = 'th' | 'en' | 'zh';
type L<T = string> = Record<Lang, T>;
interface Slide {
  section: L;
  title: L;
  body: L<string[]>;
  images: { src: string | L; caption?: L }[]; // src แยกภาษาได้ (บอร์ดไทย/อังกฤษ)
  videos?: { id?: string; file?: string; start: number; end: number; label: L }[]; // file = ไฟล์ MP4 ที่ตัดแล้วในเว็บ (ใช้แทน YouTube)
  years?: { year: L; text: L }[];
}
const DECKS = decks as unknown as Record<string, { title: L; slides: Slide[] }>;
const FLOWERS: Record<string, [string, string, string]> = {
  'zone-1-100-years': [lotusA, orchidPink, lotusB],
  'zone-2-unesco': [orchidA, orchidB, orchidA],
};
type Page = { type: 'cover' } | { type: 'chapter'; k: number; name: string } | { type: 'slide'; slide: Slide; no: number };

/** ลำดับหน้า: ปก → (หน้าคั่นโซน → สไลด์ของโซนนั้น) ... */
function buildPages(slides: Slide[], lang: Lang): Page[] {
  const pages: Page[] = [{ type: 'cover' }];
  let section = '';
  let k = 0;
  slides.forEach((slide, i) => {
    if (slide.section[lang] !== section) {
      section = slide.section[lang];
      pages.push({ type: 'chapter', k: ++k, name: section });
    }
    pages.push({ type: 'slide', slide, no: i + 1 });
  });
  return pages;
}
declare const __BUILD_ID__: string;
// ต่อรหัสรุ่นท้ายที่อยู่รูป: อัปโหลดรุ่นใหม่แล้วเบราว์เซอร์ไม่ใช้รูปเก่า/รูปเสียที่ค้างในแคช
const srcOf = (src: string | L, lang: Lang) => `${withBase(typeof src === 'string' ? src : src[lang])}?v=${__BUILD_ID__}`;

const RETRY_MAX = 3;
/** รูปโหลดไม่ขึ้น (เน็ตสะดุด · อัปโหลดยังไม่เสร็จ · แคชเสีย) → ขอใหม่ด้วยที่อยู่ที่ไม่ซ้ำกับแคชเดิม เว้นระยะนานขึ้นทุกครั้ง */
function retryImage(e: SyntheticEvent) {
  const img = e.target as HTMLImageElement;
  if (img.tagName !== 'IMG') return;
  const src = img.getAttribute('src') ?? '';
  if (!src.includes('?v=')) return; // เฉพาะรูปในสไลด์
  const url = src.replace(/&retry=.*$/, '');
  const n = img.dataset.retryFor === url ? Number(img.dataset.retry) + 1 : 1;
  if (!url || n > RETRY_MAX) return;
  img.dataset.retryFor = url;
  img.dataset.retry = String(n);
  setTimeout(() => {
    if (img.getAttribute('src')?.startsWith(url)) img.src = `${url}&retry=${Date.now()}`;
  }, (n - 1) * 2000 + 300);
}
/** เวลาต่อหน้าเมื่อเล่นอัตโนมัติ (มิลลิวินาที): ปกสั้น หน้าเนื้อหายาวอยู่นานกว่า */
function pageMs(page: Page | undefined, lang: Lang): number {
  if (!page || page.type === 'cover') return 4000;
  if (page.type === 'chapter') return 5000;
  return page.slide.body[lang].join('').length > 500 ? 15000 : 10000;
}

const UI = {
  open: { th: 'ชมการนำเสนอ', en: 'View presentation', zh: '观看演示' },
  close: { th: 'ปิดการนำเสนอ', en: 'Close presentation', zh: '关闭演示' },
  prev: { th: 'ก่อนหน้า', en: 'Previous', zh: '上一页' },
  next: { th: 'ถัดไป', en: 'Next', zh: '下一页' },
  done: { th: 'จบการนำเสนอ', en: 'Finish', zh: '结束' },
  back: { th: 'กลับไปที่ภาพ', en: 'Back to pictures', zh: '返回图片' },
  expand: { th: 'แตะเพื่อขยาย', en: 'Tap to enlarge', zh: '点击放大' },
  start: { th: 'เริ่มชมนิทรรศการ', en: 'Start the exhibition', zh: '开始观展' },
  play: { th: 'เล่นอัตโนมัติ', en: 'Auto play', zh: '自动播放' },
  pause: { th: 'หยุดเล่น', en: 'Pause', zh: '暂停' },
  digital: { th: 'นิทรรศการดิจิทัล', en: 'Digital exhibition', zh: '数字展览' },
};

/** การนำเสนอแบบสไลด์ของโซนนิทรรศการ: เปิดเองเมื่อผู้ชมเข้าโซน ปิดแล้วกดปุ่มเปิดใหม่ได้ */
export function SlidePresentation({ doorSlug, onClose }: { doorSlug?: string | null; onClose?: () => void }) {
  const { i18n } = useTranslation();
  const lang = (i18n.language?.split('-')[0] ?? 'th') as Lang;
  const ui = (k: keyof typeof UI) => UI[k][lang] ?? UI[k].th;
  const roomSlug = useAppSelector((s) => s.exhibition.exhibition?.rooms.find((r) => r.id === s.exhibition.currentRoomId)?.slug);
  const slug = doorSlug ?? roomSlug; // คลิกประตูหน้าโซน = ดูสไลด์ของโซนนั้นได้จากห้องหลัก
  const deck = slug ? DECKS[slug] : undefined;
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [picture, setPicture] = useState(0);
  const [video, setVideo] = useState<number | null>(null);
  const [year, setYear] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [big, setBig] = useState(false);
  const [playing, setPlaying] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  // เข้าโซนที่มีการนำเสนอ → เปิดตั้งแต่สไลด์แรก · ออกจากโซน → ปิด
  useEffect(() => {
    setIndex(0);
    setPlaying(true); // เปิดแล้วเล่นอัตโนมัติเลย (กดเลื่อนเองเมื่อไรก็หยุด)
    setOpen(Boolean(slug && DECKS[slug]));
  }, [slug]);

  useEffect(() => {
    setPicture(0);
    setYear(0);
    setZoom(false);
    setBig(false);
    textRef.current?.scrollTo({ top: 0 });
  }, [index, slug]);

  const close = useCallback(() => {
    setOpen(false);
    onClose?.();
  }, [onClose]);

  const pages = deck ? buildPages(deck.slides, lang) : [];
  const total = pages.length;
  const go = useCallback((d: number) => setIndex((i) => Math.min(total - 1, Math.max(0, i + d))), [total]);

  const current = pages[Math.min(index, total - 1)];
  const clips = current?.type === 'slide' ? current.slide.videos ?? [] : [];
  // หน้าที่มีวิดีโอ: เล่นวิดีโอก่อนเป็นอันดับแรก (แทนภาพ) แล้วเล่นคลิปถัดไป จากนั้นจึงไปหน้าถัดไป
  useEffect(() => {
    setVideo(clips.length ? 0 : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, slug, total]);
  const clipOn = video !== null && clips[video] ? clips[video] : null;
  const duration = clipOn ? (clipOn.end - clipOn.start + 2) * 1000 : pageMs(current, lang);
  const images = current?.type === 'slide' ? current.slide.images.length : 0;
  const running = open && playing && !zoom;
  const [scrolled, setScrolled] = useState(0); // เลื่อนอ่านข้อความ → เริ่มจับเวลาหน้านั้นใหม่
  const picked = useRef(false); // ผู้ชมเลือกภาพเอง → หน้านั้นไม่สลับภาพให้
  useEffect(() => {
    picked.current = false;
  }, [index, slug]);

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => {
      if (video !== null && video < clips.length - 1) setVideo(video + 1);
      else if (index >= total - 1) setPlaying(false);
      else go(1);
    }, duration);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, index, total, go, duration, scrolled, video]);

  // หน้าที่มีหลายภาพ: ระหว่างเล่นอัตโนมัติสลับภาพให้ดูด้วย (ภาพละอย่างน้อย 2.5 วินาที)
  useEffect(() => {
    const count = Math.min(images, Math.floor(duration / 2500));
    if (!running || clipOn || count < 2) return;
    const id = setInterval(() => {
      if (!picked.current) setPicture((i) => (i + 1) % images);
    }, duration / count);
    return () => clearInterval(id);
  }, [running, index, images, duration]);

  // ขณะเปิดสไลด์: ลูกศรเลื่อนสไลด์ · Esc ปิด · ปุ่มเดินไม่ส่งต่อไปยังฉาก 3 มิติ
  useEffect(() => {
    if (!open || !deck) return;
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (zoom) setZoom(false);
        else close();
      }
      else if (e.code === 'ArrowRight' || e.code === 'PageDown') go(1);
      else if (e.code === 'ArrowLeft' || e.code === 'PageUp') go(-1);
      if (/^(Key[WASDQE]|Arrow|Escape|Page)/.test(e.code)) e.stopPropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [open, deck, go, zoom, close]);

  if (!deck) return null;
  if (!open) {
    return (
      <button type="button" className="slide-open" onClick={() => {
        setOpen(true);
        setPlaying(true);
      }}>
        <span aria-hidden="true">📽</span> {ui('open')}
      </button>
    );
  }

  const page = pages[Math.min(index, total - 1)];
  const slide = page.type === 'slide' ? page.slide : null;
  const image = slide?.images[Math.min(picture, slide.images.length - 1)];
  const clip = video === null ? null : slide?.videos?.[video];
  const last = index === total - 1;
  const chapters = pages.flatMap((pg, at) => (pg.type === 'chapter' ? [{ name: pg.name, at }] : []));
  const flowers = FLOWERS[slug ?? ''] ?? FLOWERS['zone-1-100-years'];
  const covers = [deck.slides[0], deck.slides[Math.floor(deck.slides.length / 2)], deck.slides[deck.slides.length - 1]].map((s) => s.images.find((im) => typeof im.src === 'string') ?? s.images[0]);

  return (
    <div
      className="slides"
      role="dialog"
      aria-modal="true"
      aria-label={deck.title[lang]}
      onErrorCapture={retryImage}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - (touchX.current ?? e.changedTouches[0].clientX);
        if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
      }}
    >
      {flowers.map((src, i) => (
        <img key={`${index}-${i}`} className={`slides-flower f${i + 1}`} src={src} alt="" aria-hidden="true" />
      ))}

      <header className="slides-head">
        <strong>{deck.title[lang]}</strong>
        <button type="button" className="slides-x" onClick={close} aria-label={ui('close')} title={ui('close')}>
          ✕
        </button>
      </header>

      {page.type === 'chapter' ? (
        <div className="slides-chapter" key={index}>
          <div className="slides-bignum" aria-hidden="true">{String(page.k).padStart(2, '0')}</div>
          <small>{page.name.includes('·') ? page.name.split('·')[0].trim() : deck.title[lang]}</small>
          <h2>{page.name.replace(/^[^·]*·\s*/, '')}</h2>
          <span className="slides-rule" aria-hidden="true" />
          <div className="slides-topics">
            {pages.slice(index + 1).map((pg, i) =>
              pg.type === 'slide' && pg.slide.section[lang] === page.name ? (
                <button key={pg.no} type="button" onClick={() => setIndex(index + 1 + i)}>
                  {pg.slide.images[0] && <img src={srcOf(pg.slide.images[0].src, lang)} alt="" />}
                  <span>{pg.slide.title[lang]}</span>
                </button>
              ) : null
            )}
          </div>
        </div>
      ) : !slide ? (
        <div className="slides-cover" key="cover">
          <div className="slides-fan">
            {covers.map((im, i) => im && <img key={i} src={srcOf(im.src, lang)} alt="" />)}
          </div>
          <small>{ui('digital')}</small>
          <h2>{deck.title[lang]}</h2>
          <span className="slides-rule" aria-hidden="true" />
          <div className="slides-chips">
            {chapters.map((c) => (
              <button key={c.name} type="button" onClick={() => setIndex(c.at)}>
                {c.name}
              </button>
            ))}
          </div>
          <button type="button" className="slides-start" onClick={() => go(1)}>
            {ui('start')} →
          </button>
        </div>
      ) : (
        <div className="slides-body" key={index}>
          <figure className="slides-media">
            <div className="slides-stage">
              {clip && clip.file ? (
                <video
                  key={`${index}-${video}`}
                  className="slides-clip"
                  src={withBase(clip.file)}
                  autoPlay
                  controls
                  playsInline
                  preload="auto"
                  aria-label={clip.label[lang]}
                />
              ) : clip ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${clip.id}?start=${clip.start}&end=${clip.end}&autoplay=1&rel=0`}
                  title={slide.title[lang]}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              ) : (
                image && (
                  <button type="button" className="slides-frame" onClick={() => setZoom(true)} aria-label={ui('expand')}>
                    <img src={srcOf(image.src, lang)} alt={image.caption?.[lang] ?? slide.title[lang]} />
                    <span>⤢ {ui('expand')}</span>
                  </button>
                )
              )}
            </div>
            {!clip && image?.caption && <figcaption>{image.caption[lang]}</figcaption>}
            <div className="slides-thumbs">
              {slide.images.length > 1 &&
                slide.images.map((im, i) => (
                  <button
                    key={i}
                    type="button"
                    className={!clip && i === picture ? 'is-on' : ''}
                    onClick={() => {
                      picked.current = true;
                      setPicture(i);
                      setVideo(null);
                    }}
                    aria-label={`${i + 1}`}
                  >
                    <img src={srcOf(im.src, lang)} alt="" loading="lazy" />
                  </button>
                ))}
              {slide.videos?.map((v, i) => (
                <button key={v.start} type="button" className={video === i ? 'slides-vid is-on' : 'slides-vid'} onClick={() => setVideo(i)}>
                  ▶ {v.label[lang]}
                </button>
              ))}
              {clip && (
                <button type="button" className="slides-vid" onClick={() => setVideo(null)}>
                  🖼 {ui('back')}
                </button>
              )}
            </div>
          </figure>

          <div className="slides-text" ref={textRef} onWheel={() => setScrolled((n) => n + 1)} onTouchMove={() => setScrolled((n) => n + 1)}>
            <span className="slides-tag">{slide.section[lang]}</span>
            <div className="slides-title">
              <span className="slides-num" aria-hidden="true">{String(page.type === 'slide' ? page.no : 0).padStart(2, '0')}</span>
              <h2>{slide.title[lang]}</h2>
            </div>
            <span className="slides-rule" aria-hidden="true" />
            {slide.body[lang].map((t, i) => (
              <p key={i} className={/^[（(](ถาม|ตอบ|Question|Answer|问|答)[）)]/.test(t) ? 'is-vow' : undefined}>
                {t}
              </p>
            ))}
            {slide.years && (
              <>
                <div className="slides-years">
                  {slide.years.map((yr, i) => (
                    <button key={i} type="button" className={i === year ? 'is-on' : ''} onClick={() => setYear(i)}>
                      {yr.year[lang]}
                    </button>
                  ))}
                </div>
                <div className="slides-yearcard">
                  <b>{slide.years[year]?.year[lang]}</b>
                  <span>{slide.years[year]?.text[lang]}</span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <footer className="slides-nav">
        <button type="button" className="slides-round" onClick={() => go(-1)} disabled={index === 0} aria-label={ui('prev')} title={ui('prev')}>
          ←
        </button>
        <button type="button" className="slides-round" onClick={() => setPlaying((v) => !v)} aria-label={ui(playing ? 'pause' : 'play')} title={ui(playing ? 'pause' : 'play')}>
          {playing ? '❚❚' : '▶'}
        </button>
        <div className="slides-bar">
          {Array.from({ length: total }, (_, i) => (
            <button key={i} type="button" className={i <= index ? 'is-on' : ''} onClick={() => setIndex(i)} aria-label={`${i + 1}`}>
              {i === index && running && <i key={`${index}-${scrolled}`} style={{ animationDuration: `${duration}ms` }} />}
            </button>
          ))}
        </div>
        <span className="slides-count">
          {String(index + 1).padStart(2, '0')} / {total}
        </span>
        <button type="button" className="slides-round" onClick={() => (last ? close() : go(1))} aria-label={ui(last ? 'done' : 'next')} title={ui(last ? 'done' : 'next')}>
          {last ? '✓' : '→'}
        </button>
      </footer>

      {zoom && image && (
        <div
          className={big ? 'slides-zoom is-big' : 'slides-zoom'}
          onClick={(e) => e.target === e.currentTarget && setZoom(false)}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          {/* แตะภาพ: ขยายเต็มความกว้างเพื่ออ่านข้อความบนบอร์ด (เลื่อนดูได้) · แตะอีกครั้งย่อ */}
          <img src={srcOf(image.src, lang)} alt={image.caption?.[lang] ?? ''} onClick={() => setBig((v) => !v)} />
          {image.caption && !big && <span>{image.caption[lang]}</span>}
          <button type="button" className="slides-zoom-x" onClick={() => setZoom(false)} aria-label={ui('close')}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
