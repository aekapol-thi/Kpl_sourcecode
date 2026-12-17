import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { closeExhibit, openExhibit } from '@/store/exhibitionSlice';
import { toYoutubeEmbedUrl } from '@/utils/youtube';

/** โปสเตอร์เกมในห้องเกม → ปุ่มไปเล่นเกมจริง */
const GAME_LINKS: Record<string, { to: string; label: Record<string, string> }> = {
  'game-match': { to: '/game', label: { th: '🃏 เล่นเกมจับคู่เลย', en: '🃏 Play the matching game', zh: '🃏 开始配对游戏' } },
  'game-quiz': { to: '/quiz', label: { th: '❓ เล่นเกมตอบคำถามเลย', en: '❓ Play the quiz', zh: '❓ 开始问答游戏' } },
};

export function ExhibitInfoPanel() {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const exhibit = useAppSelector((s) => s.exhibition.activeExhibit);
  const [imageIndex, setImageIndex] = useState(0);
  const [lightbox, setLightbox] = useState<{ src: string; zoomed: boolean } | null>(null);

  // เปลี่ยนชิ้นงาน → กลับไปภาพแรก
  useEffect(() => {
    setImageIndex(0);
  }, [exhibit?.id]);

  if (!exhibit) return null;

  const images = exhibit.image_urls ?? [];
  const safeIndex = Math.min(imageIndex, Math.max(images.length - 1, 0));
  const go = (d: number) => setImageIndex((safeIndex + d + images.length) % images.length);
  // ถ้ามีทั้งภาพและวิดีโอ: แสดงภาพก่อน แล้วให้วิดีโออยู่ท้ายเนื้อหา (ไม่เล่นเอง) / มีแต่วิดีโอ: เล่นอัตโนมัติแบบปิดเสียงเหมือนเดิม
  const videoEmbedUrl = exhibit.video_url ? toYoutubeEmbedUrl(exhibit.video_url, { autoplay: images.length === 0 }) : null;

  return (
    <aside className="info-panel" role="dialog" aria-label={exhibit.title}>
      <header className="info-panel-header">
        <div>
          <span className="badge">{t(`exhibit.category`)}: {exhibit.category}</span>
          <h2>{exhibit.title}</h2>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => dispatch(closeExhibit())}
          aria-label={t('buttons.close')}
        >
          ✕
        </button>
      </header>

      {videoEmbedUrl && images.length === 0 && (
        <div className="info-panel-video">
          <iframe key={videoEmbedUrl} src={videoEmbedUrl} title={exhibit.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
        </div>
      )}

      {images.length > 0 && (
        <div className="info-panel-media">
          {/* แสดงภาพทั้งแผ่น (ไม่ครอป) — บอร์ดนิทรรศการมีข้อความอยู่ทั่วภาพ กดเพื่อดูขนาดเต็มจอ */}
          <button
            type="button"
            className="info-panel-media-btn"
            onClick={() => setLightbox({ src: images[safeIndex], zoomed: false })}
            aria-label={t('exhibit.viewFull')}
          >
            <img key={images[safeIndex]} src={images[safeIndex]} alt={`${exhibit.title} (${safeIndex + 1}/${images.length})`} loading="lazy" />
            <span className="info-panel-zoom-hint">🔍 {t('exhibit.viewFull')}</span>
          </button>
          {images.length > 1 && (
            <>
              <button type="button" className="gallery-nav is-prev" onClick={() => go(-1)} aria-label="‹">‹</button>
              <button type="button" className="gallery-nav is-next" onClick={() => go(1)} aria-label="›">›</button>
              <span className="gallery-count">{safeIndex + 1} / {images.length}</span>
              <div className="gallery-thumbs" role="tablist">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    role="tab"
                    aria-selected={i === safeIndex}
                    className={i === safeIndex ? 'gallery-thumb is-active' : 'gallery-thumb'}
                    onClick={() => setImageIndex(i)}
                    aria-label={`${i + 1}/${images.length}`}
                  >
                    <img src={src} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <div className="info-panel-body">
        {exhibit.description
          ? exhibit.description
              .split(/\n{2,}/)
              .map((paragraph, i) => {
                const text = paragraph.trim();
                // จัดรูปแบบตามลักษณะข้อความในบทนิทรรศการ: หัวข้อ "ภาพประกอบ", คำบรรยายภาพ, รายการ, ถาม–ตอบ, หมายเหตุวิดีโอ
                if (text === 'ภาพประกอบ') return <h3 key={i} className="ip-sub">{text}</h3>;
                const cap = text.match(/^ภาพที่ (\d+) ·/);
                if (cap) {
                  const n = Number(cap[1]) - 1;
                  return (
                    <p key={i} className={n === safeIndex ? 'ip-cap is-current' : 'ip-cap'}>
                      <button type="button" onClick={() => setImageIndex(n)}>{text}</button>
                    </p>
                  );
                }
                if (text.startsWith('วิดีโอประกอบ')) return <p key={i} className="ip-note">🎞 {text}</p>;
                if (text.startsWith('•')) return <p key={i} className="ip-li">{text.replace(/^•\s*/, '')}</p>;
                if (/^\((ถาม|ตอบ)\)/.test(text)) return <p key={i} className="ip-qa">{text}</p>;
                return <p key={i}>{text}</p>;
              })
          : <p>{t('exhibit.noDescription')}</p>}

        {GAME_LINKS[exhibit.slug] && (
          <Link to={GAME_LINKS[exhibit.slug].to} className="ip-play" onClick={() => dispatch(closeExhibit())}>
            {GAME_LINKS[exhibit.slug].label[(i18n.language ?? 'th').split('-')[0]] ?? GAME_LINKS[exhibit.slug].label.th}
          </Link>
        )}

        {videoEmbedUrl && images.length > 0 && (
          <div className="info-panel-video is-inline">
            <iframe key={videoEmbedUrl} src={videoEmbedUrl} title={exhibit.title} allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
          </div>
        )}

        {exhibit.audio_url && (
          <>
            <h3>{t('exhibit.listen')}</h3>
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <audio controls src={exhibit.audio_url} className="audio-player" />
          </>
        )}

        {exhibit.related_exhibits && exhibit.related_exhibits.length > 0 && (
          <>
            <h3>{t('exhibit.related')}</h3>
            <ul className="related-list">
              {exhibit.related_exhibits.map((rel) => (
                <li key={rel.id}>
                  <button type="button" onClick={() => void dispatch(openExhibit(rel.id))}>
                    {rel.title}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {lightbox && (
        <div
          className={lightbox.zoomed ? 'lightbox is-zoomed' : 'lightbox'}
          role="dialog"
          aria-label={exhibit.title}
          onClick={() => setLightbox(null)}
        >
          <img
            src={lightbox.src}
            alt={exhibit.title}
            onClick={(e) => {
              e.stopPropagation();
              setLightbox({ ...lightbox, zoomed: !lightbox.zoomed });
            }}
          />
          <div className="lightbox-bar">
            <span>{lightbox.zoomed ? t('exhibit.zoomOut') : t('exhibit.zoomIn')}</span>
            <button type="button" className="icon-btn" onClick={() => setLightbox(null)} aria-label={t('buttons.close')}>
              ✕
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
