import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import thCommon from '@/locales/th/common.json';
import thTours from '@/locales/th/tours.json';
import enCommon from '@/locales/en/common.json';
import enTours from '@/locales/en/tours.json';
import zhCommon from '@/locales/zh/common.json';
import zhTours from '@/locales/zh/tours.json';

export const SUPPORTED_LANGUAGES = ['th', 'en', 'zh'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = {
  th: 'ไทย',
  en: 'English',
  zh: '中文',
};

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      th: { common: thCommon, tours: thTours },
      en: { common: enCommon, tours: enTours },
      zh: { common: zhCommon, tours: zhTours },
    },
    ns: ['common', 'tours'],
    defaultNS: 'common',
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES as unknown as string[],
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      lookupLocalStorage: 'kpi-lang',
      caches: ['localStorage'],
    },
    interpolation: { escapeValue: false },
  });

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});

export default i18n;
