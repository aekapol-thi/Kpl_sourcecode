import type { L3Text } from '@/types';
import { withBase } from '@/utils/base';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/**
 * เกมจับคู่ทางประวัติศาสตร์ — สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7
 * ทุกคู่เรียบเรียงจากข้อเท็จจริงในข้อกำหนดขอบเขตงาน (TOR) เท่านั้น ห้ามเพิ่มวันที่/ชื่อ/ตัวเลขที่ TOR ไม่ได้ระบุ
 * term = การ์ดหัวข้อ · meaning = การ์ดคำอธิบาย (ผู้เล่นต้องเปิดให้ได้คู่ term + meaning ที่ตรงกัน)
 */
export interface MatchPair {
  id: string;
  /** ภาพประกอบบนการ์ดหัวข้อ (ภาพจริงจากนิทรรศการ) */
  image?: string;
  term: L3Text;
  meaning: L3Text;
}

export const MATCH_PAIRS: MatchPair[] = [
  {
    id: 'birth-120',
    image: withBase('/images/exhibits/rambhai/photos/c1-01.webp'),
    term: t('20 ธันวาคม 2567', '20 December 2024 (B.E. 2567)', '2024年12月20日（佛历2567年）'),
    meaning: t(
      'ครบรอบ 120 ปี แห่งวันพระราชสมภพ',
      'The 120th anniversary of her birth',
      '诞辰120周年'
    ),
  },
  {
    id: 'investiture-100',
    image: withBase('/images/exhibits/rambhai/photos/c1-21.webp'),
    term: t('25 กุมภาพันธ์ 2569', '25 February 2026 (B.E. 2569)', '2026年2月25日（佛历2569年）'),
    meaning: t(
      'ครบรอบ 100 ปี แห่งวันสถาปนาเป็นสมเด็จพระบรมราชินี ในพระราชพิธีบรมราชาภิเษก',
      'The 100th anniversary of her investiture as Queen Consort in the coronation ceremony',
      '加冕大典中册封为王后100周年'
    ),
  },
  {
    id: 'unesco-resolution',
    image: withBase('/images/exhibits/rambhai/photos/c2-02.webp'),
    term: t('13 พฤศจิกายน 2568', '13 November 2025 (B.E. 2568)', '2025年11月13日（佛历2568年）'),
    meaning: t(
      'ยูเนสโกในการประชุมสามัญ มีมติรับรองการประกาศยกย่องและร่วมเฉลิมฉลอง ปี 2569 – 2570',
      'UNESCO’s General Conference adopted the resolution to honour and celebrate in 2026–2027',
      '联合国教科文组织大会通过决议，于2026至2027年褒扬并共同庆祝'
    ),
  },
  {
    id: 'teachers-college',
    image: withBase('/images/exhibits/rambhai/photos/c2-05.webp'),
    term: t('วิทยาลัยครูจันทบุรี', 'Chanthaburi Teachers College', '尖竹汶师范学院'),
    meaning: t(
      'ตั้งบนพื้นที่สวนบ้านแก้ว ที่ทรงขายในราคาย่อมเยาให้กระทรวงศึกษาธิการ',
      'Established on Suan Ban Kaeo, which she sold to the Ministry of Education at a modest price',
      '设于班乔花园，王后以低廉价格将其出售给教育部'
    ),
  },
  {
    id: 'suan-ban-kaeo',
    image: withBase('/images/exhibits/rambhai/photos/c1-40.webp'),
    term: t('สวนบ้านแก้ว', 'Suan Ban Kaeo', '班乔花园'),
    meaning: t(
      'ที่ประทับในจังหวัดจันทบุรี ทรงทำสวนทำไร่เป็นนักพัฒนาการเกษตร',
      'Her residence in Chanthaburi, where she farmed as a developer of agriculture',
      '位于尖竹汶府的居所，她在此耕种，成为农业的发展者'
    ),
  },
  {
    id: 'wwii-scholarships',
    image: withBase('/images/exhibits/rambhai/photos/c2-03.webp'),
    term: t('สงครามโลกครั้งที่สอง · ประทับอยู่อังกฤษ', 'The Second World War · living in England', '二战期间 · 旅居英国'),
    meaning: t(
      'ยังพระราชทานทุนการศึกษาแก่ผู้เยาว์ชาวไทยอยู่เสมอ',
      'She still granted scholarships to young Thai people',
      '仍持续向泰国青年提供奖学金'
    ),
  },
  {
    id: 'return-1949',
    image: withBase('/images/exhibits/rambhai/photos/c1-37.webp'),
    term: t('พ.ศ. 2492', 'B.E. 2492 (1949)', '佛历2492年（公元1949年）'),
    meaning: t(
      'เสด็จนิวัตประเทศไทย และทรงปรับพระองค์ตามพระราชสถานะ',
      'She returned to Thailand and adjusted to her royal status',
      '返回泰国，并适应自己的王室身份'
    ),
  },
  {
    id: 'visits-abroad',
    image: withBase('/images/exhibits/rambhai/photos/c1-35.webp'),
    term: t('อียิปต์ · ฝรั่งเศส · ฮังการี · ญี่ปุ่น · เวียดนาม', 'Egypt · France · Hungary · Japan · Vietnam', '埃及 · 法国 · 匈牙利 · 日本 · 越南'),
    meaning: t(
      'ต่างประเทศที่เสด็จเยือนเคียงข้างพระบรมราชสวามี',
      'Countries she visited beside the King',
      '她陪伴国王出访过的国家'
    ),
  },
  {
    id: 'investiture-ceremony',
    image: withBase('/images/exhibits/rambhai/photos/c1-20.webp'),
    term: t('พิธีสถาปนาพระบรมราชินี', 'The investiture of the Queen Consort', '王后册封仪式'),
    meaning: t(
      'จัดในพระราชพิธีบรมราชาภิเษก ครั้งแรกในรัตนโกสินทร์',
      'Held in the coronation ceremony, the first of its kind in the Rattanakosin period',
      '在加冕大典中举行，是曼谷王朝时期的首次'
    ),
  },
  {
    id: 'unesco-works',
    image: withBase('/images/exhibits/rambhai/photos/c2-13.webp'),
    term: t('วาระ 100 ปี พระราชกรณียกิจ (ยูเนสโก)', 'Centenary of royal works (UNESCO)', '事迹百年（联合国教科文组织）'),
    meaning: t(
      'ด้านการศึกษา การพัฒนาสังคม และความเสมอภาคทางเพศ',
      'In education, social development and gender equality',
      '教育、社会发展与性别平等方面'
    ),
  },
  {
    id: 'prajadhipok-love',
    image: withBase('/images/exhibits/rambhai/photos/c1-13.webp'),
    term: t('เจ้าฟ้าประชาธิปก', 'Prince Prajadhipok', '巴差提帕亲王'),
    meaning: t(
      'ทรงมีความรักกับหม่อมเจ้าหญิงรำไพพรรณี ก่อนวันอภิเษกสมรส',
      'Whose love for Princess Rambhai Barni grew before their wedding day',
      '在婚礼之前与兰芭碧公主情深意浓'
    ),
  },
];

