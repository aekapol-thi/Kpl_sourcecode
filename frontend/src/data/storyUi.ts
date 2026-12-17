import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/**
 * หน้าข้อมูลแบบ "ห้องมีหมุด" (แนวเดียวกับเว็บเล่าเรื่องพิพิธภัณฑ์): หน้าแรกเป็นภาพเต็มจอพร้อมปุ่มเข้าหัวข้อ
 * แต่ละนิทรรศการเป็นภาพห้องที่วางบอร์ดจริงไว้ กดหมุด/บอร์ดเพื่ออ่านเนื้อหาเต็ม — การเดินชม 3 มิติเป็นทางเสริม
 */
export type StoryKey = 'exhibition-1' | 'exhibition-2' | 'garden';

export interface StoryDef {
  key: StoryKey;
  /** slug ของห้องในนิทรรศการ (จากระบบหลังบ้าน) */
  room: RegExp;
  /** เลือกชิ้นงานตาม slug (ไม่ใช่ทั้งห้อง) — ใช้กับสวนดอกไม้ที่ป้ายดอกไม้อยู่ในห้องแสดงหลัก */
  pick?: RegExp;
  theme: 'hall' | 'garden';
  kicker: L3Text;
  title: L3Text;
  lead: L3Text;
}

export const STORIES: StoryDef[] = [
  {
    key: 'exhibition-1',
    room: /zone-1-100-years|zone-1-/,
    theme: 'hall',
    kicker: t('นิทรรศการที่ 1', 'Exhibition 1', '展览一'),
    title: t('100 ปี สถาปนาบรมราชินี', '100 Years of the Queen Consort’s Investiture', '百年王后册封'),
    lead: t(
      'ตั้งแต่ทรงพระเยาว์ อภิเษกสมรส พิธีสถาปนาเป็นสมเด็จพระบรมราชินี จนถึงการเสด็จฯ เคียงคู่พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว ณ ต่างแดน',
      'From her childhood and royal wedding to her investiture as Queen Consort and her journeys abroad beside King Prajadhipok.',
      '从童年、王室婚礼、册封王后，到陪伴拉玛七世国王出访海外。'
    ),
  },
  {
    key: 'exhibition-2',
    room: /zone-2-unesco|zone-2-/,
    theme: 'hall',
    kicker: t('นิทรรศการที่ 2', 'Exhibition 2', '展览二'),
    title: t('ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ', 'UNESCO Honours Her Royal Works', '联合国教科文组织褒扬事迹'),
    lead: t(
      'พระราชกรณียกิจด้านการศึกษา การพัฒนาสังคม และการสนับสนุนความเสมอภาคทางเพศ ที่องค์การยูเนสโกประกาศยกย่องเป็นบุคคลสำคัญของโลก ปี 2569–2570',
      'Her royal works in education, social development and gender equality, honoured by UNESCO for 2026–2027.',
      '王后在教育、社会发展与性别平等方面的事迹，获联合国教科文组织列为2026–2027年世界重要人物。'
    ),
  },
  {
    key: 'garden',
    room: /zone-intro|garden/,
    pick: /^flower-/,
    theme: 'garden',
    kicker: t('สวนดอกไม้', 'Flower garden', '花园'),
    title: t('สวนดอกไม้รำไพพรรณี', 'The Rambhai Barni Flower Garden', '兰芭碧花园'),
    lead: t(
      'พรรณไม้ 6 ชนิดที่ได้รับพระราชทานพระนาม เพื่อเทิดพระเกียรติสมเด็จพระนางเจ้ารำไพพรรณี',
      'Six plants named in honour of Queen Rambhai Barni.',
      '六种以兰芭碧王后之名命名的植物。'
    ),
  },
];

export const STORY_UI = {
  menu: {
    history: t('พระราชประวัติ', 'Her life', '生平'),
    ex1: t('นิทรรศการที่ 1', 'Exhibition 1', '展览一'),
    ex2: t('นิทรรศการที่ 2', 'Exhibition 2', '展览二'),
    garden: t('สวนดอกไม้', 'Flower garden', '花园'),
    museum: t('พิพิธภัณฑ์', 'Museum', '博物馆'),
    exhibitions: t('นิทรรศการ', 'Exhibitions', '展览'),
    news: t('ข่าว · เกม', 'News · Games', '新闻 · 游戏'),
  },
  menuSub: {
    history: t('เส้นเวลาและพระราชกรณียกิจ', 'Timeline and royal works', '时间线与事迹'),
    ex1: t('100 ปี สถาปนาบรมราชินี', '100 Years as Queen Consort', '百年王后册封'),
    ex2: t('ยูเนสโกเทิดพระเกียรติ', 'UNESCO honours', '教科文组织褒扬'),
    garden: t('ดอกไม้ที่ตั้งพระนาม', 'Flowers named for her', '以王后命名的花'),
    museum: t('พิพิธภัณฑ์และมูลนิธิ', 'Museum and foundation', '博物馆与基金会'),
    news: t('ข่าวสาร เกม แบบสอบถาม', 'News, games, survey', '新闻、游戏、问卷'),
  },
  pinHint: t('กดที่หมุดหรือบอร์ดเพื่ออ่านเนื้อหา', 'Tap a pin or board to read more', '点击标记或展板查看内容'),
  swipeHint: t('เลื่อนซ้าย-ขวาเพื่อดูบอร์ดทั้งหมด', 'Swipe sideways to see every board', '左右滑动查看全部展板'),
  photos: t('ภาพประกอบนิทรรศการ', 'Exhibition photographs', '展览图片'),
  boards: t('บอร์ดนิทรรศการ', 'Exhibition boards', '展板'),
  enter3d: t('ชมห้องนี้แบบ 3 มิติ', 'See this hall in 3D', '以3D参观本展厅'),
  next: t('หัวข้อถัดไป', 'Next', '下一个'),
  prev: t('ก่อนหน้า', 'Previous', '上一个'),
  close: t('ปิด', 'Close', '关闭'),
  zoom: t('กดที่ภาพเพื่อขยาย', 'Tap the image to enlarge', '点击图片放大'),
  loading: t('กำลังโหลด…', 'Loading…', '加载中…'),
  error: t('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง', 'Cannot reach the server. Please try again.', '无法连接服务器，请重试。'),
  closing: t('มูลนิธิและพิพิธภัณฑ์', 'Foundation and museum', '基金会与博物馆'),
  showKicker: t('EXHIBITIONS', 'EXHIBITIONS', '展览'),
  showTitle: t('เลือกชมนิทรรศการ', 'Choose an exhibition', '选择展览'),
  showDesc: t(
    'อ่านบอร์ดนิทรรศการฉบับเต็มทีละหัวข้อ พร้อมภาพประกอบ — ไม่ต้องเดินชม 3 มิติก็ดูได้ครบ',
    'Read every exhibition board in full, topic by topic, with photographs — no 3D walk needed.',
    '逐一阅读完整展板与图片，无需3D漫游。'
  ),
  showEnter: t('เข้าชม', 'Enter', '进入'),
  unitBoards: t('บอร์ด', 'boards', '块展板'),
  unitFlowers: t('ป้ายดอกไม้', 'flower panels', '块花卉展板'),
  unitPhotos: t('ภาพประกอบ', 'photos', '张图片'),
  otherStories: t('หัวข้ออื่น', 'More to explore', '更多内容'),
};
