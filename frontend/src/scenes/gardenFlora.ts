import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { withBase } from '@/utils/base';

/**
 * พรรณไม้ที่ตั้งพระนามเพื่อเทิดพระเกียรติสมเด็จพระนางเจ้ารำไพพรรณี (ตรงกับป้ายนิทรรศการ 6 ป้าย)
 *  1 ช้างชมพูรำไพพรรณี (Rhynchostylis)       4 รองเท้านารีรำไพพรรณี (Paphiopedilum)
 *  2 บัวควีนรำไพพรรณี (Nymphaea)               5 แวนด้า "ศรีสวัสดิวัตน์" (Vanda)
 *  3 บุหรงรำไพพรรณี (Dasymaschalon)            6 แวนด้าควีนรำไพพรรณี (Vanda)
 * ทุกชนิดสร้างจากกลีบ/ใบแบบพารามิเตอร์ตามลักษณะจริง (ดอกช่อห้อยของช้าง ดอกบานแบนของแวนด้า กระเป๋าของรองเท้านารี
 * กลีบห้อยยาวของบุหรง ดอกบัวกลีบแหลมซ้อนชั้น) ใช้ InstancedMesh จึงเบา — ไม่ใช้ไฟล์ภาพ
 */

type Rng = () => number;
const Z = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

/** กลีบ/ใบ: ยาวตามแกน +z (0..1) กว้างตามแกน x (±0.5) โค้งเป็นถ้วย (cup) และห้อยปลาย (droop) */
function petalGeo(profile: (u: number) => number, cup = 0.25, droop = 0.2, seg = 8): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const cols = 4;
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const wp = profile(u);
    for (let j = 0; j <= cols; j++) {
      const v = (j / cols) * 2 - 1;
      pos.push(v * 0.5 * wp, cup * v * v * wp - droop * u * u, u);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      idx.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const prof = {
  pointed: (u: number) => Math.sin(Math.PI * Math.pow(u, 0.72)) ** 1.1,
  ovate: (u: number) => Math.sin(Math.PI * Math.pow(u, 0.6)) ** 0.7,
  round: (u: number) => Math.sin(Math.PI * Math.pow(u, 0.5)) ** 0.55,
  strap: (u: number) => (u < 0.78 ? 1 : Math.max(0.04, 1 - (u - 0.78) / 0.22)) * (0.35 + 0.65 * Math.min(1, u * 6)),
  thin: (u: number) => 1 - 0.85 * u,
};

/** ชุดอินสแตนซ์ของรูปทรงเดียว (สีต่างกันรายชิ้น) */
class Inst {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  private tmp = new THREE.Color();
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, private max: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
  }
  add(m: THREE.Matrix4, color: number | THREE.Color, jitter = 0, r?: Rng) {
    if (this.n >= this.max) return;
    this.mesh.setMatrixAt(this.n, m);
    this.tmp.set(color as THREE.ColorRepresentation);
    if (jitter && r) this.tmp.offsetHSL((r() - 0.5) * jitter * 0.4, (r() - 0.5) * jitter, (r() - 0.5) * jitter);
    this.mesh.setColorAt(this.n, this.tmp);
    this.n++;
  }
  done() {
    this.mesh.count = this.n;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.instanceMatrix.needsUpdate = true;
    return this.mesh;
  }
}

const petalMat = (rough = 0.55, emissive = 0x000000, ei = 0) =>
  new THREE.MeshStandardMaterial({ roughness: rough, side: THREE.DoubleSide, emissive, emissiveIntensity: ei });

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
/** เมทริกซ์ของกลีบ: เริ่มที่ pos ชี้ไปทาง dir ยาว len กว้าง wid (ใต้เมทริกซ์ของดอก parent ถ้ามี) */
function petalMatrix(parent: THREE.Matrix4 | null, pos: THREE.Vector3, dir: THREE.Vector3, len: number, wid: number, roll = 0): THREE.Matrix4 {
  _q.setFromUnitVectors(Z, dir.clone().normalize());
  if (roll) _q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
  const m = new THREE.Matrix4().compose(pos, _q.clone(), _s.set(wid, 1, len));
  return parent ? parent.clone().multiply(m) : m;
}
/** ดอกหนึ่งดอก: ที่ pos หันหน้าไปทาง facing */
function flowerMatrix(pos: THREE.Vector3, facing: THREE.Vector3, roll = 0): THREE.Matrix4 {
  _q.setFromUnitVectors(Z, facing.clone().normalize());
  if (roll) _q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
  return new THREE.Matrix4().compose(pos, _q.clone(), _v.set(1, 1, 1));
}
const planar = (a: number, tilt = 0.12) => new THREE.Vector3(Math.cos(a), Math.sin(a), tilt);