export type Level = 'easy' | 'normal' | 'hard';
export const LEVEL_PAIRS: Record<Level, number> = { easy: 4, normal: 6, hard: 8 };

/** ข้อความของหน้าเกม (3 ภาษา) */
export const GAME_UI = {
  title: t('เกมจับคู่ทางประวัติศาสตร์', 'Historical Matching Game', '历史配对游戏'),
  subtitle: t(
    'เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 — เปิดการ์ดหาคู่ระหว่าง “หัวข้อ” กับ “คำอธิบาย”',
    'In honour of Queen Rambhai Barni — flip the cards to match each “topic” with its “description”',
    '颂扬兰芭碧王后——翻开卡片，将“主题”与“说明”配成一对'
  ),
  level: t('ระดับความยาก', 'Difficulty', '难度'),
  easy: t('ง่าย (4 คู่)', 'Easy (4 pairs)', '简单（4对）'),
  normal: t('ปานกลาง (6 คู่)', 'Normal (6 pairs)', '中等（6对）'),
  hard: t('ยาก (8 คู่)', 'Hard (8 pairs)', '困难（8对）'),
  moves: t('จำนวนครั้ง', 'Moves', '步数'),
  time: t('เวลา', 'Time', '时间'),
  matched: t('จับคู่ได้', 'Matched', '已配对'),
  best: t('สถิติดีที่สุด', 'Best', '最佳纪录'),
  restart: t('เริ่มใหม่', 'New game', '重新开始'),
  home: t('กลับหน้าแรก', 'Back to home', '返回首页'),
  topic: t('หัวข้อ', 'Topic', '主题'),
  desc: t('คำอธิบาย', 'Description', '说明'),
  done: t('ยอดเยี่ยม! จับคู่ครบทุกคู่แล้ว', 'Well done! You matched every pair', '太棒了！你已配对所有卡片'),
  newBest: t('สถิติใหม่!', 'New best!', '新纪录！'),
  seconds: t('วินาที', 'sec', '秒'),
  playAgain: t('เล่นอีกครั้ง', 'Play again', '再玩一次'),
  footnote: t(
    'เนื้อหาเรียบเรียงจากข้อกำหนดขอบเขตงาน (TOR) โครงการนิทรรศการหมุนเวียน พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว',
    'Content is based on the Terms of Reference (TOR) of the travelling exhibition project, King Prajadhipok Museum',
    '内容依据拉玛七世博物馆巡回展览项目职责范围（TOR）编写'
  ),
} as const;
