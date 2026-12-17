import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '@/services/api';
import { SURVEY_UI } from '@/data/surveyUi';
import type { L3Text } from '@/types';

/** ลิงก์ไปแบบสอบถาม — แสดงเมื่อแบบสอบถามเปิดรับคำตอบเท่านั้น (ถ้าเชื่อมต่อไม่ได้ก็ซ่อน) */
export function SurveyLink({ variant = 'pill' }: { variant?: 'pill' | 'text' | 'bar' }) {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getSurvey()
      .then((s) => !cancelled && setOpen('questions' in s))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!open) return null;
  const label = SURVEY_UI.link[lang] || SURVEY_UI.link.th;
  // bar = ปุ่มแคปซูลมุมบนขวาของหน้าหลัก (ห้องนิทรรศการ) คู่กับปุ่มคุณภาพ/ภาษา
  if (variant === 'bar')
    return (
      <Link to="/survey" className="lang-pill qb-survey" title={label} aria-label={label}>
        <span className="qb-survey-ico" aria-hidden="true">📝</span>
        <span>{label}</span>
      </Link>
    );
  return variant === 'text' ? (
    <Link to="/survey">📝 {label}</Link>
  ) : (
    <Link to="/survey" className="sv-pill" title={label}>
      <span aria-hidden="true">📝</span>
      <span>{label}</span>
    </Link>
  );
}
