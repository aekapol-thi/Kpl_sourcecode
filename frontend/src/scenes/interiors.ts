import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Room } from '@/types';
import {
  ceilingTexture,
  dadoTexture,
  outsideViewTexture,
  paintedPlankFloorTexture,
  paneledDoorTexture,
  plasterTexture,
  tileFloorTexture,
  woodFloorTexture,
} from './thaiDecor';
import { buildHeritage } from './heritage';
import { findSlot } from './wallSlots';
import { GALLERY_HEIGHT, buildGalleryRoom } from './gallery';

/**
 * ภายในห้องจัดแสดงแบบ 3 มิติ (สไตล์ arched / timber / staircase) — สร้างตามภาพจำลองการจัดแสดง
 *  - arched    โถงซุ้มโค้ง   : หน้าต่างโค้งซี่รัศมี ซุ้มทางเดินโค้งลึก พื้นไม้กระดานทาสีขาว
 *  - staircase โถงบันได     : ฝ้าไม้ตีเกล็ดขาว โคมระย้าทรงระฆัง บันไดไม้ใหญ่พร้อมลูกกรง ประตูบานคู่ลูกฟัก พื้นกระเบื้อง
 *  - timber    ห้องใต้หลังคา : โครงหลังคาไม้เปลือย พื้นไม้
 * ผนังเจาะช่องจริง (ไม่ใช่ลายภาพ) มีวงกบ บัวเชิงผนัง บัวฝ้า และวิวภายนอกหลังกระจก
 *
 * ระบบพิกัดผนัง: x = แนวยาวผนัง, y = สูงจากพื้น, +z = ด้านในห้อง
 */

export type RoomStyle = 'gallery' | 'arched' | 'staircase' | 'timber';

export function styleOf(room: Pick<Room, 'slug' | 'floor_level'> & { room_style?: string | null }): RoomStyle {
  // ห้องที่ Admin เลือกสไตล์ไว้ชัดเจนใช้ตามนั้น — นอกนั้นใช้ "แกลเลอรีสมัยใหม่" (สไตล์เริ่มต้นของนิทรรศการ)
  if (room.room_style === 'arched' || room.room_style === 'timber' || room.room_style === 'gallery') return room.room_style;
  return 'gallery';
}

/** ด้านที่มีซุ้มทางเดินโค้งลึก (ใช้เป็นทางเชื่อมไปห้องข้างเคียงถ้ามีห้องอยู่ถัดไป) */
export const nicheSides = (style: RoomStyle): Array<'west' | 'east'> => (style === 'arched' ? ['west', 'east'] : []);

export const heightOf = (style: RoomStyle) => (style === 'gallery' ? GALLERY_HEIGHT : style === 'staircase' ? 5.2 : style === 'timber' ? 4.4 : 4);

/** ผนังที่วางบอร์ดไม่ได้ (ลำดับ: 0 หลัง, 1 ซ้าย, 2 ขวา, 3 หน้า) — โถงบันไดใช้ผนังขวาเป็นที่ตั้งบันได */
export const blockedWalls = (style: RoomStyle): Set<number> => (style === 'staircase' ? new Set([2]) : new Set());

// ---------------------------------------------------------------------------
// ตัวช่วยรูปทรง

const FACE = 0.1; // ผิวด้านในของผนัง (ผนังหนา 0.2 ม.)

const bake = (geo: THREE.BufferGeometry, m = new THREE.Matrix4()) => {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(m);
  // ให้ทุกชิ้นมีแอตทริบิวต์ตรงกัน (position, normal, uv) เพื่อรวมโมเดลได้
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
};

const box = (w: number, h: number, d: number, x: number, y: number, z: number, rotZ = 0) =>
  bake(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rotZ)), new THREE.Vector3(1, 1, 1)));

const merged = (list: THREE.BufferGeometry[]) => (list.length ? mergeGeometries(list, false) : null);

/** ช่องโค้ง: ด้านล่างตรง ด้านบนครึ่งวงกลม (springY = ระดับที่เริ่มโค้ง) */
function archPath<T extends THREE.Path>(path: T, cx: number, r: number, y0: number, springY: number): T {
  path.moveTo(cx - r, y0);
  path.lineTo(cx + r, y0);
  path.lineTo(cx + r, springY);
  path.absarc(cx, springY, r, 0, Math.PI, false);
  path.lineTo(cx - r, y0);
  return path;
}

export interface Opening {
  u: number;
  kind: 'window' | 'door' | 'niche';
  w: number;
  /** ปลายล่าง / ปลายบนของช่อง */
  y0: number;
  y1: number;
}

interface Mats {
  plaster: THREE.Material;
  trim: THREE.Material;
  skirting: THREE.Material;
  glass: THREE.Material;
  bar: THREE.Material;
  brightEnd: THREE.Material;
  doorLeaf: THREE.Material;
  floorWhite: THREE.Material;
}

