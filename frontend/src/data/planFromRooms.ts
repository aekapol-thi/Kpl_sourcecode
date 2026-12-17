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

/**
 * ป้ายบนผัง: รหัสโซน (1.1) ถ้ามี ไม่งั้นใช้ชื่อส่วนแรก (ก่อน " · ") ย่อขนาดตัวอักษรให้พอดีกล่อง ยาวเกินจริง ๆ จึงตัดท้าย
 * (ชื่อห้องแปลตามภาษาที่เลือกมาแล้ว)
 */
const label = (name: string, boxW = 12) => {
  const code = zoneCodeOf(name);
  let t = code ?? name.split(/\s+[—–·-]\s+/)[0];
  const room = Math.max(4, boxW - 1.6);
  const fontSize = Math.max(1.4, Math.min(2.3, room / (t.length * 0.58)));
  const max = Math.floor(room / (fontSize * 0.58));
  if (t.length > max) t = `${t.slice(0, Math.max(3, max - 1))}…`;
  return { text: { th: t, en: t, zh: t }, fontSize: +fontSize.toFixed(2) };
};

/** ห้องที่ผนังติดกันพอดี: 'v' = ติดกันซ้าย-ขวา (ผนังร่วมเป็นแนวตั้งบนผัง) · 'h' = ติดกันบน-ล่าง · null = ไม่ติด (ซ้อนทับกันตามอีกแกนอย่างน้อย 0.5 ม.) */
const touching = (a: Room, b: Room): 'v' | 'h' | null => {
  const dx = Math.abs(a.position_x - b.position_x);
  const dz = Math.abs(a.position_z - b.position_z);
  const ex = (a.size_width + b.size_width) / 2;
  const ez = (a.size_height + b.size_height) / 2;
  if (Math.abs(dx - ex) < 0.6 && dz < 0.6) return 'v';
  if (Math.abs(dz - ez) < 0.6 && dx < 0.6) return 'h';
  return null;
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
    // ห้องชิดกันทั้งชั้น (ขนาดห้องต่างกันได้) → วาดตามขนาดจริง · ไม่งั้นใช้ช่องกริดขนาดเท่ากัน
    // (ผังหลายแถว: ทุกห้องต้องติดกับห้องอื่นอย่างน้อยหนึ่งห้อง)
    const contiguous = list.length === 1 || list.every((r) => list.some((o) => o !== r && touching(o, r)));
    const cellW = gaps('position_x') || list[0].size_width + 4;
    const cellH = gaps('position_z') || list[0].size_height + 8;
    const sizeOf = (r: Room) => (contiguous ? { w: r.size_width, h: r.size_height } : { w: cellW, h: cellH });

    const minX = Math.min(...list.map((r) => r.position_x - sizeOf(r).w / 2));
    const maxX = Math.max(...list.map((r) => r.position_x + sizeOf(r).w / 2));
    const minZ = Math.min(...list.map((r) => r.position_z - sizeOf(r).h / 2));
    const maxZ = Math.max(...list.map((r) => r.position_z + sizeOf(r).h / 2));
    const s = Math.min(BOX.w / (maxX - minX), BOX.h / (maxZ - minZ));
    const ox = BOX.x + (BOX.w - (maxX - minX) * s) / 2;
    const oy = BOX.y + (BOX.h - (maxZ - minZ) * s) / 2;

    const rect = (r: Room) => {
      const z = sizeOf(r);
      return {
        x: +(ox + (r.position_x - z.w / 2 - minX) * s).toFixed(2),
        y: +(oy + (r.position_z - z.h / 2 - minZ) * s).toFixed(2),
        w: +(z.w * s).toFixed(2),
        h: +(z.h * s).toFixed(2),
      };
    };

    const spaces: PlanSpace[] = list.map((r) => {
      const box = rect(r);
      const l = label(r.name, box.w);
      return { id: r.id, kind: 'hall', ...box, zone: r.slug, label: l.text, fontSize: l.fontSize };
    });

    // ประตูโค้งกึ่งกลางผนังร่วมของห้องที่ติดกัน (ผังหลายแถว)
    const doors: PlanDoor[] = [];
    if (contiguous) {
      const dw = 3.4;
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const kind = touching(list[i], list[j]);
          if (!kind) continue;
          const a = rect(list[i]);
          const b = rect(list[j]);
          if (kind === 'v') {
            const lo = Math.max(a.y, b.y);
            const hi = Math.min(a.y + a.h, b.y + b.h);
            doors.push({ x: Math.max(a.x, b.x), y: +((lo + hi) / 2 - dw / 2).toFixed(2), w: dw, o: 'v', open: true });
          } else {
            const lo = Math.max(a.x, b.x);
            const hi = Math.min(a.x + a.w, b.x + b.w);
            doors.push({ x: +((lo + hi) / 2 - dw / 2).toFixed(2), y: Math.max(a.y, b.y), w: dw, o: 'h', open: true });
          }
        }
      }
    }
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
