import type { Room } from '@/types';
import type { PlanDoor, PlanFloor, PlanSpace } from './buildingPlan';
import { zoneCodeOf } from '@/utils/zoneCode';

/**
 * สร้างผังอาคาร (SVG viewBox 0 0 100 56) จากห้องจริงของนิทรรศการ — ไม่ต้องวาดผังด้วยมือ
 *  - 1 ห้อง = 1 กล่อง วางตามพิกัดจริงของห้องในฉาก 3 มิติ แยกตามชั้น (floor_level)
 *  - ประตูเปิดโล่งวาดระหว่างห้องที่เรียงต่อกันและอยู่ติดกัน
 *  - ชื่อบนผังเป็น "โซนที่ N" สั้น ๆ (ชื่อเต็มอยู่ในรายการโซนข้างผัง)
 * เมื่อได้แบบแปลนอาคารจริง ให้แทนที่ด้วยผังที่วาดเอง (data/buildingPlan.ts) ได้
 */
const BOX = { x: 7, y: 9, w: 86, h: 36 };

/** ป้ายบนผัง: รหัสโซน (1.1) ถ้ามี ไม่งั้นใช้ชื่อสั้น ๆ (ชื่อห้องแปลตามภาษาที่เลือกมาแล้ว) */
const label = (name: string) => {
  const code = zoneCodeOf(name);
  const t = code ?? (name.length > 9 ? `${name.slice(0, 8)}…` : name);
  return { th: t, en: t, zh: t };
};

export function planFromRooms(rooms: Room[]): PlanFloor[] {
  const levels = [...new Set(rooms.map((r) => r.floor_level))].sort((a, b) => a - b);
  return levels.map((level): PlanFloor => {
    const list = rooms.filter((r) => r.floor_level === level).sort((a, b) => a.display_order - b.display_order);

    // ระยะห่างระหว่างศูนย์กลางห้อง (ช่องต่อห้อง) — ใช้ขยายกล่องให้ชิดกันเหมือนห้องที่ต่อกันจริง
    const gaps = (key: 'position_x' | 'position_z') => {
      const v = [...new Set(list.map((r) => r[key]))].sort((a, b) => a - b);
      const d = v.slice(1).map((x, i) => x - v[i]);
      return d.length ? Math.min(...d) : 0;
    };
    const cellW = gaps('position_x') || list[0].size_width + 4;
    const cellH = gaps('position_z') || list[0].size_height + 8;

    const minX = Math.min(...list.map((r) => r.position_x)) - cellW / 2;
    const maxX = Math.max(...list.map((r) => r.position_x)) + cellW / 2;
    const minZ = Math.min(...list.map((r) => r.position_z)) - cellH / 2;
    const maxZ = Math.max(...list.map((r) => r.position_z)) + cellH / 2;
    const s = Math.min(BOX.w / (maxX - minX), BOX.h / (maxZ - minZ));
    const ox = BOX.x + (BOX.w - (maxX - minX) * s) / 2;
    const oy = BOX.y + (BOX.h - (maxZ - minZ) * s) / 2;

    const rect = (r: Room) => ({
      x: +(ox + (r.position_x - cellW / 2 - minX) * s).toFixed(2),
      y: +(oy + (r.position_z - cellH / 2 - minZ) * s).toFixed(2),
      w: +(cellW * s).toFixed(2),
      h: +(cellH * s).toFixed(2),
    });

    const spaces: PlanSpace[] = list.map((r) => ({
      id: r.id,
      kind: 'hall',
      ...rect(r),
      zone: r.slug,
      label: label(r.name),
      fontSize: 2.3,
    }));

    // ประตูระหว่างห้องที่เรียงต่อกันและอยู่ติดกัน
    // โถงเปิดโล่ง (ห้องชิดกันไม่มีผนังกั้น) ไม่วาดสัญลักษณ์ประตูระหว่างโซน
    const contiguous = cellW <= list[0].size_width + 0.5 && cellH <= list[0].size_height + 0.5;
    const doors: PlanDoor[] = [];
    for (let i = 1; !contiguous && i < list.length; i++) {
      const a = rect(list[i - 1]);
      const b = rect(list[i]);
      const dx = Math.abs(a.x - b.x);
      const dy = Math.abs(a.y - b.y);
      const dw = 3.4;
      if (dy < 0.5 && dx > 0.5) {
        const edge = Math.max(a.x, b.x);
        doors.push({ x: edge, y: +(a.y + a.h / 2 - dw / 2).toFixed(2), w: dw, o: 'v', open: true });
      } else if (dx < 0.5 && dy > 0.5) {
        const edge = Math.max(a.y, b.y);
        doors.push({ x: +(a.x + a.w / 2 - dw / 2).toFixed(2), y: edge, w: dw, o: 'h', open: true });
      }
    }

    const pad = 1.2;
    const x1 = Math.min(...spaces.map((p) => p.x)) - pad;
    const y1 = Math.min(...spaces.map((p) => p.y)) - pad;
    const x2 = Math.max(...spaces.map((p) => p.x + p.w)) + pad;
    const y2 = Math.max(...spaces.map((p) => p.y + p.h)) + pad;

    return {
      level,
      name: { th: `ชั้น ${level}`, en: `Floor ${level}`, zh: `${level}楼` },
      spaces,
      doors,
      windows: [],
      columns: [],
      stairs: [],
      outline: [
        [x1, y1],
        [x2, y1],
        [x2, y2],
        [x1, y2],
      ],
    };
  });
}
