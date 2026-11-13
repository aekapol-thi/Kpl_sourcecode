import type { Opening } from './interiors';

/**
 * หาช่วงว่างบนผนังสำหรับติดป้าย/แผ่นจารึก โดยหลบหน้าต่าง ประตู ซุ้มโค้ง (และช่วงอื่นที่สั่งหลบ)
 * ตำแหน่ง u วัดตามแนวผนังจากกึ่งกลาง (หน่วยเมตร) — เป็นระบบเดียวกับ wallOpenings / standeeLayout
 */
export interface Slot {
  /** ตำแหน่งกึ่งกลางของป้ายตามแนวผนัง */
  u: number;
  /** ความกว้างที่วางได้ (≤ ความกว้างที่ต้องการ) */
  w: number;
}

interface Options {
  /** ช่วงความสูงที่ป้ายครอบคลุม (เมตรจากพื้น) — ช่องเปิดที่ไม่ซ้อนในช่วงนี้ไม่ต้องหลบ */
  yMin: number;
  yMax: number;
  /** ระยะเว้นข้างช่องเปิด (เมตร) */
  margin?: number;
  /** ความกว้างขั้นต่ำที่ยอมรับ ถ้าที่ว่างแคบกว่านี้จะไม่วาง (คืน null) */
  min?: number;
  /** ช่วงอื่นที่ต้องหลบ [u1, u2] เช่น ประตูที่ Admin กำหนด */
  extra?: [number, number][];
}

export function findSlot(openings: Opening[], len: number, center: number, want: number, o: Options): Slot | null {
  const margin = o.margin ?? 0.22;
  const min = o.min ?? want;
  const blocked: [number, number][] = [];
  for (const op of openings) {
    if (op.y1 < o.yMin || op.y0 > o.yMax) continue; // ไม่ซ้อนกันในแนวตั้ง
    blocked.push([op.u - op.w / 2 - margin, op.u + op.w / 2 + margin]);
  }
  for (const [a, b] of o.extra ?? []) blocked.push([a, b]);

  // ผนังใช้ได้ตั้งแต่ขอบมุมเข้ามาเล็กน้อย
  let free: [number, number][] = [[-len / 2 + 0.35, len / 2 - 0.35]];
  for (const [lo, hi] of blocked) {
    free = free.flatMap(([a, b]) => {
      if (hi <= a || lo >= b) return [[a, b] as [number, number]];
      const parts: [number, number][] = [];
      if (lo - a > 0.05) parts.push([a, Math.min(b, lo)]);
      if (b - hi > 0.05) parts.push([Math.max(a, hi), b]);
      return parts;
    });
  }
  free = free.filter(([a, b]) => b - a >= min - 1e-6);
  if (!free.length) return null;

  // ช่วงที่ครอบตำแหน่งที่ต้องการ ถ้าไม่มี เลือกช่วงที่ใกล้ที่สุด
  const dist = ([a, b]: [number, number]) => (center >= a && center <= b ? 0 : Math.min(Math.abs(center - a), Math.abs(center - b)));
  const [a, b] = free.slice().sort((p, q) => dist(p) - dist(q))[0];
  const w = Math.min(want, b - a);
  return { u: Math.max(a + w / 2, Math.min(b - w / 2, center)), w };
}