function makeMats(): Mats {
  return {
    plaster: new THREE.MeshStandardMaterial({ map: plasterTexture(), roughness: 0.95, side: THREE.DoubleSide }),
    trim: new THREE.MeshStandardMaterial({ color: 0xe6dcc2, roughness: 0.7 }),
    skirting: new THREE.MeshStandardMaterial({ color: 0xcdc0a1, roughness: 0.75 }),
    glass: new THREE.MeshBasicMaterial({ map: outsideViewTexture(), side: THREE.DoubleSide, toneMapped: false }),
    bar: new THREE.MeshStandardMaterial({ color: 0xe4dac0, roughness: 0.65 }),
    brightEnd: new THREE.MeshBasicMaterial({ color: 0xf7e2b8, side: THREE.DoubleSide, toneMapped: false }),
    doorLeaf: new THREE.MeshStandardMaterial({ map: paneledDoorTexture(), roughness: 0.55 }),
    floorWhite: new THREE.MeshStandardMaterial({ color: 0xbfb49a, roughness: 0.7 }),
  };
}

// ---------------------------------------------------------------------------
// ผนัง

interface WallOpts {
  /** เมล็ดสุ่มตำแหน่งลายปูน */
  seed?: number;
  /** ช่วงที่ไม่ใส่บัวเชิงผนัง เช่น หน้าประตู [u1,u2] */
  skirtingGaps?: [number, number][];
  /** ภาพพื้นหลังผนังที่ Admin เลือก (แทนผิวปูนและแผงไม้ท้องผนัง) */
  backdrop?: string;
}