const matStd = (color: number, rough = 0.7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

/** เส้นท่อ (ก้าน/ราก/กิ่ง) จากจุด a ไปจุด b */
function tube(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, mat: THREE.Material): THREE.Mesh {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, 6, 1);
  g.translate(0, len / 2, 0);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(Z, b.clone().sub(a).normalize());
  return m;
}


/**
 * โมเดล 3 มิติจริง (Meshy) ที่ย่อแล้ว: กล้วยไม้ม่วง (orchid.glb) และต้นไม้ดอกชมพู (blossom.glb)
 * สีอยู่ที่จุดยอด (COLOR_0) — แปลงจาก sRGB เป็น linear ตอนโหลด; ปรับขนาดให้สูง targetHeight เมตร และวางฐานที่ y = 0
 */
const modelCache = new Map<string, Promise<THREE.Object3D | null>>();
export function loadFloraModel(url: string, targetHeight: number): Promise<THREE.Object3D | null> {
  const key = `${url}|${targetHeight}`;
  let p = modelCache.get(key);
  if (!p) {
    p = new Promise((resolve) => {
      new GLTFLoader().load(
        url,
        (gltf) => {
          const root = gltf.scene;
          const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide });
          root.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            m.material = mat;
            if (!m.geometry.getAttribute('normal')) m.geometry.computeVertexNormals();
            const col = m.geometry.getAttribute('color');
            if (col && !m.geometry.userData.linearized) {
              const c = new THREE.Color();
              for (let i = 0; i < col.count; i++) {
                c.setRGB(col.getX(i), col.getY(i), col.getZ(i), THREE.SRGBColorSpace);
                col.setXYZ(i, c.r, c.g, c.b);
              }
              col.needsUpdate = true;
              m.geometry.userData.linearized = true;
            }
          });
          const box = new THREE.Box3().setFromObject(root);
          const size = box.getSize(new THREE.Vector3());
          const k = targetHeight / Math.max(size.y, 1e-3);
          const holder = new THREE.Group();
          root.scale.setScalar(k);
          root.position.set(-((box.min.x + box.max.x) / 2) * k, -box.min.y * k, -((box.min.z + box.max.z) / 2) * k);
          holder.add(root);
          resolve(holder);
        },
        undefined,
        () => resolve(null)
      );
    });
    modelCache.set(key, p);
  }
  return p;
}

export interface Flora {
  group: THREE.Group;
  /** วัตถุที่ไหวเบา ๆ ตามลม */
  sway: Array<{ obj: THREE.Object3D; phase: number; amp: number }>;
  /** ดอกบัวบนสระ (ลอยขึ้นลงเล็กน้อย) */
  lily: THREE.Object3D;
}

