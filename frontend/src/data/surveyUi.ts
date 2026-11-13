import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/** ข้อความหน้าแบบสอบถาม (3 ภาษา) — ชื่อ/คำถามเป็นของ Admin เอง ไม่อยู่ที่นี่ */
export const SURVEY_UI = {
  link: t('แบบสอบถาม', 'Survey', '问卷'),
  required: t('จำเป็น', 'Required', '必填'),
  optional: t('ไม่บังคับ', 'Optional', '选填'),
  ratingLow: t('น้อยที่สุด', 'Lowest', '最低'),
  ratingHigh: t('มากที่สุด', 'Highest', '最高'),
  yes: t('ใช่', 'Yes', '是'),
  no: t('ไม่ใช่', 'No', '否'),
  textPlaceholder: t('พิมพ์ข้อความที่นี่…', 'Type here…', '请在此输入…'),
  multiHint: t('เลือกได้หลายข้อ', 'Select all that apply', '可多选'),
  submit: t('ส่งแบบสอบถาม', 'Submit', '提交问卷'),
  sending: t('กำลังส่ง…', 'Sending…', '提交中…'),
  missing: t('กรุณาตอบคำถามที่จำเป็นให้ครบ', 'Please answer all required questions', '请回答所有必填问题'),
  error: t('ส่งไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 'Could not send. Please try again.', '提交失败，请重试。'),
  limited: t('ส่งถี่เกินไป กรุณารอสักครู่แล้วลองใหม่', 'Too many submissions. Please wait a moment.', '提交过于频繁，请稍后再试。'),
  doneTitle: t('ส่งแบบสอบถามเรียบร้อย', 'Survey submitted', '问卷已提交'),
  again: t('ตอบอีกครั้ง', 'Answer again', '再次填写'),
  home: t('กลับหน้าแรก', 'Back to home', '返回首页'),
  tour: t('กลับไปชมนิทรรศการ', 'Back to the exhibition', '返回展览'),
  answeredBefore: t('ท่านเคยตอบแบบสอบถามนี้แล้ว (ตอบอีกครั้งได้)', 'You have already answered this survey (you may answer again)', '您已填写过本问卷（可再次填写）'),
  closedTitle: t('ขณะนี้แบบสอบถามปิดรับคำตอบ', 'The survey is currently closed', '问卷目前已关闭'),
  loading: t('กำลังโหลด…', 'Loading…', '加载中…'),
  anon: t('คำตอบเป็นแบบไม่ระบุตัวตน', 'Responses are anonymous', '回答为匿名'),
  progress: t('ตอบแล้ว', 'Answered', '已回答'),
} as const;