function buildWall(L: number, H: number, openings: Opening[], mats: Mats, opts: WallOpts = {}): THREE.Group {
  const g = new THREE.Group();

  // --- แผ่นผนังเจาะช่อง ---
  const shape = new THREE.Shape();
  shape.moveTo(-L / 2, 0);
  shape.lineTo(L / 2, 0);
  shape.lineTo(L / 2, H);
  shape.lineTo(-L / 2, H);
  shape.closePath();
  for (const o of openings) {
    if (o.kind === 'door') continue; // ประตูตกแต่งติดผิวผนัง ไม่เจาะ
    const r = o.w / 2;
    shape.holes.push(archPath(new THREE.Path(), o.u, r, o.y0, o.y1 - r));
  }
  const panelGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
  panelGeo.translate(0, 0, -FACE);
  const plasterMat = new THREE.MeshStandardMaterial({ map: plasterTexture(opts.seed ?? 0), roughness: 0.95, side: THREE.DoubleSide });
  const panel = new THREE.Mesh(panelGeo, plasterMat);
  panel.castShadow = true;
  panel.receiveShadow = true;
  g.add(panel);

  // --- ภาพพื้นหลังผนัง: ภาพเดียวเต็มผนัง พื้นถึงฝ้า ไม่ครอบตัด (ยืดให้พอดีผนัง) ไม่มีบัวหรือไม้ราวพาดทับ ---
  // ผนังที่ Admin ใส่ภาพ ควรเตรียมภาพให้สัดส่วนเท่าผนังจริง (หน้า Admin แสดงขนาดที่แนะนำไว้) จะได้ไม่เพี้ยน
  if (opts.backdrop) {
    const geo = new THREE.ShapeGeometry(shape);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + L / 2) / L, pos.getY(i) / H);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const back = new THREE.Mesh(geo, mat);
    back.position.z = FACE + 0.004;
    back.receiveShadow = true;
    back.visible = false; // รอภาพโหลดเสร็จ ผนังปกติแสดงอยู่ด้านหลัง
    g.add(back);

    const img = new Image();
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      mat.map = tex;
      mat.needsUpdate = true;
      back.visible = true;
    };
    img.onerror = () => {
      /* โหลดภาพไม่สำเร็จ — ผนังปกติยังแสดงอยู่ */
    };
    img.src = opts.backdrop;
  }

  // --- วงกบ / กระจก / ซี่ / ธรณีหน้าต่าง ---
  const frames: THREE.BufferGeometry[] = [];
  const bars: THREE.BufferGeometry[] = [];
  const glassGeos: THREE.BufferGeometry[] = [];
  const sills: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  const doorGlass: THREE.BufferGeometry[] = [];
  const tunnels: THREE.Object3D[] = [];

  for (const o of openings) {
    const r = o.w / 2;
    const spring = o.y1 - r;

    if (o.kind === 'door') {
      // วงกบสี่เหลี่ยม + บานคู่ลูกฟัก + ช่องแสงเหนือบาน (4 ช่อง)
      const doorH = o.y1 - 0.62;
      const arch = 0.1;
      frames.push(
        box(o.w + arch * 2, 0.12, 0.09, o.u, doorH + 0.06, FACE + 0.045), // คานบน
        box(arch, doorH + 0.12, 0.09, o.u - r - arch / 2, (doorH + 0.12) / 2, FACE + 0.045),
        box(arch, doorH + 0.12, 0.09, o.u + r + arch / 2, (doorH + 0.12) / 2, FACE + 0.045),
        box(o.w + arch * 2, 0.1, 0.09, o.u, o.y1 + 0.05, FACE + 0.045) // คานบนช่องแสง
      );
      leaves.push(bake(new THREE.PlaneGeometry(o.w, doorH), new THREE.Matrix4().makeTranslation(o.u, doorH / 2, FACE + 0.022)));
      // ช่องแสงเหนือประตู
      const tw = (o.w - 0.1) / 4;
      for (let i = 0; i < 4; i++) {
        const cx = o.u - r + 0.05 + tw * (i + 0.5);
        doorGlass.push(bake(new THREE.PlaneGeometry(tw - 0.05, 0.42), new THREE.Matrix4().makeTranslation(cx, doorH + 0.12 + 0.26, FACE + 0.02)));
      }
      frames.push(box(o.w, 0.04, 0.05, o.u, doorH + 0.14, FACE + 0.03));
      for (let i = 1; i < 4; i++) frames.push(box(0.04, 0.46, 0.05, o.u - r + 0.05 + tw * i, doorH + 0.12 + 0.26, FACE + 0.03));
      continue;
    }

    const isNiche = o.kind === 'niche';
    const arch = isNiche ? 0.16 : 0.1;

    // วงกบนูนรอบช่อง (ปูนปั้น)
    const outer = archPath(new THREE.Shape(), o.u, r + arch, o.y0 - (isNiche ? 0 : arch), spring);
    outer.holes.push(archPath(new THREE.Path(), o.u, r, o.y0, spring));
    const ring = new THREE.ExtrudeGeometry(outer, { depth: isNiche ? 0.1 : 0.07, bevelEnabled: false });
    ring.translate(0, 0, FACE);
    frames.push(bake(ring));

    if (isNiche) {
      // อุโมงค์ซุ้มโค้งลึก 1.8 ม. มองทะลุไปยังแสงสว่างปลายทาง (เหมือนทางเดินไปห้องถัดไป)
      const depth = 1.8;
      const tunnelShape = archPath(new THREE.Shape(), o.u, r, 0, spring);
      const tunnelGeo = new THREE.ExtrudeGeometry(tunnelShape, { depth, bevelEnabled: false });
      tunnelGeo.translate(0, 0, -FACE - depth);
      const tunnel = new THREE.Mesh(tunnelGeo, new THREE.MeshStandardMaterial({ map: plasterTexture(), roughness: 0.95, side: THREE.BackSide }));
      const endLight = new THREE.Mesh(new THREE.ShapeGeometry(archPath(new THREE.Shape(), o.u, r - 0.06, 0.02, spring)), mats.brightEnd);
      endLight.position.z = -FACE - depth + 0.02;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(o.w, depth), mats.floorWhite);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(o.u, 0.01, -FACE - depth / 2);
      tunnels.push(tunnel, endLight, floor);
      continue;
    }

    // กระจก + วิวภายนอก (UV แมปตามขนาดช่อง)
    const glass = new THREE.ShapeGeometry(archPath(new THREE.Shape(), o.u, r, o.y0, spring));
    const pos = glass.attributes.position;
    const uv = glass.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - (o.u - r)) / o.w, (pos.getY(i) - o.y0) / (o.y1 - o.y0));
    glass.translate(0, 0, -0.03);
    glassGeos.push(bake(glass));

    // ซี่กรอบหน้าต่าง: กากบาทกลาง + คานช่องแสง + ซี่รัศมี 5 ซี่
    const z = 0.02;
    bars.push(
      box(0.035, spring - o.y0, 0.03, o.u, (o.y0 + spring) / 2, z),
      box(o.w, 0.045, 0.035, o.u, spring, z),
      box(o.w, 0.03, 0.03, o.u, (o.y0 + spring) / 2, z)
    );
    for (let k = 1; k <= 5; k++) {
      const th = (Math.PI * k) / 6;
      bars.push(box(0.03, r, 0.03, o.u + (r / 2) * Math.cos(th), spring + (r / 2) * Math.sin(th), z, th - Math.PI / 2));
    }
    // ธรณีหน้าต่าง
    sills.push(box(o.w + 0.34, 0.06, 0.24, o.u, o.y0 - 0.03, FACE + 0.08));
  }

  const addMerged = (list: THREE.BufferGeometry[], mat: THREE.Material, shadow = false) => {
    const m = merged(list);
    if (!m) return;
    const mesh = new THREE.Mesh(m, mat);
    mesh.castShadow = shadow;
    g.add(mesh);
  };
  addMerged(frames, mats.trim);
  addMerged(sills, mats.trim);
  addMerged(bars, mats.bar);
  addMerged(glassGeos, mats.glass);
  addMerged(leaves, mats.doorLeaf);
  addMerged(doorGlass, mats.glass);
  tunnels.forEach((t) => g.add(t));

  // --- บัวเชิงผนัง (ตัดช่วงหน้าประตู) + บัวฝ้า ---
  const trims: THREE.BufferGeometry[] = [];
  const gaps = (opts.skirtingGaps ?? []).slice().sort((a, b) => a[0] - b[0]);
  let cursor = -L / 2;
  const segs: [number, number][] = [];
  for (const [a, b] of gaps) {
    if (a > cursor) segs.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (cursor < L / 2) segs.push([cursor, L / 2]);
  const skirt: THREE.BufferGeometry[] = [];
  for (const [a, b] of segs) {
    const len = b - a;
    const cx = (a + b) / 2;
    skirt.push(box(len, 0.3, 0.05, cx, 0.15, FACE + 0.025), box(len, 0.045, 0.075, cx, 0.31, FACE + 0.0375));
  }
  if (!opts.backdrop) addMerged(skirt, mats.skirting);
  const dados: THREE.BufferGeometry[] = [];
  for (const [a, b] of segs) {
    const len = b - a;
    if (len < 0.3) continue;
    if (opts.backdrop) continue; // ผนังที่มีภาพพื้นหลัง: ไม่มีแผงล่างและไม้ราว จะได้ไม่พาดทับภาพ
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(len, 0.78),
      new THREE.MeshStandardMaterial({ map: dadoTexture(len), roughness: 0.85 })
    );
    mesh.position.set((a + b) / 2, 0.72, FACE + 0.012);
    g.add(mesh);
    dados.push(box(len, 0.06, 0.07, (a + b) / 2, 1.14, FACE + 0.035)); // ไม้ราวกันเก้าอี้
  }
  trims.push(
    box(L, 0.17, 0.12, 0, H - 0.085, FACE + 0.06), // บัวฝ้าใหญ่
    box(L, 0.05, 0.19, 0, H - 0.19, FACE + 0.095),
    box(L, 0.04, 0.07, 0, H - 0.27, FACE + 0.035)
  );
  if (!opts.backdrop) addMerged([...trims, ...dados], mats.trim);
  return g;
}

