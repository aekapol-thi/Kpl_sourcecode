import { useTranslation } from 'react-i18next';
import type { L3Text } from '@/types';

/** ภาษาปัจจุบัน (th/en/zh) และตัวช่วยเลือกข้อความสามภาษา */
export function useLang() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const ui = (v?: L3Text) => (v ? v[lang] || v.th : '');
  return { lang, ui };
}
