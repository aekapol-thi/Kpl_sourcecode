import * as THREE from 'three';
import type { Room } from '@/types';
import { openWalls } from './gallery';
import { styleOf } from './interiors';
import { loadFloraModel } from './gardenFlora';
import { withBase } from '@/utils/base';

const LOD_NEAR = 6; // ม.
const LOD_FAR = 24; // ม.
const MODEL_H = 0.5; // ความสูงรวมของพุ่ม (ม.) — ความลึกประมาณ 0.6 ม.

/**
 * พุ่มดอกไม้กั้นระหว่างโซน (โถงเปิดโล่งไม่มีผนังกั้น): ราวกระถางไม้เตี้ย ขอบทองเหลือง ปลูกพุ่มใบเขียวประดับดอกไม้ในพระนาม
 * (ช้างชมพู บัว แวนด้า รองเท้านารี บุหรง) สูงราว 0.9 ม. — มองข้ามไปเห็นโซนถัดไปได้
 *
 * ทางเดิน: เว้นช่องกลางแนวกั้นกว้าง HEDGE_OPENING ม. ทุกแนว (เนื้อหาของนิทรรศการเว้นไม่วางบอร์ดตรงช่องนี้)
 * การชน: พุ่มเตี้ยกว่าระดับสายตา ray ชนไม่ถูก จึงใช้ "กล่องกั้น" (userData.barrier) ซึ่งเดินไถลเลียบได้
 */
export const HEDGE_OPENING = 3.2;
const HALF_W = 0.25; // ครึ่งความกว้างราวกระถาง
const TROUGH_H = 0.3;
const END_INSET = 0.12; // ปลายพุ่มเว้นจากผนังนอก (ปิดช่องแคบ ๆ ไม่ให้ใครลอดผ่านผิดที่)

const FLOWERS = [0xf08cb4, 0xfbe9f1, 0xb98be0, 0xff9f5a, 0xf6d56a, 0xfdfdfd];
const LEAVES = [0x2f6b3c, 0x3b7d47, 0x275c33, 0x4a8a4f];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Seg {
  /** แนวกั้นขนานแกน: 'x' = ยาวตามแกน x (ค่า fixed คือ z) · 'z' = ยาวตามแกน z (fixed คือ x) */
  axis: 'x' | 'z';
  fixed: number;
  s0: number;
  s1: number;
}

function segmentsOf(rooms: Room[]): Seg[] {
  const out: Seg[] = [];
  for (const r of rooms) {
    if (styleOf(r) !== 'gallery') continue;
    const open = openWalls(r, rooms);
    const half = (len: number) => len / 2 - END_INSET;
    const split = (axis: 'x' | 'z', fixed: number, mid: number, len: number) => {
      const o = HEDGE_OPENING / 2;
      out.push({ axis, fixed, s0: mid - half(len), s1: mid - o }, { axis, fixed, s0: mid + o, s1: mid + half(len) });
    };
    // แนวที่ใช้ร่วมกันของสองห้อง สร้างครั้งเดียว: ฝั่งเหนือ (0) และฝั่งตะวันตก (1) ของห้องนี้
    if (open[0]) split('x', r.position_z - r.size_height / 2, r.position_x, r.size_width);
    if (open[1]) split('z', r.position_x - r.size_width / 2, r.position_z, r.size_height);
  }
  return out;
}

