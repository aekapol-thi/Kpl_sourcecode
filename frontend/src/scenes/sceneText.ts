/**
 * ข้อความที่วาดลงบนผนัง/ป้ายในฉาก 3 มิติ — เปลี่ยนตามภาษาที่ผู้ชมเลือก (ไทย / English / 中文)
 * ฉากจะถูกสร้างใหม่เมื่อเปลี่ยนภาษา (ดู hooks/useScene.ts) โดยเรียก setSceneLang ก่อนสร้างทุกครั้ง
 */
export type SceneLang = 'th' | 'en' | 'zh';

let lang: SceneLang = 'th';

export function setSceneLang(l: string | undefined) {
  const base = (l ?? 'th').split('-')[0];
  lang = base === 'en' || base === 'zh' ? base : 'th';
}

export const sceneLang = () => lang;

/** เลือกข้อความตามภาษาปัจจุบัน */
export const tx = <T>(v: Record<SceneLang, T>): T => v[lang];

/** ป้ายต้อนรับห้องแสดงหลัก + ป้ายพระนามที่แท่นพระบรมรูป */
export const HALL = {
  name: {
    th: ['สมเด็จพระนางเจ้ารำไพพรรณี', 'พระบรมราชินี ในรัชกาลที่ 7'],
    en: ['Queen Rambhai Barni', 'Queen of King Prajadhipok (Rama VII)'],
    zh: ['兰派帕妮王后', '拉玛七世王后'],
  } as Record<SceneLang, string[]>,
  sub: {
    th: 'Virtual Exhibition in Honour of Queen Rambhai Barni',
    en: 'Virtual Exhibition in Honour of Queen Rambhai Barni',
    zh: '纪念兰派帕妮王后虚拟展览',
  } as Record<SceneLang, string>,
  years: {
    th: '120 ปี พระราชสมภพ   ·   100 ปี สถาปนาพระบรมราชินี   ·   UNESCO 2026–2027',
    en: '120 years since birth   ·   100 years since investiture   ·   UNESCO 2026–2027',
    zh: '诞辰120周年   ·   册封王后100周年   ·   联合国教科文组织 2026–2027',
  } as Record<SceneLang, string>,
};

/** ป้ายขึ้นบันไดระหว่างชั้น */
export const stairsLabel = (floor: number) =>
  tx({ th: `▲ ชั้น ${floor} · Floor ${floor}`, en: `▲ Floor ${floor}`, zh: `▲ 第 ${floor} 层 · Floor ${floor}` });

/** ป้ายห้องเกม */
export const GAME_SUB = {
  th: 'ห้องเกม · เล่นสนุก เรียนรู้พระราชประวัติ',
  en: 'Game Room · Play and learn the royal history',
  zh: '游戏室 · 在游戏中了解王室历史',
} as Record<SceneLang, string>;

/** เส้นเวลา/แผ่นจารึกประวัติศาสตร์ (ห้องสไตล์ arched / staircase / timber) */
export const TIMELINE_TX: Record<SceneLang, [string, string][]> = {
  th: [
    ['พ.ศ. 2447', 'พระราชสมภพ 20 ธันวาคม'],
    ['พ.ศ. 2461', 'อภิเษกสมรส'],
    ['พ.ศ. 2468', 'สถาปนาพระบรมราชินี'],
    ['พ.ศ. 2476', 'เสด็จฯ เยือนยุโรป'],
    ['พ.ศ. 2492', 'เสด็จนิวัติประเทศไทย'],
    ['พ.ศ. 2527', 'เสด็จสวรรคต 22 พฤษภาคม'],
    ['พ.ศ. 2568', 'ยูเนสโกประกาศยกย่อง'],
  ],
  en: [
    ['B.E. 2447 · 1904', 'Royal birth, 20 December'],
    ['B.E. 2461 · 1918', 'Royal wedding'],
    ['B.E. 2468 · 1925', 'Investiture as Queen'],
    ['B.E. 2476 · 1934', 'Royal visit to Europe'],
    ['B.E. 2492 · 1949', 'Return to Thailand'],
    ['B.E. 2527 · 1984', 'Passing, 22 May'],
    ['B.E. 2568 · 2025', 'UNESCO recognition'],
  ],
  zh: [
    ['佛历2447年 · 1904', '诞辰 12月20日'],
    ['佛历2461年 · 1918', '成婚'],
    ['佛历2468年 · 1925', '册封为王后'],
    ['佛历2476年 · 1934', '出访欧洲'],
    ['佛历2492年 · 1949', '返回泰国'],
    ['佛历2527年 · 1984', '逝世 5月22日'],
    ['佛历2568年 · 2025', '联合国教科文组织表彰'],
  ],
};

