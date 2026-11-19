import * as THREE from 'three';
import { loadFloraModel } from './gardenFlora';

/**
 * เฟอร์นิเจอร์และของตกแต่งห้องแกลเลอรี: ม้านั่งนุ่ม, กระถางต้นไม้มุมห้อง, โคมระย้า,
 * คานฝ้าไม้, แผงไม้ผนังช่วงล่าง, เส้นทองฝังพื้น — ทั้งหมดสร้างจากรูปทรงพื้นฐาน ไม่ใช้ไฟล์ภาพ
 * (ไม่วางตรงกลางห้องที่เป็นทางเดินหลัก และเว้นแนวผนังที่ติดบอร์ด)
 */

const mat = (color: number, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

const WOOD = mat(0x4a3326, 0.55);
const BRASS = mat(0xd2a24c, 0.3, 0.8);
const LEATHER = (c: number) => mat(c, 0.6);
const LEAF = [mat(0x2f6b3a, 0.8), mat(0x3d7f45, 0.8), mat(0x25572f, 0.8)];
const POT = mat(0xe9dfc9, 0.5);
const SOIL = mat(0x2b1d14, 1);
const LAMP = new THREE.MeshBasicMaterial({ color: 0xffe9bf, toneMapped: false });

function add(parent: THREE.Object3D, m: THREE.Mesh, x: number, y: number, z: number) {
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** ม้านั่งนุ่ม: เบาะหนังบนฐานไม้ + ขาทองเหลือง (ยาว len ม.) */
function bench(len: number, cushion: number): THREE.Group {
  const g = new THREE.Group();
  add(g, new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.5), WOOD), 0, 0.4, 0);
  add(g, new THREE.Mesh(new THREE.BoxGeometry(len - 0.06, 0.1, 0.44), LEATHER(cushion)), 0, 0.485, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.4, 10), BRASS), sx * (len / 2 - 0.12), 0.2, sz * 0.18);
    }
  }
  return g;
}

/** กระถางต้นไม้ใบยาวแบบต้นหมากเหลือง/เฟิร์น */
function planter(scale = 1): THREE.Group {
  const g = new THREE.Group();
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.3 * scale, 0.24 * scale, 0.55 * scale, 20), POT), 0, 0.275 * scale, 0);
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.31 * scale, 0.31 * scale, 0.04, 20), BRASS), 0, 0.56 * scale, 0);
  add(g, new THREE.Mesh(new THREE.CircleGeometry(0.27 * scale, 18), SOIL), 0, 0.575 * scale, 0).rotation.x = -Math.PI / 2;
  const leaf = new THREE.ConeGeometry(0.07 * scale, 1.25 * scale, 6, 1);
  leaf.translate(0, 0.625 * scale, 0);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(leaf, LEAF[i % 3]);
    const a = (i / n) * Math.PI * 2;
    const tilt = 0.28 + (i % 4) * 0.13;
    m.position.set(Math.cos(a) * 0.05 * scale, 0.58 * scale, Math.sin(a) * 0.05 * scale);
    m.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
    m.scale.set(1, 0.65 + (i % 3) * 0.22, 0.35);
    g.add(m);
  }
  return g;
}

/** โคมระย้าทรงกระบอกกลม: สายแขวน + ฝาทอง + ตัวโคมเรืองแสง */
function pendant(H: number): THREE.Group {
  const g = new THREE.Group();
  const drop = 1.1;
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, drop, 6), mat(0x222222)), 0, H - drop / 2, 0);
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24), BRASS), 0, H - drop, 0);
  add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.22, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9bf, toneMapped: false, side: THREE.DoubleSide })), 0, H - drop - 0.12, 0);
  add(g, new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), LAMP), 0, H - drop - 0.235, 0).rotation.x = Math.PI / 2;
  return g;
}

/** ความกว้างช่องประตูโค้งกลางผนังที่ติดโซนข้างเคียง (ม.) */
export const ARCH_W = 2.6;

interface Opts {
  w: number;
  d: number;
  cx: number;
  cz: number;
  H: number;
  open: [boolean, boolean, boolean, boolean];
  accent: number;
  line: number;
  seed: number;
  /** ห้องที่มีบันไดขึ้นชิดผนังตะวันออก: เว้นม้านั่งฝั่งตะวันออกและกระถางมุมตะวันออกเฉียงเหนือ */
  stairs?: boolean;
  /** ห้องพิเศษ (สวน) ไม่ใส่เฟอร์นิเจอร์กลางห้อง */
  skipFurniture: boolean;
}

