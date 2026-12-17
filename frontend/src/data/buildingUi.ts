import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/** เนื้อหา "อาคารพิพิธภัณฑ์และพื้นที่โดยรอบ" (สถาบันพระปกเกล้า) — ข้อมูลอยู่ใน /data/museum-building.json (ภาษาไทย) */
export interface MbItem {
  title: string;
  text: string[];
  images: string[];
  videos: string[];
  year?: string;
}
export interface MbZone {
  key: string;
  title: string;
  lead: string;
  map: string;
  items: MbItem[];
}
export interface MbData {
  source: string;
  building: {
    hero: string;
    video: string;
    eras: { year: string; title: string }[];
    timeline: MbItem[];
    timelineVideo: string;
    architecture: MbItem[];
    architectureIntro?: string;
  };
  surroundings: { zones: MbZone[] };
}

export const BUILDING_UI = {
  navBuilding: t('อาคารพิพิธภัณฑ์', 'Museum building', '博物馆建筑'),
  navSurroundings: t('รอบพิพิธภัณฑ์', 'Around the museum', '博物馆周边'),
  buildingKicker: t('เล่าเรื่องอาคาร', 'The building’s story', '建筑故事'),
  buildingTitle: t('จากห้างฝรั่งสู่พิพิธภัณฑ์', 'From a Western store to a museum', '从洋行到博物馆'),
  buildingLead: t(
    'อาคารสามชั้นสไตล์นีโอคลาสสิกหัวมุมถนนราชดำเนินกลาง สร้างเสร็จ พ.ศ. 2455 ผ่านการเป็นห้างสรรพสินค้า หน่วยงานราชการ จนเป็นพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว',
    'A three-storey neo-classical building on Ratchadamnoen Klang Road, completed in 1912 — a department store, then a government office, and today the King Prajadhipok Museum.',
    '位于叻差丹嫩中路的三层新古典主义建筑，建成于1912年，曾为百货商店、政府机关，现为拉玛七世博物馆。'
  ),
  pinHistory: t('ประวัติอาคาร (วิดีโอ)', 'The building (video)', '建筑历史（视频）'),
  pinTimeline: t('กิจการนานมา', 'Its many tenants', '历任使用者'),
  pinArch: t('คุณค่าทางสถาปัตยกรรม', 'Architectural value', '建筑价值'),
  timelineTitle: t('กิจการนานมา จากห้างฝรั่งสู่พิพิธภัณฑ์', 'From Western store to museum', '从洋行到博物馆'),
  archTitle: t('คุณค่าทางสถาปัตยกรรม', 'Architectural value', '建筑价值'),
  watchFull: t('ชมวิดีโอสรุปเรื่องราวอาคาร', 'Watch the building film', '观看建筑影片'),
  surKicker: t('วันวานรอบพิพิธภัณฑ์', 'Yesterday around the museum', '博物馆周边的往昔'),
  surTitle: t('ย่านพระนครรอบพิพิธภัณฑ์', 'The old city around the museum', '博物馆周边的老城'),
  surLead: t(
    'ถนน ชุมชน วัง และวัด รอบพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว — เลือกแผนที่แล้วกดสถานที่เพื่ออ่านเรื่องราว',
    'Roads, communities, palaces and temples around the museum — choose a map, then a place to read its story.',
    '博物馆周边的道路、社区、宫殿与寺庙——选择地图，再点击地点阅读故事。'
  ),
  places: t('สถานที่', 'places', '个地点'),
  readMore: t('อ่านต่อ', 'Read more', '阅读'),
  video: t('วิดีโอ', 'Video', '视频'),
  photos: t('ภาพ', 'photos', '张图片'),
  close: t('ปิด', 'Close', '关闭'),
  loading: t('กำลังโหลด…', 'Loading…', '加载中…'),
  error: t('โหลดข้อมูลไม่ได้ กรุณาลองใหม่', 'Could not load the content. Please try again.', '无法加载内容，请重试。'),
  thaiOnly: t('', 'Content in Thai', '内容为泰文'),
  source: t('ที่มา: สถาบันพระปกเกล้า', 'Source: King Prajadhipok’s Institute', '来源：巴差提朴学院'),
  homeKicker: t('MUSEUM & SURROUNDINGS', 'MUSEUM & SURROUNDINGS', '博物馆与周边'),
  homeTitle: t('อาคารพิพิธภัณฑ์และพื้นที่โดยรอบ', 'The museum building and its surroundings', '博物馆建筑与周边'),
  homeDesc: t(
    'เรื่องเล่าของอาคารพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว และย่านพระนครรอบพิพิธภัณฑ์ พร้อมวิดีโอและภาพเก่า',
    'Stories of the King Prajadhipok Museum building and the old city around it, with films and archive photographs.',
    '拉玛七世博物馆建筑及周边老城的故事，配有影片与老照片。'
  ),
  enter: t('เข้าชม', 'Enter', '进入'),
};