export const FOOTER_TX = {
  th: 'เทิดพระเกียรติ · สมเด็จพระนางเจ้ารำไพพรรณี',
  en: 'In honour of Queen Rambhai Barni',
  zh: '致敬兰派帕妮王后',
} as Record<SceneLang, string>;

export interface PlaqueText {
  title: Record<SceneLang, string>;
  lines: Record<SceneLang, string[]>;
}

export const PLAQUE_TEXT: Record<string, PlaqueText> = {
  birth: {
    title: { th: 'พระราชสมภพ', en: 'Royal Birth', zh: '诞辰' },
    lines: {
      th: ['20 ธันวาคม พ.ศ. 2447', 'หม่อมเจ้าหญิงรำไพพรรณี', 'ครบ 120 ปี พระราชสมภพ', '20 ธันวาคม 2567'],
      en: ['20 December B.E. 2447', 'Mom Chao Rambhai Barni', '120th anniversary of birth', '20 December 2024'],
      zh: ['佛历2447年12月20日', '兰派帕妮公主', '诞辰120周年', '2024年12月20日'],
    },
  },
  investiture: {
    title: { th: 'สถาปนาพระบรมราชินี', en: 'Investiture as Queen', zh: '册封为王后' },
    lines: {
      th: ['25 กุมภาพันธ์ พ.ศ. 2468', 'ในพระราชพิธีบรมราชาภิเษก', 'ครบ 100 ปี', '25 กุมภาพันธ์ 2569'],
      en: ['25 February B.E. 2468', 'At the Coronation ceremony', '100th anniversary', '25 February 2026'],
      zh: ['佛历2468年2月25日', '于加冕典礼', '100周年', '2026年2月25日'],
    },
  },
  wedding: {
    title: { th: 'อภิเษกสมรส', en: 'Royal Wedding', zh: '成婚' },
    lines: {
      th: ['26 สิงหาคม พ.ศ. 2461', 'ณ พระราชวังบางปะอิน', 'กับเจ้าฟ้าประชาธิปกศักดิเดชน์'],
      en: ['26 August B.E. 2461', 'At Bang Pa-In Palace', 'To Prince Prajadhipok'],
      zh: ['佛历2461年8月26日', '于邦巴茵王宫', '与巴差提拔亲王'],
    },
  },
  europe: {
    title: { th: 'เสด็จฯ เยือนยุโรป', en: 'Royal Visit to Europe', zh: '出访欧洲' },
    lines: {
      th: ['12 มกราคม พ.ศ. 2476', 'ถึง 27 สิงหาคม พ.ศ. 2477'],
      en: ['12 January B.E. 2476', 'to 27 August B.E. 2477'],
      zh: ['佛历2476年1月12日', '至佛历2477年8月27日'],
    },
  },
  garden: {
    title: { th: 'สวนบ้านแก้ว', en: 'Suan Ban Kaeo', zh: '班盖花园' },
    lines: {
      th: ['จังหวัดจันทบุรี', 'แหล่งเกษตรกรรมและหัตถกรรม', '“เสื่อสมเด็จ”'],
      en: ['Chanthaburi Province', 'A centre of farming and handicrafts', '“Somdet mats”'],
      zh: ['尖竹汶府', '农业与手工艺之地', '“王后草席”'],
    },
  },
  unesco: {
    title: { th: 'ยูเนสโกยกย่อง', en: 'UNESCO Recognition', zh: '联合国教科文组织表彰' },
    lines: {
      th: ['13 พฤศจิกายน พ.ศ. 2568', 'ร่วมเฉลิมฉลอง', 'พ.ศ. 2569 – 2570'],
      en: ['13 November B.E. 2568', 'Joint celebration', 'B.E. 2569 – 2570'],
      zh: ['佛历2568年11月13日', '共同庆祝', '佛历2569 – 2570年'],
    },
  },
};
