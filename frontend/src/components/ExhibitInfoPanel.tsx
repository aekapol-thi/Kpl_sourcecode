import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { closeExhibit, openExhibit } from '@/store/exhibitionSlice';
import { toYoutubeEmbedUrl } from '@/utils/youtube';

export function ExhibitInfoPanel() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const exhibit = useAppSelector((s) => s.exhibition.activeExhibit);
  const [imageIndex, setImageIndex] = useState(0);
  const [lightbox, setLightbox] = useState<{ src: string; zoomed: boolean } | null>(null);

  if (!exhibit) return null;

  const images = exhibit.image_urls ?? [];
  const videoEmbedUrl = exhibit.video_url ? toYoutubeEmbedUrl(exhibit.video_url) : null;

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

      {videoEmbedUrl ? (
        <div className="info-panel-video">
          <iframe
            key={videoEmbedUrl}
            src={videoEmbedUrl}
            title={exhibit.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            loading="lazy"
          />
        </div>
      ) : images.length > 0 && (
        <div className="info-panel-media">
          {/* แสดงภาพทั้งแผ่น (ไม่ครอป) — บอร์ดนิทรรศการมีข้อความอยู่ทั่วภาพ กดเพื่อดูขนาดเต็มจอ */}
          <button
            type="button"
            className="info-panel-media-btn"
            onClick={() => setLightbox({ src: images[imageIndex], zoomed: false })}
            aria-label={t('exhibit.viewFull')}
          >
            <img src={images[imageIndex]} alt={exhibit.title} loading="lazy" />
            <span className="info-panel-zoom-hint">🔍 {t('exhibit.viewFull')}</span>
          </button>
          {images.length > 1 && (
            <div className="image-dots">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className={i === imageIndex ? 'dot is-active' : 'dot'}
                  onClick={() => setImageIndex(i)}
                  aria-label={`${i + 1}/${images.length}`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="info-panel-body">
        {exhibit.description
          ? exhibit.description
              .split(/\n{2,}/)
              .map((paragraph, i) => <p key={i}>{paragraph}</p>)
          : <p>{t('exhibit.noDescription')}</p>}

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