/** ดอกบัวควีนรำไพพรรณี: กลีบแหลมซ้อน 3 ชั้น ชมพูอ่อนไล่ขาว เกสรสีเหลือง บานเหนือใบบัวกลางสระ */
export function buildWaterLilies(r: Rng, y: number): THREE.Group {
  const g = new THREE.Group();
  const geo = petalGeo(prof.pointed, 0.18, 0.05);
  const inst = new Inst(geo, petalMat(0.45, 0x4a1830, 0.25), 7 * 26);
  const stamen = new Inst(new THREE.SphereGeometry(1, 6, 5), matStd(0xf4c63a, 0.5), 7 * 14);
  const centers: Array<[number, number, number]> = [[0, 0, 1.15], [1.35, 0.55, 0.8], [-1.2, 0.8, 0.85], [0.3, -1.5, 0.8], [-0.7, -1.3, 0.75], [1.7, -0.95, 0.7], [-1.85, -0.25, 0.7]];
  centers.forEach(([cx, cz, sc], k) => {
    const flower = new THREE.Matrix4().makeTranslation(cx, y, cz);
    const rings = [
      { n: 8, el: 0.22, len: 0.5, wid: 0.2, c: 0xf2a3c3 },
      { n: 8, el: 0.55, len: 0.44, wid: 0.19, c: 0xf6bcd3 },
      { n: 6, el: 0.95, len: 0.34, wid: 0.16, c: 0xfbe0ec },
    ];
    rings.forEach((ring, ri) => {
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2 + ri * 0.4 + k;
        const dir = new THREE.Vector3(Math.cos(a) * Math.cos(ring.el), Math.sin(ring.el), Math.sin(a) * Math.cos(ring.el));
        const base = new THREE.Vector3(Math.cos(a) * 0.04 * sc, 0.01 * ri, Math.sin(a) * 0.04 * sc);
        inst.add(petalMatrix(flower, base, dir, ring.len * sc, ring.wid * sc, a), ring.c, 0.12, r);
      }
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(cx + Math.cos(a) * 0.075 * sc, y + 0.075 * sc, cz + Math.sin(a) * 0.075 * sc),
        new THREE.Quaternion(),
        new THREE.Vector3(0.012 * sc, 0.05 * sc, 0.012 * sc)
      );
      stamen.add(m, 0xf4c63a);
    }
  });
  g.add(inst.done(), stamen.done());
  return g;
}

/** ช้างชมพูรำไพพรรณี (Rhynchostylis): ใบสายพานโค้ง ช่อดอกห้อยทรงหางจิ้งจอก ดอกเล็กชมพูมีจุดม่วงแดงเรียงเกลียว */
function rhynchostylis(r: Rng): Flora {
  const g = new THREE.Group();
  const sway: Flora['sway'] = [];
  // เสาไม้ติดต้น
  g.add(tube(new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0, 1.15, 0), 0.05, 0.035, matStd(0x6b4a30, 0.9)));
  const leaves = new Inst(petalGeo(prof.strap, 0.35, 0.55, 8), petalMat(0.5), 14);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + r();
    const dir = new THREE.Vector3(Math.cos(a) * 0.75, 0.55 - (i % 3) * 0.12, Math.sin(a) * 0.75);
    leaves.add(petalMatrix(null, new THREE.Vector3(0, 0.95 + (i % 3) * 0.06, 0), dir, 0.62, 0.075), 0x2f6b3a, 0.15, r);
  }
  g.add(leaves.mesh);
  leaves.done();
  const petals = new Inst(petalGeo(prof.round, 0.2, 0.0, 5), petalMat(0.45, 0x5a1030, 0.2), 2 * 46 * 5);
  const lips = new Inst(new THREE.SphereGeometry(1, 6, 5), matStd(0xb02a78, 0.5), 2 * 46);
  const stalkMat = matStd(0x7b8f4a, 0.7);
  [0.9, -2.4].forEach((a0, si) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.0, 0),
      new THREE.Vector3(Math.cos(a0) * 0.3, 1.38, Math.sin(a0) * 0.3),
      new THREE.Vector3(Math.cos(a0) * 0.55, 1.28, Math.sin(a0) * 0.55),
      new THREE.Vector3(Math.cos(a0) * 0.68, 0.85 - si * 0.1, Math.sin(a0) * 0.68),
      new THREE.Vector3(Math.cos(a0) * 0.72, 0.38 - si * 0.1, Math.sin(a0) * 0.72),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.016, 5, false), stalkMat));
    const nF = 46;
    for (let f = 0; f < nF; f++) {
      const t = 0.3 + (f / nF) * 0.7;
      const c = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const ang = f * 2.4;
      const side = new THREE.Vector3().crossVectors(tan, UP).normalize();
      const out = side.clone().multiplyScalar(Math.cos(ang)).add(new THREE.Vector3().crossVectors(tan, side).normalize().multiplyScalar(Math.sin(ang)));
      const pos = c.clone().addScaledVector(out, 0.03);
      const fm = flowerMatrix(pos, out, ang);
      const s = 0.062 * (1 - 0.35 * (f / nF));
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        petals.add(petalMatrix(fm, new THREE.Vector3(0, 0, 0), planar(a, 0.18), s, s * 0.9), p % 2 ? 0xf7c4da : 0xf1a2c6, 0.1, r);
      }
      lips.add(new THREE.Matrix4().compose(pos.clone().addScaledVector(out, 0.012), new THREE.Quaternion(), new THREE.Vector3(0.016, 0.016, 0.024)), 0xb02a78);
    }
  });
  g.add(petals.done(), lips.done());
  sway.push({ obj: g, phase: r() * 6, amp: 0.012 });
  return { group: g, sway, lily: g };
}