// ---------------------------------------------------------------------------
// โคมระย้าทรงระฆัง 5 แขน (ตามภาพจำลองโถงบันได)

// แคชแยกตามความยาวโซ่ (เพดานแต่ละห้องสูงไม่เท่ากัน)
const chandelierCache = new Map<number, { metal: THREE.BufferGeometry; glass: THREE.BufferGeometry }>();

function chandelierGeometry(drop: number) {
  const cached = chandelierCache.get(drop);
  if (cached) return cached;
  const metal: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const m4 = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
  // ปลอกยึด + โซ่ + แกนกลาง
  metal.push(bake(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14), m4(0, -0.02, 0)));
  metal.push(bake(new THREE.CylinderGeometry(0.012, 0.012, drop, 6), m4(0, -drop / 2, 0)));
  metal.push(bake(new THREE.SphereGeometry(0.07, 12, 10), m4(0, -drop, 0)));
  const bell = new THREE.LatheGeometry(
    [new THREE.Vector2(0.012, 0.12), new THREE.Vector2(0.045, 0.1), new THREE.Vector2(0.075, 0.03), new THREE.Vector2(0.115, -0.07), new THREE.Vector2(0.135, -0.13)],
    14
  );
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -drop, 0),
      new THREE.Vector3(dx * 0.18, -drop - 0.09, dz * 0.18),
      new THREE.Vector3(dx * 0.34, -drop - 0.04, dz * 0.34),
      new THREE.Vector3(dx * 0.4, -drop + 0.06, dz * 0.4),
    ]);
    metal.push(bake(new THREE.TubeGeometry(curve, 12, 0.014, 6)));
    glass.push(bake(bell, m4(dx * 0.4, -drop + 0.06 + 0.02, dz * 0.4)));
  }
  const built = { metal: mergeGeometries(metal)!, glass: mergeGeometries(glass)! };
  chandelierCache.set(drop, built);
  return built;
}

