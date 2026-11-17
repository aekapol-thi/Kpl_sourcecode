/**
 * ผังภายในอาคาร "ศาลากลางหลังเก่า จังหวัดเชียงราย" — ผังประกอบจำลอง (ไม่ใช่แบบก่อสร้างจริง)
 * อิงลักษณะอาคารสองชั้นสไตล์โคโลเนียลตามภาพจำลองการจัดแสดง: มุขกลางยื่นหน้า ซุ้มโค้งทางเข้า โถงกลาง
 * บันไดใหญ่กลางอาคาร ปีกซ้าย-ขวาเป็นห้องทำงานเดิม ชั้นบนมีห้องใต้หลังคาไม้
 *
 * พิกัดทั้งหมดอยู่ในระบบ viewBox 0 0 100 56 (x ไปทางขวา, y ลงล่าง) ด้านหน้าอาคาร (ทางเข้า) อยู่ด้านล่าง ทิศเหนืออยู่ด้านบน
 * เมื่อได้แบบแปลนจริง ให้แก้เฉพาะไฟล์นี้ — ตัวแสดงผล (BuildingPlan) และการผูกกับห้องในระบบไม่ต้องแก้
 */

export type L3 = { th: string; en: string; zh: string };
export type SpaceKind = 'hall' | 'office' | 'veranda' | 'porch' | 'timber' | 'service' | 'stair';

export interface PlanSpace {
  id: string;
  kind: SpaceKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label: L3;
  /** slug ของห้องจัดแสดงในระบบ ถ้ามี = กดแล้วเดินไปห้องนั้นได้ และแสดงตำแหน่งผู้ชม/หมุดบอร์ด */
  zone?: string;
  /** ขนาดตัวอักษรเฉพาะที่ (ค่าเริ่มต้น 1.9) */
  fontSize?: number;
  /** ตำแหน่งแนวตั้งของชื่อ (ค่าเริ่มต้น: โซนจัดแสดงอยู่ขอบบน อื่น ๆ อยู่กลางห้อง) */
  labelY?: number;
}

export interface PlanDoor {
  x: number;
  y: number;
  /** ความกว้างบานประตู / ช่องเปิด */
  w: number;
  /** h = ประตูอยู่บนผนังแนวนอน, v = ผนังแนวตั้ง */
  o: 'h' | 'v';
  /** ด้านที่บานเปิดไป: 1 = ลง/ขวา, -1 = ขึ้น/ซ้าย */
  side?: 1 | -1;
  /** บานพับอยู่ปลายต้น (start) หรือปลายท้าย (end) */
  hinge?: 'start' | 'end';
  /** ช่องเปิดโล่งไม่มีบาน (เช่น ซุ้มโค้งทางเข้า) */
  open?: boolean;
}

export interface PlanFloor {
  level: number;
  name: L3;
  spaces: PlanSpace[];
  doors: PlanDoor[];
  /** หน้าต่าง: ช่วงบนผนังนอก [x1,y1,x2,y2] */
  windows: [number, number, number, number][];
  columns: [number, number][];
  /** บันได: กรอบ + ทิศ (up = ขึ้นไปชั้นถัดไป) */
  stairs: {
    x: number;
    y: number;
    w: number;
    h: number;
    dir: 'up' | 'down';
    label: L3;
    /** ชานพักปลายบันได (ติดผนัง) */
    landing?: { x: number; y: number; w: number; h: number };
    /** วางป้ายชื่อทางซ้ายของบันได */
    labelLeft?: boolean;
  }[];
  /** กรอบอาคารของชั้นนี้ (ผังที่สร้างจากห้องจริงกำหนดเอง ถ้าไม่มีใช้ OUTLINE) */
  outline?: [number, number][];
  /** โครงสร้างไม้หลังคา (เส้นทแยง) ใช้ในห้องใต้หลังคา */
  trusses?: [number, number, number, number][];
}

/** กรอบอาคารภายนอก (รูปหลายเหลี่ยมปิด) — มุขกลางยื่นออกด้านหน้า */
export const OUTLINE: [number, number][] = [
  [6, 8],
  [94, 8],
  [94, 40],
  [62, 40],
  [62, 47],
  [38, 47],
  [38, 40],
  [6, 40],
];

const WINDOWS_COMMON: [number, number, number, number][] = [
  // ผนังด้านหลัง (เหนือ)
  [9, 8, 17, 8],
  [23, 8, 31, 8],
  [42, 8, 58, 8],
  [69, 8, 77, 8],
  [83, 8, 91, 8],
  // ผนังข้างตะวันตก / ตะวันออก
  [6, 12, 6, 18],
  [6, 25, 6, 31],
  [94, 12, 94, 18],
  [94, 25, 94, 31],
];

const arcadeColumns = (xs: number[]): [number, number][] => xs.map((x) => [x, 40]);