/** แวนด้า: ใบสายพานสองแถวโค้ง รากอากาศห้อย ช่อดอกตั้งโค้ง ดอกบานแบนกลีบกลมกว้าง 5 กลีบ + กระเป๋า */
function vanda(r: Rng, base: number, tip: number, lip: number): Flora {
  const g = new THREE.Group();
  const sway: Flora['sway'] = [];
  g.add(tube(new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0, 1.0, 0), 0.05, 0.035, matStd(0x6b4a30, 0.9)));
  const leaves = new Inst(petalGeo(prof.strap, 0.3, 0.7, 8), petalMat(0.5), 16);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const a = side > 0 ? 0 : Math.PI;
    const row = Math.floor(i / 2);
    const dir = new THREE.Vector3(Math.cos(a) * 0.8, 0.5 - row * 0.03, (r() - 0.5) * 0.5);
    leaves.add(petalMatrix(null, new THREE.Vector3(0, 0.62 + row * 0.055, 0), dir, 0.5, 0.075, side * 0.3), 0x3a7a46, 0.15, r);
  }
  g.add(leaves.done());
  // รากอากาศห้อย
  const rootMat = matStd(0xcfd8b8, 0.8);
  for (let i = 0; i < 7; i++) {
    const a = r() * Math.PI * 2;
    const p0 = new THREE.Vector3(Math.cos(a) * 0.04, 0.6, Math.sin(a) * 0.04);
    const p1 = new THREE.Vector3(Math.cos(a) * (0.18 + r() * 0.1), 0.1 + r() * 0.15, Math.sin(a) * (0.18 + r() * 0.1));
    g.add(tube(p0, p1, 0.008, 0.005, rootMat));
  }
  const petals = new Inst(petalGeo(prof.round, 0.14, 0.04, 6), petalMat(0.4, base, 0.12), 2 * 8 * 6);
  const lips = new Inst(petalGeo(prof.ovate, 0.5, 0.15, 5), petalMat(0.45), 2 * 8);
  const stemMat = matStd(0x6e8a45, 0.7);
  [0.4, Math.PI + 0.4].forEach((a0) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.9, 0),
      new THREE.Vector3(Math.cos(a0) * 0.2, 1.3, Math.sin(a0) * 0.2),
      new THREE.Vector3(Math.cos(a0) * 0.45, 1.55, Math.sin(a0) * 0.45),
      new THREE.Vector3(Math.cos(a0) * 0.75, 1.62, Math.sin(a0) * 0.75),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.012, 5, false), stemMat));
    const nF = 8;
    for (let f = 0; f < nF; f++) {
      const t = 0.18 + (f / (nF - 1)) * 0.82;
      const c = curve.getPoint(t);
      const out = new THREE.Vector3(Math.cos(a0 + 1.4), 0.2, Math.sin(a0 + 1.4)).normalize();
      const fm = flowerMatrix(c, out, f);
      const s = 0.19 - 0.04 * (f / nF);
      // 5 กลีบ: กลีบเลี้ยงบน 1 + ข้างล่าง 2, กลีบดอกข้าง 2
      const set: Array<[number, number, number]> = [[Math.PI / 2, 1, 0.95], [Math.PI / 2 + 2.2, 1, 0.95], [Math.PI / 2 - 2.2, 1, 0.95], [Math.PI / 2 + 1.1, 0.9, 0.85], [Math.PI / 2 - 1.1, 0.9, 0.85]];
      set.forEach(([a, l, w], pi) => {
        petals.add(petalMatrix(fm, new THREE.Vector3(0, 0, 0), planar(a, 0.1), s * l, s * w), pi < 3 ? base : tip, 0.14, r);
      });
      lips.add(petalMatrix(fm, new THREE.Vector3(0, -0.01, 0.01), planar(-Math.PI / 2, 0.3), s * 0.42, s * 0.3), lip, 0.1, r);
    }
  });
  g.add(petals.done(), lips.done());
  sway.push({ obj: g, phase: r() * 6, amp: 0.01 });
  return { group: g, sway, lily: g };
}

