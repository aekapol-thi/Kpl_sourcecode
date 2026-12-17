import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { setQuality } from '@/store/exhibitionSlice';
import { Flag, LanguageSwitcher } from './LanguageSwitcher';
import { SurveyLink } from './SurveyLink';
import type { Quality } from '@/types';

const QUALITY_ITEMS: Array<[Quality, string, string]> = [
  ['low', '★', 'controls.qualityLow'],
  ['medium', '★★', 'controls.qualityMedium'],
  ['high', '★★★', 'controls.qualityHigh'],
];
const LANG_SHORT = { th: 'TH', en: 'EN', zh: 'ZH' } as const;

/**
 * ปุ่มมุมบนขวาของทุกหน้า (หน้าเว็บทั่วไป · นิทรรศการ 3 มิติ · เกม) — ภาษา และ คุณภาพภาพ
 * กดเพื่อเปิดเมนูเลื่อนลง · ไม่แสดงในหน้า Admin
 */
export function GlobalBubbles() {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();
  const quality = useAppSelector((s) => s.exhibition.quality);
  const { pathname } = useLocation();
  const [open, setOpen] = useState<'lang' | 'quality' | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const current = (i18n.language?.split('-')[0] ?? 'th') as 'th' | 'en' | 'zh';

  // กดที่อื่น / Esc → ปิดตัวเลือก
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('pointerdown', down);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  if (/^\/admin/.test(pathname)) return null;

  const caret = (
    <svg className="lang-caret" viewBox="0 0 12 8" aria-hidden="true">
      <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
  const qualityKey = QUALITY_ITEMS.find(([q]) => q === quality)?.[2] ?? 'controls.qualityHigh';

  return (
    <div className="quick-bubbles" ref={ref}>
      {pathname.startsWith('/exhibition') && <SurveyLink variant="bar" />}
      <div className="qb-slot">
        <button
          type="button"
          className="lang-pill"
          onClick={() => setOpen((v) => (v === 'quality' ? null : 'quality'))}
          aria-expanded={open === 'quality'}
          aria-label={t('controls.quality')}
          title={t('controls.quality')}
        >
          <svg className="qb-ico" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3" y="4" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8.5 20.5h7M12 17v3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M12 7l1.1 2.4 2.4 1.1-2.4 1.1L12 14l-1.1-2.4-2.4-1.1 2.4-1.1Z" fill="currentColor" />
          </svg>
          <span>{t(qualityKey)}</span>
          {caret}
        </button>
        {open === 'quality' && (
          <div className="lang-menu" role="dialog" aria-label={t('controls.quality')}>
            <div className="lang-list" role="group">
              {QUALITY_ITEMS.map(([q, stars, key]) => (
                <button
                  key={q}
                  type="button"
                  className={quality === q ? 'lang-item is-active' : 'lang-item'}
                  onClick={() => {
                    dispatch(setQuality(q));
                    setOpen(null);
                  }}
                  aria-pressed={quality === q}
                >
                  <em className="qb-stars" aria-hidden="true">{stars}</em>
                  <span>
                    <b>{t(key)}</b>
                  </span>
                  {quality === q && <i aria-hidden="true">✓</i>}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="qb-slot">
        <button
          type="button"
          className="lang-pill"
          onClick={() => setOpen((v) => (v === 'lang' ? null : 'lang'))}
          aria-expanded={open === 'lang'}
          aria-label={t('language')}
          title={t('language')}
        >
          <Flag lang={current} />
          <span>{LANG_SHORT[current]}</span>
          {caret}
        </button>
        {open === 'lang' && (
          <div className="lang-menu" role="dialog" aria-label={t('language')}>
            <LanguageSwitcher onPick={() => setOpen(null)} />
          </div>
        )}
      </div>
    </div>
  );
}
