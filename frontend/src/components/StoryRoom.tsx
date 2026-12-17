import { useCallback, useEffect, useState } from 'react';
import { STORY_UI } from '@/data/storyUi';
import { useLang } from '@/hooks/useLang';
import type { Exhibit } from '@/types';

interface Props {
  boards: Exhibit[];
  theme: 'hall' | 'garden';
}

/**
 * ภาพห้องจัดแสดง (วาดด้วย CSS ให้เข้ากับห้อง 3 มิติ: ผนังม่วงขอบทอง พื้นไม้/หิน) ตั้งบอร์ดจริงเรียงกัน
 * แต่ละบอร์ดมีหมุดเลขลำดับ + ชื่อหัวข้อ — กดหมุดหรือบอร์ดเพื่อเปิดอ่านเนื้อหาเต็ม (ภาพบอร์ดขยายได้)
 * จอแคบ: เลื่อนห้องซ้าย-ขวาได้ (บอร์ดไม่ถูกบีบจนอ่านไม่ออก)
 */
export function StoryRoom({ boards, theme }: Props) {
  const { ui } = useLang();
  const [open, setOpen] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);

  const close = useCallback(() => {
    setOpen(null);
    setZoom(false);
  }, []);
  const step = useCallback(
    (d: number) => {
      setZoom(false);
      setOpen((i) => (i === null ? i : (i + d + boards.length) % boards.length));
    },
    [boards.length]
  );

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (zoom ? setZoom(false) : close());
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, zoom, close, step]);

  const cur = open !== null ? boards[open] : null;

  return (
    <>
      <div className="sr-scroll">
        <div className={`sr-scene sr-${theme}`} style={{ ['--n' as string]: boards.length }}>
          <div className="sr-wall" aria-hidden="true">
            <span className="sr-trim" />
            <span className="sr-light sr-light-1" />
            <span className="sr-light sr-light-2" />
            <span className="sr-light sr-light-3" />
          </div>
          <div className="sr-floor" aria-hidden="true" />
          {theme === 'garden' && <div className="sr-pond" aria-hidden="true" />}
          <div className="sr-row">
            {boards.map((b, i) => (
              <button type="button" className="sr-board" key={b.id} onClick={() => setOpen(i)} aria-label={b.title}>
                <span className="sr-pin">
                  <b>{i + 1}</b>
                  <em>{b.title}</em>
                </span>
                <span className="sr-frame">
                  {b.image_urls?.[0] && <img src={b.image_urls[0]} alt="" loading="lazy" decoding="async" />}
                </span>
                <span className="sr-stand" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="sr-hint">
        <span className="sr-hint-wide">{ui(STORY_UI.pinHint)}</span>
        <span className="sr-hint-narrow">{ui(STORY_UI.swipeHint)}</span>
      </p>

      {cur && (
        <div className="sr-modal" role="dialog" aria-modal="true" aria-label={cur.title} onClick={close}>
          <div className="sr-sheet" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="sr-x" onClick={close} aria-label={ui(STORY_UI.close)}>×</button>
            <figure className="sr-fig">
              {cur.image_urls?.[0] && (
                <button type="button" className="sr-fig-btn" onClick={() => setZoom(true)} aria-label={ui(STORY_UI.zoom)}>
                  <img src={cur.image_urls[0]} alt={cur.title} />
                </button>
              )}
              <figcaption>{ui(STORY_UI.zoom)}</figcaption>
            </figure>
            <div className="sr-text">
              <span className="sr-num">
                {open! + 1} / {boards.length}
              </span>
              <h2>{cur.title}</h2>
              {cur.description && <div className="sr-desc">{cur.description}</div>}
              {cur.video_url && (
                <a className="sr-video" href={cur.video_url} target="_blank" rel="noopener noreferrer">
                  ▶ {cur.video_url.replace(/^https?:\/\//, '').slice(0, 48)}
                </a>
              )}
              {boards.length > 1 && (
                <div className="sr-nav">
                  <button type="button" onClick={() => step(-1)}>← {ui(STORY_UI.prev)}</button>
                  <button type="button" onClick={() => step(1)}>{ui(STORY_UI.next)} →</button>
                </div>
              )}
            </div>
          </div>
          {zoom && cur.image_urls?.[0] && (
            <div className="sr-zoom" onClick={(e) => { e.stopPropagation(); setZoom(false); }}>
              <img src={cur.image_urls[0]} alt={cur.title} />
            </div>
          )}
        </div>
      )}
    </>
  );
}