/** รองเท้านารี (Paphiopedilum): ใบสายพานลายจุดเป็นพุ่มเตี้ย ก้านดอกตั้ง ดอกเดี่ยว: กลีบกลางบนใหญ่ กลีบข้างห้อยโค้ง และกระเป๋ารูปรองเท้า */
function paphiopedilum(r: Rng): Flora {
  const g = new THREE.Group();
  const leaves = new Inst(petalGeo(prof.strap, 0.4, 0.45, 8), petalMat(0.35), 12);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + r() * 0.3;
    const dir = new THREE.Vector3(Math.cos(a) * 0.85, 0.5 + (i % 2) * 0.12, Math.sin(a) * 0.85);
    leaves.add(petalMatrix(null, new THREE.Vector3(0, 0.12, 0), dir, 0.55, 0.12), i % 2 ? 0x2f6f44 : 0x4f8a4e, 0.25, r);
  }
  g.add(leaves.done());
  const top = new THREE.Vector3(0, 0.82, 0);
  g.add(tube(new THREE.Vector3(0, 0.12, 0), top, 0.014, 0.01, matStd(0x6a7a3a, 0.8)));
  const fm = flowerMatrix(top.clone().add(new THREE.Vector3(0, 0, 0.02)), new THREE.Vector3(0, 0.1, 1), 0);
  const dorsal = new Inst(petalGeo(prof.ovate, 0.25, 0.1, 7), petalMat(0.4), 1);
  dorsal.add(petalMatrix(fm, new THREE.Vector3(0, 0.0, 0), planar(Math.PI / 2, 0.12), 0.3, 0.26), 0xf3e6ee);
  const sidePetals = new Inst(petalGeo(prof.thin, 0.1, 0.3, 8), petalMat(0.4), 2);
  [0.1, Math.PI - 0.1].forEach((a, i) => sidePetals.add(petalMatrix(fm, new THREE.Vector3(0, 0, 0), planar(a, 0.1).add(new THREE.Vector3(0, -0.25, 0)), 0.42, 0.1, i ? -0.3 : 0.3), 0xb0586f));
  const dsMat = petalMat(0.5);
  const stripes = new Inst(petalGeo(prof.thin, 0.05, 0.05, 4), dsMat, 3);
  [-0.07, 0, 0.07].forEach((x) => stripes.add(petalMatrix(fm, new THREE.Vector3(x * 0.6, 0.02, 0.012), planar(Math.PI / 2 + x * 2, 0.12), 0.24, 0.03), 0x7ea55a));
  // กระเป๋า (pouch)
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xc97b8e, roughness: 0.35 }));
  pouch.scale.set(0.085, 0.075, 0.125);
  pouch.position.set(0, 0.74, 0.1);
  pouch.rotation.x = 0.35;
  g.add(dorsal.done(), sidePetals.done(), stripes.done(), pouch);
  return { group: g, sway: [{ obj: g, phase: r() * 6, amp: 0.006 }], lily: g };
}

