import { useTranslation } from 'react-i18next';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, type Language } from '@/i18n';
import { useAppDispatch, useAppSelector } from '@/store';
import { fetchExhibition, openExhibit } from '@/store/exhibitionSlice';
import { fetchTours, refreshActiveTour } from '@/store/tourSlice';

// ชื่อภาษาอังกฤษใต้ชื่อภาษาในเมนู
const SUB_LABEL: Record<Language, string> = { th: 'Thai', en: 'English (UK)', zh: 'Chinese (Simplified)' };
const STAR = 'M0-1 .2245-.309H.951L.363.118.588.809 0 .382-.588.809-.363.118-.951-.309H-.2245Z';

/** ธงชาติแบบ SVG (Windows ไม่แสดงอีโมจิธง) */
export function Flag({ lang }: { lang: Language }) {
  return (
    <svg className="lang-flag" viewBox="0 0 30 20" aria-hidden="true">
      {lang === 'th' && (
        <>
          <path fill="#a51931" d="M0 0h30v20H0z" />
          <path fill="#f4f5f8" d="M0 3.33h30v13.34H0z" />
          <path fill="#2d2a4a" d="M0 6.67h30v6.66H0z" />
        </>
      )}
      {lang === 'en' && (
        <>
          <path fill="#012169" d="M0 0h30v20H0z" />
          <path stroke="#fff" strokeWidth="4" d="M0 0l30 20M30 0L0 20" />
          <path stroke="#c8102e" strokeWidth="1.6" d="M0 0l30 20M30 0L0 20" />
          <path stroke="#fff" strokeWidth="6.6" d="M15 0v20M0 10h30" />
          <path stroke="#c8102e" strokeWidth="4" d="M15 0v20M0 10h30" />
        </>
      )}
      {lang === 'zh' && (
        <>
          <path fill="#de2910" d="M0 0h30v20H0z" />
          <g fill="#ffde00">
            <path d={STAR} transform="translate(5 5) scale(3)" />
            {[[10, 2], [12, 4], [12, 7], [10, 9]].map(([x, y]) => (
              <path key={y} d={STAR} transform={`translate(${x} ${y}) scale(1)`} />
            ))}
          </g>
        </>
      )}
    </svg>
  );
}

/** รายการภาษาในเมนูเลื่อนลง: ธง · ชื่อภาษา · เครื่องหมายถูกที่ภาษาปัจจุบัน */
export function LanguageSwitcher({ onPick }: { onPick?: () => void }) {
  const { i18n, t } = useTranslation();
  const dispatch = useAppDispatch();
  const exhibitionId = useAppSelector((s) => s.exhibition.exhibition?.id);
  const exhibitionSlug = useAppSelector((s) => s.exhibition.exhibition?.slug);
  const activeExhibitId = useAppSelector((s) => s.exhibition.activeExhibit?.id);
  const activeTourId = useAppSelector((s) => s.tour.active?.id);
  const current = (i18n.language?.split('-')[0] ?? 'th') as Language;

  const change = async (lang: Language) => {
    await i18n.changeLanguage(lang);
    // เนื้อหาทั้งหมดมาจาก API จึงต้องดึงใหม่ตามภาษาที่เลือก — ไม่งั้นจะค้างภาษาเดิม
    if (exhibitionSlug) void dispatch(fetchExhibition(exhibitionSlug));
    if (exhibitionId) void dispatch(fetchTours(exhibitionId));
    if (activeExhibitId) void dispatch(openExhibit(activeExhibitId));
    if (activeTourId) void dispatch(refreshActiveTour(activeTourId));
  };

  return (
    <div className="lang-list" role="group" aria-label={t('language')}>
      {SUPPORTED_LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          className={lang === current ? 'lang-item is-active' : 'lang-item'}
          onClick={() => {
            onPick?.();
            void change(lang);
          }}
          aria-pressed={lang === current}
        >
          <Flag lang={lang} />
          <span>
            <b>{LANGUAGE_LABELS[lang]}</b>
            <small>{SUB_LABEL[lang]}</small>
          </span>
          {lang === current && <i aria-hidden="true">✓</i>}
        </button>
      ))}
    </div>
  );
}