function chandelier(H: number, scale = 1): THREE.Group {
  const drop = H > 4.5 ? 1.3 : 0.8;
  const geo = chandelierGeometry(drop);
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(geo.metal, new THREE.MeshStandardMaterial({ color: 0x7a5c28, metalness: 0.75, roughness: 0.45 })),
    new THREE.Mesh(
      geo.glass,
      new THREE.MeshStandardMaterial({ color: 0xf1e3bf, emissive: 0xffd58a, emissiveIntensity: 0.85, roughness: 0.35, side: THREE.DoubleSide })
    )
  );
  g.scale.setScalar(scale);
  g.position.y = H;
  return g;
}

// ---------------------------------------------------------------------------
// บันไดใหญ่โถงบันได: ชิดผนังตะวันออก ขึ้นไปทางผนังหลัง จบที่ชานพัก + ประตูชั้นบน

const STAIR = { width: 2.6, steps: 16, riser: 0.165, tread: 0.3 };

function buildStaircase(room: Room): THREE.Group {
  const g = new THREE.Group();
  const w = room.size_width;
  const d = room.size_height;
  const cx = room.position_x;
  const cz = room.position_z;
  const { width: sw, steps, riser, tread } = STAIR;
  const x0 = cx + w / 2 - FACE - sw; // ขอบตะวันตกของบันได
  const xc = x0 + sw / 2;
  const zStart = cz + 3.0; // ขั้นแรก
  const top = steps * riser;
  const zTop = zStart - steps * tread;
  const zWall = cz - d / 2 + FACE;
  const landingDepth = zTop - zWall;

  const white: THREE.BufferGeometry[] = [];
  const wood: THREE.BufferGeometry[] = [];
  const woodSteps: THREE.BufferGeometry[] = []; // แผ่นขั้นไม้ (พื้นเดินได้)
  const posts: THREE.BufferGeometry[] = [];

  // ตัวบันได (ตั้งเป็นก้อนทึบ + แผ่นขั้นไม้ยื่นเล็กน้อย)
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * riser;
    const zc = zStart - (i + 0.5) * tread;
    white.push(box(sw, h - 0.03, tread, xc, (h - 0.03) / 2, zc));
    woodSteps.push(box(sw + 0.06, 0.04, tread + 0.05, xc, h - 0.01, zc + 0.02));
  }
  // ชานพัก
  white.push(box(sw, top - 0.03, landingDepth, xc, (top - 0.03) / 2, zTop - landingDepth / 2));
  woodSteps.push(box(sw + 0.06, 0.05, landingDepth, xc, top - 0.01, zTop - landingDepth / 2));

  // ลูกกรงกลึง + ราวจับ ด้านเปิด (ตะวันตก) ตามความลาดของบันได
  const rx = x0 + 0.06;
  const spindles: THREE.BufferGeometry[] = [];
  const spindleH = 0.82;
  for (let i = 0; i < steps; i++) {
    for (const f of [0.25, 0.75]) {
      const zc = zStart - (i + f) * tread;
      const yb = (i + 1) * riser;
      spindles.push(box(0.045, spindleH, 0.045, rx, yb + spindleH / 2, zc));
      spindles.push(box(0.075, 0.05, 0.075, rx, yb + 0.28, zc)); // ปมกลึง
    }
  }
  // ราวชานพัก
  for (let z = zTop - 0.12; z > zWall + 0.15; z -= 0.16) {
    spindles.push(box(0.045, spindleH, 0.045, rx, top + spindleH / 2, z));
  }
  const slope = new THREE.Vector3(0, steps * riser, -steps * tread);
  const slopeLen = slope.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), slope.clone().normalize());
  const railPos = new THREE.Vector3(rx, steps * riser * 0.5 + spindleH + 0.12, zStart - (steps * tread) / 2);
  wood.push(bake(new THREE.BoxGeometry(0.075, 0.07, slopeLen), new THREE.Matrix4().compose(railPos, q, new THREE.Vector3(1, 1, 1))));
  wood.push(box(0.075, 0.07, landingDepth, rx, top + spindleH + 0.06, zTop - landingDepth / 2));

  // เสาต้นบันไดหัวลูกแก้ว (ล่าง / ชานพักด้านหน้า)
  const newel = (x: number, y: number, z: number, h: number) => {
    posts.push(box(0.14, h, 0.14, x, y + h / 2, z));
    posts.push(bake(new THREE.SphereGeometry(0.1, 12, 10), new THREE.Matrix4().makeTranslation(x, y + h + 0.06, z)));
    posts.push(box(0.2, 0.06, 0.2, x, y + h - 0.03, z));
  };
  newel(rx, 0, zStart + 0.18, 1.12);
  newel(rx, top, zTop + 0.05, 1.12);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe2d8bf, roughness: 0.7 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x45291a, roughness: 0.6 });
  for (const [geos, mat] of [
    [white, whiteMat],
    [spindles, whiteMat],
    [wood, woodMat],
    [posts, woodMat],
    [woodSteps, woodMat],
  ] as const) {
    const m = merged(geos as THREE.BufferGeometry[]);
    if (!m) continue;
    const mesh = new THREE.Mesh(m, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // ก้อนบันได + แผ่นขั้นไม้ = พื้นที่เดินขึ้นได้ (ตัวควบคุมการเดินยกกล้องตามความสูงนี้)
    if (geos === white || geos === woodSteps) mesh.userData.walkable = true;
    g.add(mesh);
  }
  // ราวกั้นด้านตะวันตกของบันได: กันเดินทะลุราว/ก้าวข้ามจากด้านข้าง (กล่องบาง ๆ เฉพาะ x,z)
  g.userData.barrier = new THREE.Box3(new THREE.Vector3(rx - 0.03, 0, zWall), new THREE.Vector3(rx + 0.03, 6, zStart + 0.1));

  // ประตูบานคู่ไปชั้นบน บนผนังหลังตรงชานพัก
  const doorW = 1.5;
  const doorH = 2.15;
  const leaf = new THREE.Mesh(
    new THREE.PlaneGeometry(doorW, doorH),
    new THREE.MeshStandardMaterial({ map: paneledDoorTexture(), roughness: 0.55 })
  );
  leaf.position.set(xc, top + doorH / 2 + 0.05, zWall + 0.025);
  g.add(leaf);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc2, roughness: 0.7 });
  const frame = merged([
    box(doorW + 0.24, 0.12, 0.08, xc, top + doorH + 0.11, zWall + 0.04),
    box(0.12, doorH + 0.1, 0.08, xc - doorW / 2 - 0.06, top + doorH / 2 + 0.05, zWall + 0.04),
    box(0.12, doorH + 0.1, 0.08, xc + doorW / 2 + 0.06, top + doorH / 2 + 0.05, zWall + 0.04),
  ]);
  if (frame) g.add(new THREE.Mesh(frame, trimMat));
  return g;
}