export function buildZoneHedges(rooms: Room[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'zone-hedges';
  const segs = segmentsOf(rooms);
  if (!segs.length) return group;

  const rand = rng(20261119);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const col = new THREE.Color();

  const trough: THREE.Matrix4[] = [];
  const trim: THREE.Matrix4[] = [];
  const leaves: Array<{ m: THREE.Matrix4; c: number }> = [];
  const blooms: Array<{ m: THREE.Matrix4; c: number }> = [];

  for (const s of segs) {
    const len = s.s1 - s.s0;
    if (len < 0.5) continue;
    const mid = (s.s0 + s.s1) / 2;
    const at = (along: number, lateral: number, y: number) =>
      s.axis === 'x' ? pos.set(along, y, s.fixed + lateral) : pos.set(s.fixed + lateral, y, along);
    const boxM = (w: number, h: number, y: number) => {
      at(mid, 0, y);
      scl.set(s.axis === 'x' ? len : w, h, s.axis === 'x' ? w : len);
      return new THREE.Matrix4().compose(pos.clone(), q.identity(), scl);
    };
    trough.push(boxM(HALF_W * 2, TROUGH_H, TROUGH_H / 2));
    trim.push(boxM(HALF_W * 2 + 0.04, 0.025, TROUGH_H + 0.0125));

    // พุ่มใบ: ก้อนกลมแป้นเรียงตามแนว สองแถว สองชั้น
    for (let a = s.s0 + 0.15; a <= s.s1 - 0.1; a += 0.27) {
      for (const lat of [-0.1, 0.1]) {
        for (const lay of [0, 1]) {
          const rad = 0.2 + rand() * 0.07;
          const cy = TROUGH_H + 0.14 + lay * 0.26 + rand() * 0.06;
          at(a + (rand() - 0.5) * 0.12, lat + (rand() - 0.5) * 0.06, cy);
          scl.set(rad, rad * 0.86, rad);
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI * 2);
          const c = new THREE.Color(LEAVES[Math.floor(rand() * LEAVES.length)]);
          c.offsetHSL(0, 0, (rand() - 0.5) * 0.05);
          leaves.push({ m: m4.compose(pos.clone(), q.clone(), scl.clone()).clone(), c: c.getHex() });
          // ดอกไม้บนผิวพุ่มด้านบนและด้านข้าง
          for (let k = 0; k < 4; k++) {
            const th = rand() * Math.PI * 2;
            const ph = Math.acos(0.15 + rand() * 0.85); // ครึ่งบนของทรงกลม
            const nx = Math.sin(ph) * Math.cos(th);
            const ny = Math.cos(ph);
            const nz = Math.sin(ph) * Math.sin(th);
            const fr = 0.05 + rand() * 0.035;
            const bp = pos.clone().add(new THREE.Vector3(nx * rad, ny * rad * 0.86, nz * rad));
            blooms.push({ m: new THREE.Matrix4().compose(bp, new THREE.Quaternion(), new THREE.Vector3(fr, fr * 0.8, fr)), c: FLOWERS[Math.floor(rand() * FLOWERS.length)] });
          }
        }
      }
    }

    // กล่องกั้นการเดิน (x,z) — เดินไถลเลียบพุ่มได้
    const marker = new THREE.Object3D();
    marker.userData.barrier =
      s.axis === 'x'
        ? new THREE.Box3(new THREE.Vector3(s.s0, 0, s.fixed - HALF_W), new THREE.Vector3(s.s1, 3, s.fixed + HALF_W))
        : new THREE.Box3(new THREE.Vector3(s.fixed - HALF_W, 0, s.s0), new THREE.Vector3(s.fixed + HALF_W, 3, s.s1));
    group.add(marker);
  }

  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, items: Array<{ m: THREE.Matrix4; c?: number }>) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m);
      if (it.c !== undefined) mesh.setColorAt(i, col.set(it.c));
    });
    mesh.count = items.length;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // เป็นของตกแต่ง: ไม่ให้ ray ตรวจการชนของผู้ชมสนใจ (ชนจริงใช้กล่องกั้น)
    mesh.raycast = () => {};
    return mesh;
  };

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const procedural = [
    inst(unitBox, new THREE.MeshStandardMaterial({ color: 0x4a3326, roughness: 0.6 }), trough.map((m) => ({ m }))),
    inst(unitBox, new THREE.MeshStandardMaterial({ color: 0xd4a850, roughness: 0.3, metalness: 0.85 }), trim.map((m) => ({ m }))),
    inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), leaves),
    inst(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), blooms),
  ];
  group.add(...procedural);

  // โมเดล 3 มิติจริง (hedge.glb: แปลงจาก Meshy ย่อเหลือ ~20k หน้า) เมื่อโหลดเสร็จแทนพุ่มที่สร้างจากโค้ด — ต่อเป็นท่อน ๆ ตามแนวกั้น
  // LOD: ใกล้ (<LOD_NEAR ม.) 80k หน้า · กลาง 20k หน้า · ไกลเกิน LOD_FAR ซ่อน — ไม่งั้นพุ่มทั้งหมดกว่า 2 ล้านหน้าทำให้ภาพกระตุกจนเดินไม่ได้
  void Promise.all([loadFloraModel(withBase('/models/flora/hedge-v2.glb'), MODEL_H), loadFloraModel(withBase('/models/flora/hedge-lod.glb'), MODEL_H)]).then(([m, lo]) => {
    if (!m) return;
    const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    // เก็บราวกระถางไม้ + ขอบทองเหลืองไว้เป็นฐาน (procedural[0..1]) เอาเฉพาะพุ่มใบ/ดอกที่สร้างจากโค้ดออก
    for (const p of procedural.slice(2)) {
      group.remove(p);
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    }
    segs.forEach((s, si) => {
      const len = s.s1 - s.s0;
      if (len < 0.5) return;
      const n = Math.max(1, Math.round(len / (size.x * 1.05)));
      const piece = len / n;
      for (let i = 0; i < n; i++) {
        const along = s.s0 + piece * (i + 0.5);
        const lod = new THREE.LOD();
        lod.addLevel(m.clone(), 0);
        if (lo) lod.addLevel(lo.clone(), LOD_NEAR);
        lod.addLevel(new THREE.Object3D(), LOD_FAR);
        lod.scale.set(piece / size.x, 1, 1);
        // หมุนสลับด้านเพื่อไม่ให้ซ้ำกันเป็นชุดเดียว; แนวแกน z หมุน 90°
        lod.rotation.y = (s.axis === 'z' ? Math.PI / 2 : 0) + ((si + i) % 2) * Math.PI;
        lod.position.set(s.axis === 'x' ? along : s.fixed, TROUGH_H - 0.02, s.axis === 'x' ? s.fixed : along); // วางบนกระถาง
        group.add(lod);
      }
    });
  });
  return group;
}
