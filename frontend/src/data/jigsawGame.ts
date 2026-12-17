import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

export type JigsawLevel = 'easy' | 'normal' | 'hard';
/** จำนวนชิ้นต่อด้านของแต่ละระดับ (เซิร์ฟเวอร์ใช้จำนวนชิ้นรวม 9 · 16 · 25) */
export const JIGSAW_SIZE: Record<JigsawLevel, number> = { easy: 3, normal: 4, hard: 5 };

export const JIGSAW_UI = {
  title: t('เกมจิ๊กซอว์ภาพประวัติศาสตร์', 'Historic photo jigsaw', '历史照片拼图'),
  short: t('จิ๊กซอว์', 'Jigsaw', '拼图'),
  easy: t('ง่าย (9 ชิ้น)', 'Easy (9)', '简单（9块）'),
  normal: t('ปานกลาง (16 ชิ้น)', 'Medium (16)', '中等（16块）'),
  hard: t('ยาก (25 ชิ้น)', 'Hard (25)', '困难（25块）'),
  level: t('ระดับ', 'Level', '难度'),
  picture: t('เลือกภาพ', 'Choose a photo', '选择照片'),
  placed: t('ต่อได้', 'Placed', '已完成'),
  moves: t('ครั้ง', 'moves', '步'),
  hint: t('ดูภาพตัวอย่าง', 'Show guide', '显示原图'),
  tray: t('ลากชิ้นส่วนไปวาง (หรือแตะชิ้น แล้วแตะช่อง)', 'Drag a piece to the board (or tap a piece, then a slot)', '拖动拼块到画板（或先点拼块再点位置）'),
  done: t('ต่อภาพสำเร็จ!', 'Puzzle completed!', '拼图完成！'),
  again: t('เล่นอีกครั้ง', 'Play again', '再玩一次'),
  home: t('กลับหน้าแรก', 'Home', '返回首页'),
};

export const JIGSAW_RULES: Record<'th' | 'en' | 'zh', string[]> = {
  th: ['ลากชิ้นส่วนจากด้านข้างไปวางให้ถูกช่อง (บนมือถือ: แตะชิ้น แล้วแตะช่อง)', 'วางถูกชิ้นจะล็อกติดที่ วางผิดชิ้นจะเด้งกลับและนับเป็น 1 ครั้ง', 'ยิ่งใช้ครั้งและเวลาน้อย คะแนนยิ่งสูง', 'บันทึกชื่อเพื่อขึ้นตาราง 10 อันดับ'],
  en: ['Drag pieces onto the right slot (on phones: tap a piece, then a slot)', 'A correct piece locks in place; a wrong one bounces back and counts as a move', 'Fewer moves and less time score higher', 'Save your name to join the top 10'],
  zh: ['将拼块拖到正确位置（手机上：先点拼块，再点位置）', '放对即固定，放错会弹回并计一步', '步数和时间越少，得分越高', '保存名字登上前10名排行榜'],
};

export const JIGSAW_PICTURES: { id: string; src: string; title: L3Text }[] = [
  { id: 'wedding', src: '/images/slides/p1-13.webp', title: t('พระราชพิธีอภิเษกสมรส', 'The royal wedding', '皇家婚礼') },
  { id: 'portrait', src: '/images/slides/p1-03.webp', title: t('สมเด็จพระนางเจ้ารำไพพรรณี', 'Queen Rambhai Barni', '兰派帕妮王后') },
  { id: 'throne', src: '/images/slides/p1-23.webp', title: t('พระบรมราชินีแห่งสยาม', 'Queen of Siam', '暹罗王后') },
  { id: 'gold', src: '/images/slides/p1-43.webp', title: t('พระฉายาลักษณ์สี', 'A portrait in colour', '彩色肖像') },
  { id: 'farm', src: '/images/slides/p2-50.webp', title: t('ทรงงานที่สวนบ้านแก้ว', 'At work at Suan Ban Kaeo', '在玻璃园劳作') },
];