/** บุหรงรำไพพรรณี (Dasymaschalon): ไม้ต้นเล็ก ใบเป็นมัน ดอกกลีบยาวแคบห้อยลงสีเหลืองอมเขียว */
function burong(r: Rng): Flora {
  const g = new THREE.Group();
  const bark = matStd(0x5d4330, 0.9);
  const trunkTop = new THREE.Vector3(0, 1.1, 0);
  g.add(tube(new THREE.Vector3(0, 0, 0), trunkTop, 0.07, 0.04, bark));
  const leaves = new Inst(new THREE.SphereGeometry(1, 8, 6), matStd(0x2f7a3a, 0.35), 150);
  const petals = new Inst(petalGeo(prof.thin, 0.05, 0.12, 6), petalMat(0.5, 0x4a5a10, 0.1), 28 * 6);
  const sepals = new Inst(petalGeo(prof.ovate, 0.1, 0.0, 4), petalMat(0.6), 28 * 3);
  const branchEnds: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.5;
    const h0 = 0.8 + (i % 3) * 0.28;
    const p0 = new THREE.Vector3(0, h0, 0);
    const p1 = new THREE.Vector3(Math.cos(a) * (0.7 + r() * 0.35), h0 + 0.3 + r() * 0.35, Math.sin(a) * (0.7 + r() * 0.35));
    g.add(tube(p0, p1, 0.022, 0.01, bark));
    branchEnds.push(p1);
    for (let l = 0; l < 22; l++) {
      const t = 0.25 + r() * 0.75;
      const c = p0.clone().lerp(p1, t).add(new THREE.Vector3((r() - 0.5) * 0.2, (r() - 0.3) * 0.18, (r() - 0.5) * 0.2));
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
      leaves.add(new THREE.Matrix4().compose(c, q, new THREE.Vector3(0.05 + r() * 0.02, 0.012, 0.15 + r() * 0.06)), 0x2f7a3a, 0.25, r);
    }
  }
  // ดอกห้อยใต้กิ่ง: กลีบยาวแคบ 3 กลีบห้อยลง + กลีบเลี้ยงสั้น 3
  for (let f = 0; f < 28; f++) {
    const e = branchEnds[f % branchEnds.length];
    const p0 = new THREE.Vector3(0, 1.0 + (f % 3) * 0.28, 0);
    const c = p0.clone().lerp(e, 0.35 + r() * 0.6).add(new THREE.Vector3((r() - 0.5) * 0.1, -0.06, (r() - 0.5) * 0.1));
    for (let p = 0; p < 3; p++) {
      const a = (p / 3) * Math.PI * 2 + r();
      const dir = new THREE.Vector3(Math.cos(a) * 0.3, -1, Math.sin(a) * 0.3);
      petals.add(petalMatrix(null, c, dir, 0.26 + r() * 0.08, 0.03), 0xd8d878, 0.14, r);
      sepals.add(petalMatrix(null, c, new THREE.Vector3(Math.cos(a + 0.5) * 1, -0.35, Math.sin(a + 0.5) * 1), 0.05, 0.035), 0x8aa046);
    }
  }
  g.add(leaves.done(), petals.done(), sepals.done());
  return { group: g, sway: [{ obj: g, phase: r() * 6, amp: 0.008 }], lily: g };
}