// ---------------------------------------------------------------------------
// โครงหลังคาไม้เปลือย (ห้องใต้หลังคา)

function buildTimberRoof(w: number, d: number, H: number): THREE.Group {
  const g = new THREE.Group();
  const rise = 2.3;
  const slopeLen = Math.hypot(w / 2, rise);
  const ang = Math.atan2(rise, w / 2);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6a4527, roughness: 0.75 });
  const parts: THREE.BufferGeometry[] = [];
  const spacing = 3;
  const n = Math.max(2, Math.round(d / spacing) + 1);
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + 0.1 + ((d - 0.2) * i) / (n - 1);
    parts.push(box(w, 0.26, 0.2, 0, H - 0.13, z)); // ขื่อ
    parts.push(box(0.2, rise, 0.2, 0, H + rise / 2, z)); // เสาเอก
    for (const s of [-1, 1]) {
      // จันทัน
      const mid = new THREE.Vector3((s * w) / 4, H + rise / 2, z);
      const m = new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -s * ang)), new THREE.Vector3(1, 1, 1));
      parts.push(bake(new THREE.BoxGeometry(slopeLen, 0.2, 0.18), m));
      // ไม้ค้ำยัน
      parts.push(box(0.14, 1.5, 0.14, (s * w) / 4.2, H + 0.7, z, -s * 0.78));
    }
  }
  // อะเส / ตะเข้สันหลังคาตามความยาว
  parts.push(box(0.22, 0.2, d, 0, H + rise, 0));
  const beams = merged(parts);
  if (beams) {
    const mesh = new THREE.Mesh(beams, woodMat);
    mesh.castShadow = true;
    g.add(mesh);
  }
  // แผ่นหลังคา (ไม้แปรรูปด้านใน)
  const roofMat = new THREE.MeshStandardMaterial({ map: woodFloorTexture(slopeLen / 2, d / 2), roughness: 0.8, side: THREE.DoubleSide, color: 0xd9b88a });
  for (const s of [-1, 1]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(slopeLen, d), roofMat);
    plane.rotation.set(Math.PI / 2, 0, 0);
    const holder = new THREE.Group();
    holder.add(plane);
    holder.position.set((s * w) / 4, H + rise / 2, 0);
    holder.rotation.z = -s * ang;
    plane.rotation.x = Math.PI / 2;
    g.add(holder);
  }
  return g;
}

// ---------------------------------------------------------------------------
// ประกอบทั้งห้อง

interface WindowPlan {
  north: number[];
  south: number[];
  west: number[];
  east: number[];
}

