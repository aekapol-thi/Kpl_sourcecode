import { useTranslation } from 'react-i18next';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, type Language } from '@/i18n';
import { useAppDispatch, useAppSelector } from '@/store';
import { fetchExhibition, openExhibit } from '@/store/exhibitionSlice';
import { fetchTours, refreshActiveTour } from '@/store/tourSlice';

export function LanguageSwitcher() {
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
    <div className="lang-switcher" role="group" aria-label={t('language')}>
      {SUPPORTED_LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          className={lang === current ? 'lang-btn is-active' : 'lang-btn'}
          onClick={() => void change(lang)}
          aria-pressed={lang === current}
        >
          {LANGUAGE_LABELS[lang]}
        </button>
      ))}
    </div>
  );
}