export const FLOORS: PlanFloor[] = [
  {
    level: 1,
    name: { th: 'ชั้น 1', en: 'Ground floor', zh: '一楼' },
    spaces: [
      // ----- แกนกลาง: โถงนิทรรศการ -----
      { id: 'arched', kind: 'hall', x: 34, y: 22, w: 32, h: 18, zone: 'arched-hall', label: { th: 'โถงซุ้มโค้ง', en: 'Arched Hall', zh: '拱廊大厅' }, fontSize: 2.2 },
      { id: 'stairhall', kind: 'hall', x: 34, y: 8, w: 32, h: 14, zone: 'staircase-hall', label: { th: 'โถงบันได', en: 'Staircase Hall', zh: '楼梯大厅' }, fontSize: 2.2, labelY: 20 },
      { id: 'porch', kind: 'porch', x: 38, y: 40, w: 24, h: 7, label: { th: 'ซุ้มโค้งทางเข้า', en: 'Entrance Portico', zh: '入口拱廊' } },
      // ----- ปีกตะวันตก -----
      { id: 'w1', kind: 'office', x: 6, y: 8, w: 14, h: 14, label: { th: 'ห้องทำงาน', en: 'Office', zh: '办公室' } },
      { id: 'w2', kind: 'office', x: 20, y: 8, w: 14, h: 14, label: { th: 'ห้องประชุม', en: 'Meeting Room', zh: '会议室' } },
      { id: 'w3', kind: 'office', x: 6, y: 22, w: 14, h: 12, label: { th: 'ห้องธุรการ', en: 'Admin', zh: '行政室' } },
      { id: 'w4', kind: 'office', x: 20, y: 22, w: 14, h: 12, label: { th: 'ห้องเอกสาร', en: 'Archive', zh: '档案室' } },
      { id: 'wv', kind: 'veranda', x: 6, y: 34, w: 28, h: 6, label: { th: 'ระเบียงซุ้มโค้ง', en: 'Arcade', zh: '拱廊' } },
      // ----- ปีกตะวันออก -----
      { id: 'e1', kind: 'office', x: 66, y: 8, w: 14, h: 14, label: { th: 'ห้องทำงาน', en: 'Office', zh: '办公室' } },
      { id: 'e2', kind: 'office', x: 80, y: 8, w: 14, h: 14, label: { th: 'ห้องทำงาน', en: 'Office', zh: '办公室' } },
      { id: 'e3', kind: 'office', x: 66, y: 22, w: 14, h: 12, label: { th: 'ห้องธุรการ', en: 'Admin', zh: '行政室' } },
      { id: 'e4', kind: 'service', x: 80, y: 22, w: 14, h: 12, label: { th: 'ห้องน้ำ', en: 'Restrooms', zh: '洗手间' } },
      { id: 'ev', kind: 'veranda', x: 66, y: 34, w: 28, h: 6, label: { th: 'ระเบียงซุ้มโค้ง', en: 'Arcade', zh: '拱廊' } },
    ],
    doors: [
      // ทางเข้าหลัก (ซุ้มโค้ง → โถงซุ้มโค้ง) และช่องเปิดระหว่างโถง
      { x: 44, y: 40, w: 12, o: 'h', open: true },
      { x: 44, y: 22, w: 12, o: 'h', open: true },
      // โถงบันได ↔ ห้องปีกซ้าย-ขวา
      { x: 34, y: 13, w: 2.6, o: 'v', side: -1, hinge: 'start' },
      { x: 66, y: 13, w: 2.6, o: 'v', side: 1, hinge: 'start' },
      // โถงซุ้มโค้ง ↔ ห้องปีก
      { x: 34, y: 27, w: 2.6, o: 'v', side: -1, hinge: 'start' },
      { x: 66, y: 27, w: 2.6, o: 'v', side: 1, hinge: 'start' },
      // ห้องปีก ↔ ห้องปีก
      { x: 19, y: 14, w: 2.6, o: 'v', side: 1, hinge: 'start' },
      { x: 81, y: 14, w: 2.6, o: 'v', side: -1, hinge: 'start' },
      { x: 12, y: 22, w: 2.6, o: 'h', side: -1, hinge: 'start' },
      { x: 26, y: 22, w: 2.6, o: 'h', side: -1, hinge: 'start' },
      { x: 72, y: 22, w: 2.6, o: 'h', side: -1, hinge: 'start' },
      { x: 86, y: 22, w: 2.6, o: 'h', side: -1, hinge: 'start' },
      // ห้องปีก → ระเบียงซุ้มโค้ง
      { x: 11, y: 34, w: 2.6, o: 'h', side: 1, hinge: 'start' },
      { x: 25, y: 34, w: 2.6, o: 'h', side: 1, hinge: 'start' },
      { x: 73, y: 34, w: 2.6, o: 'h', side: 1, hinge: 'start' },
      { x: 87, y: 34, w: 2.6, o: 'h', side: 1, hinge: 'start' },
    ],
    windows: WINDOWS_COMMON,
    columns: [...arcadeColumns([8, 13, 18, 23, 28, 33, 67, 72, 77, 82, 87, 92]), [40, 47], [60, 47]],
    // บันไดไม้ใหญ่ชิดผนังตะวันออกของโถง ขึ้นไปทางผนังหลัง จบที่ชานพัก (ตรงกับห้อง 3 มิติ)
    stairs: [{ x: 60.6, y: 12.9, w: 5.2, h: 5.6, dir: 'up', label: { th: 'ขึ้นชั้น 2', en: 'Up to floor 2', zh: '上二楼' }, landing: { x: 60.6, y: 8.3, w: 5.2, h: 4.6 }, labelLeft: true }],
  },
  {
    level: 2,
    name: { th: 'ชั้น 2', en: 'Upper floor', zh: '二楼' },
    spaces: [
      { id: 'stairlanding', kind: 'hall', x: 34, y: 8, w: 32, h: 14, label: { th: 'ชานพักบันได', en: 'Stair Landing', zh: '楼梯平台' }, fontSize: 2.1, labelY: 20 },
      { id: 'upperhall', kind: 'hall', x: 34, y: 22, w: 32, h: 18, label: { th: 'โถงชั้นบน', en: 'Upper Hall', zh: '二楼大厅' }, fontSize: 2.2 },
      { id: 'balcony', kind: 'porch', x: 38, y: 40, w: 24, h: 7, label: { th: 'ระเบียงหน้า', en: 'Front Balcony', zh: '前阳台' } },
      { id: 'attic', kind: 'timber', x: 6, y: 8, w: 28, h: 26, zone: 'timber-hall', label: { th: 'ห้องใต้หลังคาไม้', en: 'Timber Attic Hall', zh: '木结构阁楼厅' }, fontSize: 2.4 },
      { id: 'wv2', kind: 'veranda', x: 6, y: 34, w: 28, h: 6, label: { th: 'ระเบียงชั้นบน', en: 'Upper Veranda', zh: '二楼走廊' } },
      { id: 'e1', kind: 'office', x: 66, y: 8, w: 14, h: 14, label: { th: 'ห้องประชุมใหญ่', en: 'Conference', zh: '大会议室' }, fontSize: 1.7 },
      { id: 'e2', kind: 'office', x: 80, y: 8, w: 14, h: 14, label: { th: 'ห้องทำงาน', en: 'Office', zh: '办公室' } },
      { id: 'e3', kind: 'office', x: 66, y: 22, w: 14, h: 12, label: { th: 'ห้องพักผ่อน', en: 'Lounge', zh: '休息室' } },
      { id: 'e4', kind: 'service', x: 80, y: 22, w: 14, h: 12, label: { th: 'ห้องน้ำ', en: 'Restrooms', zh: '洗手间' } },
      { id: 'ev2', kind: 'veranda', x: 66, y: 34, w: 28, h: 6, label: { th: 'ระเบียงชั้นบน', en: 'Upper Veranda', zh: '二楼走廊' } },
    ],
    doors: [
      { x: 44, y: 22, w: 12, o: 'h', open: true },
      { x: 44, y: 40, w: 12, o: 'h', side: 1, hinge: 'start', open: true },
      { x: 34, y: 14, w: 3, o: 'v', side: -1, hinge: 'start' },
      { x: 66, y: 14, w: 3, o: 'v', side: 1, hinge: 'start' },
      { x: 34, y: 28, w: 3, o: 'v', side: -1, hinge: 'start' },
      { x: 66, y: 28, w: 3, o: 'v', side: 1, hinge: 'start' },
      { x: 81, y: 14, w: 2.6, o: 'v', side: -1, hinge: 'start' },
      { x: 72, y: 22, w: 2.6, o: 'h', side: -1, hinge: 'start' },
      { x: 86, y: 22, w: 2.6, o: 'h', side: -1, hinge: 'start' },
      { x: 73, y: 34, w: 2.6, o: 'h', side: 1, hinge: 'start' },
      { x: 87, y: 34, w: 2.6, o: 'h', side: 1, hinge: 'start' },
      { x: 18, y: 34, w: 3, o: 'h', side: 1, hinge: 'start' },
    ],
    windows: WINDOWS_COMMON,
    columns: [...arcadeColumns([8, 13, 18, 23, 28, 33, 67, 72, 77, 82, 87, 92]), [40, 47], [60, 47]],
    stairs: [{ x: 60.6, y: 12.9, w: 5.2, h: 5.6, dir: 'down', label: { th: 'ลงชั้น 1', en: 'Down to floor 1', zh: '下一楼' }, landing: { x: 60.6, y: 8.3, w: 5.2, h: 4.6 }, labelLeft: true }],
    // โครงหลังคาไม้ (ขื่อ/ตะเข้) ในห้องใต้หลังคา
    trusses: [
      [6, 8, 20, 34],
      [34, 8, 20, 34],
      [6, 21, 34, 21],
      [13, 8, 13, 34],
      [27, 8, 27, 34],
    ],
  },
];

export const floorByLevel = (level: number) => FLOORS.find((f) => f.level === level);

/** ทุกชั้นของอาคารตามผัง */
export const PLAN_LEVELS = FLOORS.map((f) => f.level);
