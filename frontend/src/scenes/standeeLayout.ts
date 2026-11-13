import type { DoorDef, Exhibit, Room } from '@/types';
import { blockedWalls, styleOf, wallOpenings } from './interiors';

/**
 * การจัดวางภาพบนผนัง — ใช้ร่วมกันระหว่างฉาก 3 มิติ (ExhibitFrameLayer) และตัวจัดวางใน Admin Portal
 * ผนัง: 0 = หลัง (เหนือ) · 1 = ซ้าย (ตะวันตก) · 2 = ขวา (ตะวันออก) · 3 = หน้า (ใต้)
 * t = ตำแหน่งตามแนวผนังเป็นเมตร วัดจากกึ่งกลางผนัง (ทิศทางตามแกนของผนังนั้น)
 */
export const CORNER_MARGIN = 1.4;
export const STANDEE_GAP = 0.38;
export const PANEL_MAX_WIDTH = 2.8;
export const PANEL_MAX_HEIGHT = 3.0;
export const WALL_PANEL_HEIGHT = 1.6; // ความสูงมาตรฐานของภาพแขวนผนัง
export const WALL_DEFAULT_Y = 1.7; // ระดับสายตา

export interface WallBasis {
  /** ผนังหันออกด้านใด: ระยะของผนัง (เมตร) */
  length: number;
  /** จุดกึ่งกลางผิวผนังด้านใน (x, z) */
  cx: number;
  cz: number;
  /** แนวยาวของผนัง (x, z) และทิศหันออกเข้ากลางห้อง */
  ax: number;
  az: number;
  nx: number;
  nz: number;
  rotY: number;
}

export function wallBasis(room: Room): WallBasis[] {
  const { position_x: x, position_z: z, size_width: w, size_height: d } = room;
  const i = 0.1; // ผนังหนา 0.2m
  return [
    { length: w, cx: x, cz: z - d / 2 + i, ax: 1, az: 0, nx: 0, nz: 1, rotY: 0 },
    { length: d, cx: x - w / 2 + i, cz: z, ax: 0, az: -1, nx: 1, nz: 0, rotY: Math.PI / 2 },
    { length: d, cx: x + w / 2 - i, cz: z, ax: 0, az: 1, nx: -1, nz: 0, rotY: -Math.PI / 2 },
    { length: w, cx: x, cz: z + d / 2 - i, ax: -1, az: 0, nx: 0, nz: -1, rotY: Math.PI },
  ];
}

export interface SlotPlacement {
  wall: number;
  t: number;
  /** ความกว้างสูงสุดของกรอบ (เมตร) เมื่อยังไม่ได้กำหนดขนาดเอง */
  maxWidth: number;
  /** Admin กำหนดตำแหน่งเอง */
  manual: boolean;
  /** Admin กำหนดความกว้างกรอบเอง */
  fixedWidth: number | null;
  /** ตั้งบนขาตั้ง หรือแขวนติดผนัง */
  mount: 'standee' | 'wall';
  /** ความสูงกึ่งกลางภาพ (เมตร) สำหรับภาพติดผนัง */
  centerY: number | null;
}

export const isManual = (e: Pick<Exhibit, 'layout_wall' | 'layout_offset'>) =>
  e.layout_wall != null && e.layout_offset != null;

export function wallPoint(b: WallBasis, t: number, gap = STANDEE_GAP): [number, number] {
  return [b.cx + b.ax * t + b.nx * gap, b.cz + b.az * t + b.nz * gap];
}

/**
 * ประตูของห้อง: ถ้า Admin กำหนดเอง (room.doors เป็นอาร์เรย์) ใช้ตามนั้น (ไม่มีเลยก็ได้)
 * ไม่เช่นนั้นใช้แบบอัตโนมัติเดิมของห้องตัวอย่าง = ผนังหน้า ไปห้องก่อนหน้า/ถัดไป (ไม่รวมห้องที่ Admin สร้างเอง)
 */
export function resolveDoors(rooms: Room[], room: Room): DoorDef[] {
  if (Array.isArray(room.doors)) return room.doors;
  const base = rooms.filter((r) => !r.is_custom);
  const idx = base.findIndex((r) => r.id === room.id);
  if (idx < 0) return [];
  const targets = [base[idx - 1], base[idx + 1]].filter(Boolean) as Room[];
  const spacing = 0.75 + 0.25;
  // ผนังหน้าแกนกลับด้าน: ห้องก่อนหน้าอยู่ซ้ายมือผู้ชม (t เป็นลบ)
  return targets.map((to, k) => ({ wall: 3, offset: targets.length > 1 ? (k === 0 ? -spacing : spacing) : 0, to_room_id: to.id }));
}