/**
 * ช่องเปิดของผนังแต่ละด้าน — เรียงตามเลขผนังของบอร์ดนิทรรศการ: 0 = เหนือ(หลัง) · 1 = ตะวันตก(ซ้าย) · 2 = ตะวันออก(ขวา) · 3 = ใต้(หน้า)
 * ตำแหน่ง u วัดตามแนวผนังจากกึ่งกลาง และตรงกับค่า t ของการจัดวางภาพ (standeeLayout) ทุกผนัง
 * (สัดส่วนเทียบความยาวผนัง 16 ม. / 12 ม. ให้สลับกับตำแหน่งบอร์ด)
 */
export function wallOpenings(room: Room): { openings: Opening[][]; gaps: [number, number][][] } {
  const style = styleOf(room);
  const H = heightOf(style);
  const s16 = room.size_width / 16;
  const s12 = room.size_height / 12;
  const winW = H > 4.5 ? 1.5 : 1.3;
  const sill = 1.3; // สูงกว่าราวกันเก้าอี้ผนังส่วนล่าง
  // โถงบันไดมีแถบไทม์ไลน์ใต้บัวฝ้า (ล่างแถบ ≈ 4.3 ม.) ยอดหน้าต่างต้องต่ำกว่านั้น ไม่งั้นแถบจะพาดทับหน้าต่าง
  const winTop = style === 'staircase' ? H - 1.05 : H - 0.5;
  const win = (u: number): Opening => ({ u, kind: 'window', w: winW, y0: sill, y1: winTop });
  const customWin = Array.isArray(room.windows);
  // แกลเลอรีสมัยใหม่ไม่มีหน้าต่าง (ผนังเรียบ วางบอร์ดได้เต็ม)
  const noWindows = style === 'gallery' || room.show_windows === false || customWin;
  const niches = style === 'arched' && room.show_niches !== false;
  const plan: WindowPlan = noWindows
    ? { north: [], south: [], west: [], east: [] }
    : style === 'staircase'
      ? { north: [], south: [-5.5 * s16, 5.5 * s16], west: [-3.5 * s12, 3.5 * s12], east: [] }
      : { north: [-5.5 * s16, 5.5 * s16], south: [-5.5 * s16, 5.5 * s16], west: [], east: [] };

  const north: Opening[] = plan.north.map(win);
  if (style === 'staircase') {
    // ประตูบานคู่คู่หนึ่งบนผนังหลัง คั่นกลางระหว่างบอร์ด (ตามภาพจำลอง) + หน้าต่างโค้งปลายสองข้าง
    north.push(
      { u: -2.35 * s16, kind: 'door', w: 1.4, y0: 0, y1: 2.85 },
      { u: 2.35 * s16, kind: 'door', w: 1.4, y0: 0, y1: 2.85 },
      ...[]
    );
  }
  const west: Opening[] = plan.west.map(win);
  const east: Opening[] = plan.east.map(win);
  if (niches) {
    // ซุ้มทางเดินโค้งลึกกลางผนังซ้าย-ขวา เหมือนทางไปห้องถัดไปในภาพจำลอง
    west.push({ u: 0, kind: 'niche', w: 2.2, y0: 0.02, y1: 3.35 });
    east.push({ u: 0, kind: 'niche', w: 2.2, y0: 0.02, y1: 3.35 });
  }
  const south: Opening[] = plan.south.map(win);
  if (style !== 'gallery' && Array.isArray(room.windows)) {
    // หน้าต่างที่ Admin วางเอง (ผนัง 0=หลัง 1=ซ้าย 2=ขวา 3=หน้า)
    const lists = [north, west, east, south];
    for (const w of room.windows) lists[w.wall]?.push({ u: w.offset, kind: 'window', w: w.width, y0: sill, y1: winTop });
  }
  const gapsNorth: [number, number][] = style === 'staircase' ? [[-2.35 * s16 - 0.85, -2.35 * s16 + 0.85], [2.35 * s16 - 0.85, 2.35 * s16 + 0.85]] : [];
  const gapsSide: [number, number][] = niches ? [[-1.4, 1.4]] : [];
  return {
    openings: [north, west, east, south],
    gaps: [gapsNorth, gapsSide, gapsSide, [[-2.1, 2.1]]],
  };
}