/** แปลงปลูก + ป้ายชื่อทองเหลืองเล็ก ๆ — ทุกชนิดอยู่ในกระถางหินกลม */
function plaqueTexture(th: string, latin: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 200;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, 200);
  bg.addColorStop(0, '#2c1a22');
  bg.addColorStop(1, '#170b11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 200);
  ctx.strokeStyle = '#e3b866';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 184);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  let size = 54;
  do {
    ctx.font = `700 ${size}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
    size -= 3;
  } while (ctx.measureText(th).width > 460 && size > 24);
  ctx.fillText(th, 256, 84);
  ctx.fillStyle = '#e3b866';
  ctx.font = 'italic 600 30px "Noto Sans Thai", Georgia, serif';
  ctx.fillText(latin, 256, 148);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function bed(radius: number, th: string, latin: string, facing: number): THREE.Group {
  const g = new THREE.Group();
  const stone = matStd(0xd9cdb6, 0.75);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, 0.14, 32), stone);
  ring.position.y = 0.07;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.99, 0.018, 6, 44), matStd(0xd4a850, 0.3, 0.8));
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.14;
  g.add(ring, trim);
  // ป้ายชื่อ (หันหน้าออกจากสระ)
  const plaque = new THREE.Group();
  const leg = tube(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.38, 0), 0.012, 0.012, matStd(0xd4a850, 0.3, 0.8));
  leg.rotation.set(0, 0, 0);
  leg.quaternion.setFromUnitVectors(Z, UP);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshBasicMaterial({ map: plaqueTexture(th, latin), toneMapped: false }));
  plate.position.set(0, 0.46, 0.012);
  plate.rotation.x = -0.35;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.02), matStd(0x2b1a12, 0.5));
  back.position.set(0, 0.46, 0);
  back.rotation.x = -0.35;
  plaque.add(leg, back, plate);
  plaque.position.set(0, 0.14, radius + 0.28);
  g.add(plaque);
  g.rotation.y = facing;
  return g;
}

/**
 * พรรณไม้ทั้ง 6 ชนิด: บัวอยู่กลางสระ ที่เหลือปลูกในกระถางหินล้อมสระ (ระยะ ring จากศูนย์กลางห้อง)
 */
export function buildFlora(r: Rng, ring: number, pondY: number): Flora {
  const group = new THREE.Group();
  const sway: Flora['sway'] = [];
  const lilyGroup = buildWaterLilies(r, pondY);
  group.add(lilyGroup);

  const species: Array<{ angle: number; make: () => Flora; th: string; latin: string; scale: number; model: { url: string; height: number; spin: number } }> = [
    { angle: 235, make: () => burong(r), th: 'บุหรงรำไพพรรณี', latin: 'Dasymaschalon rambhaibarniae', scale: 1.15, model: { url: withBase('/models/flora/blossom.glb'), height: 2.3, spin: 0.4 } },
    { angle: 300, make: () => rhynchostylis(r), th: 'ช้างชมพูรำไพพรรณี', latin: 'Rhynchostylis', scale: 1.1, model: { url: withBase('/models/flora/orchid.glb'), height: 1.35, spin: 1.1 } },
    { angle: 5, make: () => vanda(r, 0x6a5fc9, 0x8f83e0, 0x3a2f8a), th: 'แวนด้า “ศรีสวัสดิวัตน์”', latin: 'Vanda ‘Sri-Svasti’', scale: 1.1, model: { url: withBase('/models/flora/orchid.glb'), height: 1.45, spin: 2.0 } },
    { angle: 65, make: () => vanda(r, 0xe9779f, 0xf7bdd4, 0xb02a68), th: 'แวนด้าควีนรำไพพรรณี', latin: 'Vanda ‘Queen Rambhai Barni’', scale: 1.1, model: { url: withBase('/models/flora/orchid.glb'), height: 1.3, spin: 3.0 } },
    { angle: 125, make: () => paphiopedilum(r), th: 'รองเท้านารีรำไพพรรณี', latin: 'Paphiopedilum', scale: 1.3, model: { url: withBase('/models/flora/orchid.glb'), height: 1.2, spin: 4.0 } },
  ];
  species.forEach((s) => {
    const a = (s.angle * Math.PI) / 180;
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    // ป้ายหันออกนอกสระ → หันป้ายไปทางผู้ชมที่เดินรอบสระ (ด้านนอก) ส่วนดอกหันเข้าสระ
    const outward = Math.atan2(x, z);
    holder.add(bed(0.62, s.th, s.latin, outward));
    const f = s.make();
    f.group.scale.setScalar(s.scale);
    f.group.position.y = 0.14;
    f.group.rotation.y = outward + Math.PI;
    holder.add(f.group);
    sway.push(...f.sway.map((w) => ({ ...w, obj: f.group })));
    // โมเดล 3 มิติจริงมาแทนที่เมื่อโหลดเสร็จ (ถ้าโหลดไม่ได้ ใช้ของเดิมต่อไป)
    void loadFloraModel(s.model.url, s.model.height).then((m) => {
      if (!m) return;
      const inst = m.clone();
      inst.position.y = 0.14;
      inst.rotation.y = s.model.spin;
      holder.remove(f.group);
      holder.add(inst);
      sway.push({ obj: inst, phase: r() * 6, amp: 0.006 });
    });
    group.add(holder);
  });
  return { group, sway, lily: lilyGroup };
}