const CLEAR = 0.45; // เว้นข้างประตู/ซุ้มโค้งข้างละ 0.45 ม.

/**
 * ช่วงของแต่ละผนัง (t เป็นเมตรจากกึ่งกลาง) ที่ไม่ควรวางภาพอัตโนมัติทับ: ประตูทางไปห้องอื่น ประตูตกแต่ง และซุ้มโค้ง
 * (หน้าต่างให้ภาพบังได้ จึงไม่นับ)
 */
export function blockedZones(room: Room, doors: DoorDef[], withWindows = false): [number, number][][] {
  const zones: [number, number][][] = [[], [], [], []];
  const { openings } = wallOpenings(room);
  openings.forEach((list, wi) =>
    list.filter((o) => withWindows || o.kind !== 'window').forEach((o) => zones[wi].push([o.u - o.w / 2 - CLEAR, o.u + o.w / 2 + CLEAR]))
  );
  for (const d of doors) zones[d.wall]?.push([d.offset - 0.75 - CLEAR, d.offset + 0.75 + CLEAR]);
  return zones;
}

/** ตำแหน่งของชิ้นงานทุกชิ้นในห้อง: ที่ Admin กำหนดเองใช้ตามนั้น ที่เหลือกระจายอัตโนมัติรอบผนังที่วางได้ */
export function computeRoomLayout(room: Room, exhibits: Exhibit[], doors: DoorDef[] = []): Map<string, SlotPlacement> {
  const out = new Map<string, SlotPlacement>();
  const walls = wallBasis(room);
  const list = exhibits.slice().sort((a, b) => a.display_order - b.display_order);

  for (const ex of list) {
    if (!isManual(ex)) continue;
    const wall = ex.layout_wall as number;
    const half = walls[wall].length / 2;
    out.set(ex.id, {
      wall,
      t: Math.max(-half + 0.5, Math.min(half - 0.5, ex.layout_offset as number)),
      maxWidth: PANEL_MAX_WIDTH,
      manual: true,
      fixedWidth: ex.layout_width ?? null,
      mount: ex.layout_mount === 'wall' ? 'wall' : 'standee',
      centerY: ex.layout_height ?? null,
    });
  }

  const blocked = blockedWalls(styleOf(room));
  const allowed = [0, 1, 2, 3].filter((w) => !blocked.has(w));
  const zones = blockedZones(room, doors);
  const zonesWithWindows = blockedZones(room, doors, true);
  const perWall: Exhibit[][] = [[], [], [], []];
  list.filter((e) => !isManual(e)).forEach((ex, i) => perWall[allowed[i % allowed.length]].push(ex));
  perWall.forEach((items, wi) => {
    if (!items.length) return;
    const usable = walls[wi].length - CORNER_MARGIN * 2;
    // แบ่งตำแหน่งเฉพาะช่วงที่ไม่ชนประตู/ซุ้มโค้ง
    let free: [number, number][] = [[-usable / 2, usable / 2]];
    // ภาพแขวนผนังจะบังหน้าต่างไม่ได้ (ต่างจากบอร์ดตั้งพื้นที่ยืนหน้าหน้าต่างได้) — ให้หลบหน้าต่างด้วย
    const hasWallMounted = items.some((e) => e.layout_mount === 'wall');
    for (const [lo, hi] of (hasWallMounted ? zonesWithWindows : zones)[wi]) {
      free = free.flatMap(([a, b]) => (hi <= a || lo >= b ? [[a, b] as [number, number]] : ([[a, Math.min(b, lo)], [Math.max(a, hi), b]].filter(([x, y]) => y - x > 0.3) as [number, number][])));
    }
    if (!free.length) free = [[-usable / 2, usable / 2]];
    const totalFree = free.reduce((n, [a, b]) => n + (b - a), 0);
    const slot = totalFree / items.length;
    const along = (dist: number) => {
      let rest = dist;
      for (const [a, b] of free) {
        if (rest <= b - a) return a + rest;
        rest -= b - a;
      }
      return free[free.length - 1][1];
    };
    items.forEach((ex, j) => {
      out.set(ex.id, {
        wall: wi,
        t: along(slot * (j + 0.5)),
        maxWidth: Math.min(PANEL_MAX_WIDTH, slot * 0.85),
        manual: false,
        fixedWidth: ex.layout_width ?? null,
        mount: ex.layout_mount === 'wall' ? 'wall' : 'standee',
        centerY: ex.layout_height ?? null,
      });
    });
  });
  return out;
}