export function buildRoomInterior(room: Room, rooms: Room[] = []): THREE.Group {
  const style = styleOf(room);
  if (style === 'gallery') return buildGalleryRoom(room, rooms);
  const H = heightOf(style);
  const w = room.size_width;
  const d = room.size_height;
  const cx = room.position_x;
  const cz = room.position_z;
  const mats = makeMats();
  const root = new THREE.Group();
  root.name = `room-${room.slug}`;

  // พื้น
  const floorMat =
    style === 'timber'
      ? new THREE.MeshStandardMaterial({ map: woodFloorTexture(w, d), roughness: 0.7 })
      : style === 'arched'
        ? new THREE.MeshStandardMaterial({ map: paintedPlankFloorTexture(w, d), roughness: 0.5 })
        : new THREE.MeshStandardMaterial({ map: tileFloorTexture(w, d), roughness: 0.3 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.receiveShadow = true;
  root.add(floor);

  const s16 = w / 16;
  const s12 = d / 12;
  const { openings, gaps } = wallOpenings(room);
  const walls: Array<{ x: number; z: number; len: number; rot: number; openings: Opening[]; gaps?: [number, number][] }> = [
    { x: cx, z: cz - d / 2, len: w, rot: 0, openings: openings[0], gaps: gaps[0] },
    { x: cx - w / 2, z: cz, len: d, rot: Math.PI / 2, openings: openings[1], gaps: gaps[1] },
    { x: cx + w / 2, z: cz, len: d, rot: -Math.PI / 2, openings: openings[2], gaps: gaps[2] },
    { x: cx, z: cz + d / 2, len: w, rot: Math.PI, openings: openings[3], gaps: gaps[3] },
  ];
  for (const [wi, wl] of walls.entries()) {
    const wg = buildWall(wl.len, H, wl.openings, mats, { skirtingGaps: wl.gaps, backdrop: room.wall_images?.[String(wi)], seed: room.slug.length * 13 + Math.round(wl.x * 7 + wl.z * 3) });
    wg.position.set(wl.x, 0, wl.z);
    wg.rotation.y = wl.rot;
    root.add(wg);
  }

  // เพดาน / หลังคา
  if (style === 'timber') {
    const roof = buildTimberRoof(w, d, H);
    roof.position.set(cx, 0, cz);
    root.add(roof);
    // หน้าจั่วที่ผนังหัวท้าย
    const gableShape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, 2.3)]);
    for (const s of [-1, 1]) {
      const gm = new THREE.Mesh(new THREE.ShapeGeometry(gableShape), mats.plaster);
      gm.position.set(cx, H, cz + (s * d) / 2 - s * FACE);
      gm.rotation.y = s === 1 ? Math.PI : 0;
      root.add(gm);
    }
  } else {
    const ceilingMap = ceilingTexture(w, d);
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: ceilingMap, emissiveMap: ceilingMap, emissive: 0x8d826a, roughness: 0.9 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(cx, H, cz);
    root.add(ceiling);
  }

  // โคมระย้า
  const chandelierAt: [number, number, number][] =
    style === 'staircase'
      ? [[-3.2 * s16, -2.2 * s12, 1], [-3.2 * s16, 2.2 * s12, 1], [2.0 * s16, 1.2 * s12, 1], [2.0 * s16, -3.4 * s12, 0.8]]
      : style === 'arched'
        ? [[-4 * s16, 0, 0.9], [4 * s16, 0, 0.9]]
        : [];
  for (const [ox, oz, sc] of chandelierAt) {
    const c = chandelier(H, sc);
    c.position.x = cx + ox;
    c.position.z = cz + oz;
    root.add(c);
  }

  if (style === 'staircase') root.add(buildStaircase(room));

  // ร่องรอยประวัติศาสตร์: แผ่นจารึก ฟรีซเส้นเวลา นาฬิกาโบราณ พัดลมเพดาน (มี tick สำหรับเคลื่อนไหว)
  // heritage รับผนังลำดับ [เหนือ, ใต้, ตะวันตก, ตะวันออก] — ต่างจาก walls ด้านบน จึงเรียงใหม่ให้ถูกต้อง
  const wallIndex = { north: 0, west: 1, east: 2, south: 3 } as const;
  const doorSpans = (wi: number): [number, number][] =>
    Array.isArray(room.doors)
      ? room.doors.filter((dr) => dr.wall === wi).map((dr): [number, number] => [dr.offset - 0.95, dr.offset + 0.95])
      : wi === 3
        ? [[-2.0, 2.0]] // ประตูอัตโนมัติของห้องตัวอย่างอยู่ผนังหน้า กึ่งกลาง
        : [];
  const slotFor = (wall: keyof typeof wallIndex, center: number, want: number, yMin: number, yMax: number, min = want) => {
    const wi = wallIndex[wall];
    return findSlot(openings[wi], walls[wi].len, center, want, { yMin, yMax, min, extra: doorSpans(wi) });
  };
  const heritage = buildHeritage(room, style, H, [walls[0], walls[3], walls[1], walls[2]], slotFor);
  root.add(heritage);
  root.userData.tick = heritage.userData.tick;

  // ไฟในห้อง
  const lightY = H - (style === 'staircase' ? 1.4 : 0.9);
  for (const sx of [-0.25, 0.25]) {
    const lamp = new THREE.PointLight(0xffd49a, style === 'staircase' ? 17 : 13, Math.max(w, d) * 1.1, 2);
    lamp.position.set(cx + sx * w, lightY, cz);
    root.add(lamp);
  }
  return root;
}