export function addGalleryDecor(root: THREE.Group, o: Opts) {
  const { w, d, cx, cz, H, open, accent, line, seed } = o;
  const brass = new THREE.MeshStandardMaterial({ color: line, roughness: 0.35, metalness: 0.7 });

  // เส้นทองเหลืองฝังพื้นเป็นกรอบสี่เหลี่ยมในห้อง
  const inset = 0.6;
  const rail = (len: number, x: number, z: number, rotY: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.045), brass);
    m.rotation.set(-Math.PI / 2, 0, rotY);
    m.position.set(x, 0.008, z);
    root.add(m);
  };
  if (!o.skipFurniture) {
    rail(w - inset * 2, cx, cz - d / 2 + inset, 0);
    rail(w - inset * 2, cx, cz + d / 2 - inset, 0);
    rail(d - inset * 2, cx - w / 2 + inset, cz, Math.PI / 2);
    rail(d - inset * 2, cx + w / 2 - inset, cz, Math.PI / 2);
  }

  // คานฝ้าไม้ขวางห้อง + ขอบไฟซ่อนรอบห้อง
  const beamMat = mat(0x5b3f2c, 0.6);
  const nb = Math.max(2, Math.round(w / 4));
  for (let i = 1; i < nb; i++) {
    add(root, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, d - 0.2), beamMat), cx - w / 2 + (w / nb) * i, H - 0.09, cz);
  }

  // แผงไม้ผนังช่วงล่าง (wainscot) บนผนังจริงที่ไม่ใช่ผนังเปิด
  const wainMat = mat(0xd9c7a6, 0.65);
  const railMat = mat(0x6a4a33, 0.5);
  const walls = [
    { x: cx, z: cz - d / 2, len: w, rot: 0 },
    { x: cx - w / 2, z: cz, len: d, rot: Math.PI / 2 },
    { x: cx + w / 2, z: cz, len: d, rot: -Math.PI / 2 },
    { x: cx, z: cz + d / 2, len: w, rot: Math.PI },
  ];
  walls.forEach((wl, i) => {
    const g = new THREE.Group();
    g.position.set(wl.x, 0, wl.z);
    g.rotation.y = wl.rot;
    // ผนังที่มีประตูโค้ง (ติดโซนอื่น): แผงไม้แยกสองท่อนซ้าย-ขวา เว้นช่องประตูกลางผนัง
    const spans: Array<[number, number]> = open[i]
      ? [[-wl.len / 2 + 0.05, -ARCH_W / 2 - 0.22], [ARCH_W / 2 + 0.22, wl.len / 2 - 0.05]]
      : [[-wl.len / 2 + 0.05, wl.len / 2 - 0.05]];
    for (const [a, b] of spans) {
      const len = b - a;
      const mid = (a + b) / 2;
      add(g, new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.025), wainMat), mid, 0.6, 0.115);
      add(g, new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.05, 0.05), railMat), mid, 1.1, 0.125);
      // กรอบแผงตั้ง ทุก ๆ 1.6 ม.
      for (let x = a + 1.6; x < b - 0.3; x += 1.6) {
        add(g, new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), railMat), x, 0.6, 0.125);
      }
    }
    root.add(g);
  });

  // กระถางต้นไม้ที่มุมห้องทั้งสี่ (ผนังครบทุกด้านแล้ว)
  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  corners.forEach(([sx, sz], i) => {
    if (o.stairs && sx === 1 && sz === -1) return;
    const p = planter(1 + ((seed + i) % 3) * 0.12);
    p.position.set(cx + sx * (w / 2 - 0.65), 0, cz + sz * (d / 2 - 0.65));
    p.rotation.y = (seed + i) * 0.9;
    root.add(p);
    // โมเดล 3 มิติจริง (มอนสเตอร่า ย่อขนาดแล้ว) แทนต้นไม้ที่สร้างจากโค้ดเมื่อโหลดเสร็จ
    void loadFloraModel('/models/flora/monstera.glb', 1.5 + ((seed + i) % 3) * 0.12).then((m) => {
      if (!m) return;
      const inst = m.clone();
      inst.position.copy(p.position);
      inst.rotation.y = (seed + i) * 1.3;
      root.remove(p);
      root.add(inst);
    });
  });

  if (o.skipFurniture) return;

  // ม้านั่งนุ่มสองตัว หันหน้าเข้าผนังหลัง (นั่งชมบอร์ด) — วางห่างทางเดินกลางห้อง
  const cushion = accent;
  for (const sx of [-1, 1]) {
    if (o.stairs && sx === 1) continue;
    const b = bench(2.2, cushion);
    b.position.set(cx + sx * w * 0.24, 0, cz + d * 0.2);
    root.add(b);
  }

  // โคมระย้า 2 ดวงสองข้างป้ายแขวน
  for (const sx of [-1, 1]) {
    const p = pendant(H);
    p.position.set(cx + sx * w * 0.4, 0, cz + d * 0.02);
    root.add(p);
  }
}
