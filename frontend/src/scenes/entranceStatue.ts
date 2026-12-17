import * as THREE from 'three';
import type { Room } from '@/types';
import { loadFloraModel } from './gardenFlora';
import { softBeamMaterial } from './lightFx';
import { withBase } from '@/utils/base';
import { HALL, tx } from './sceneText';

/**
 * แท่นแสดงพระบรมฉายาลักษณ์เสมือน 3 มิติ กลางโซนทางเข้า (ห้องต้อนรับ):
 * แท่นไม้วอลนัทคาดทองเหลือง + ป้ายพระนามด้านหน้า + วงแสงนวลบนพื้น · หุ่นครึ่งพระองค์ (statue.glb ย่อจากไฟล์ Meshy)
 * หันหน้าไปทางใต้ (+z) รับผู้ชมที่เดินเข้าห้อง
 */
export const STATUE_URL = withBase('/models/statue/regal-grace.glb');
const PED_H = 1.15; // ความสูงแท่น (ม.)
const BUST_H = 1.2; // ความสูงหุ่นครึ่งพระองค์บนแท่น

function plaqueTexture(lines: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#e9c877');
  g.addColorStop(1, '#b8893b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 768, 256);
  ctx.strokeStyle = '#6b4a18';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 748, 236);
  ctx.fillStyle = '#3a2208';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // ลดขนาดตัวอักษรให้พอดีป้าย (ภาษาอังกฤษ/จีนยาวต่างจากภาษาไทย)
  const fit = (text: string, size: number, weight: number) => {
    do {
      ctx.font = `${weight} ${size}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
      size -= 2;
    } while (ctx.measureText(text).width > 700 && size > 20);
  };
  fit(lines[0], 54, 700);
  ctx.fillText(lines[0], 384, 92);
  fit(lines[1], 44, 600);
  ctx.fillText(lines[1], 384, 168);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function floorGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,225,170,0.9)');
  g.addColorStop(0.5, 'rgba(255,205,140,0.35)');
  g.addColorStop(1, 'rgba(255,205,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** ลายหินอ่อนขาวนวลมีเส้นเทาเทาอ่อน (สุ่มแบบกำหนดค่าเริ่ม) */
function marbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2ede4';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 14; k++) {
    ctx.strokeStyle = `rgba(${120 + rnd() * 40},${115 + rnd() * 35},${110 + rnd() * 30},${0.12 + rnd() * 0.25})`;
    ctx.lineWidth = 0.6 + rnd() * 2.2;
    ctx.beginPath();
    let x = rnd() * 512;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 512) {
      x += (rnd() - 0.5) * 60;
      y += 20 + rnd() * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}



/**
 * ดอกไม้สีสดโรยเพิ่มทั่วแปลงรอบแท่น (InstancedMesh ชุดเดียว เบามาก): ดอกห้ากลีบแบน ๆ หันขึ้นฟ้า
 * กระจายในวงแหวนสี่เหลี่ยมระหว่างฐานแท่นกับเชือกกั้น
 */
function bloomCarpet(): THREE.InstancedMesh {
  // โทนชมพู-ม่วง: ชมพูหวาน ชมพูเข้ม บานเย็น ม่วงอ่อน ม่วงกล้วยไม้ ม่วงเข้ม ลาเวนเดอร์ + ชมพูขาวเล็กน้อยให้มีมิติ
  const COLORS = [0xff8fc4, 0xff4fa3, 0xe0218a, 0xc77dff, 0x9d4edd, 0x7b2cbf, 0xd8b4fe, 0xffd1e8];
  // ดอกห้ากลีบ: วงกลมหยักเป็นกลีบ วางแบน
  const shape = new THREE.Shape();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = 0.6 + 0.4 * Math.pow(Math.abs(Math.cos(a * 2.5)), 0.6);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, emissive: 0x220a10 });
  const N = 900;
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  let n = 0;
  while (n < N) {
    const x = (rnd() * 2 - 1) * 1.12;
    const z = (rnd() * 2 - 1) * 1.12;
    if (Math.max(Math.abs(x), Math.abs(z)) < 0.7) continue; // เว้นตัวแท่น
    const s = 0.035 + rnd() * 0.035;
    e.set((rnd() - 0.5) * 0.7, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.7);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, 0.22 + rnd() * 0.24, z), q, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(n, m4);
    col.set(COLORS[Math.floor(rnd() * COLORS.length)]);
    mesh.setColorAt(n, col);
    n++;
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.raycast = () => {};
  return mesh;
}

/** ตำแหน่งแท่น (พิกัดโลก) — ใช้ร่วมกับการจัดบอร์ดตั้งพื้นของห้องต้อนรับให้เว้นที่ตรงกลาง */
export function statueSpot(room: Room): { x: number; z: number } {
  return { x: room.position_x, z: room.position_z - 0.2 };
}

export function buildEntranceStatue(room: Room): THREE.Group {
  const g = new THREE.Group();
  g.name = 'entrance-statue';
  const { x, z } = statueSpot(room);
  g.position.set(x, 0, z);

  const walnut = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.3, metalness: 0.12 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a850, roughness: 0.25, metalness: 0.9 });
  const marble = new THREE.MeshStandardMaterial({ map: marbleTexture(), roughness: 0.18, metalness: 0.05 });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x6e1630, roughness: 0.85 });
  const led = new THREE.MeshBasicMaterial({ color: 0xffe3a8, toneMapped: false });
  const box = (m: THREE.Material, w: number, h: number, d: number, y: number, px = 0, pz = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(px, y, pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  // ฐานหินอ่อน 2 ขั้น ขอบทองเหลือง
  box(marble, 1.3, 0.1, 1.3, 0.05);
  box(brass, 1.32, 0.015, 1.32, 0.105);
  box(marble, 1.06, 0.1, 1.06, 0.16);
  box(brass, 1.08, 0.015, 1.08, 0.215);
  // ฐานเสาไม้วอลนัท (บัวคว่ำ)
  box(walnut, 0.84, 0.09, 0.84, 0.265);
  box(brass, 0.76, 0.02, 0.76, 0.32);
  // ตัวเสาวอลนัท + ร่องเส้นทองเหลืองแนวตั้ง 3 เส้นต่อด้าน (ลายเสาคอรินเธียนแบบเรียบ)
  const colH = PED_H - 0.33 - 0.2;
  const colY = 0.33 + colH / 2;
  box(walnut, 0.66, colH, 0.66, colY);
  for (const k of [-0.18, 0, 0.18]) {
    for (const [px, pz, w, d] of [
      [k, 0.332, 0.012, 0.006],
      [k, -0.332, 0.012, 0.006],
      [0.332, k, 0.006, 0.012],
      [-0.332, k, 0.006, 0.012],
    ] as const) {
      if (pz > 0.3) continue; // ด้านหน้ามีป้ายพระนาม — วางเส้นเฉพาะขอบซ้าย-ขวา (ด้านล่าง) ไม่ให้ทับป้าย
      box(brass, w, colH - 0.08, d, colY, px, pz);
    }
  }
  for (const k of [-0.3, 0.3]) box(brass, 0.012, colH - 0.08, 0.006, colY, k, 0.332);
  // หัวเสา: บัวหงายวอลนัท + แถบทอง + แผ่นหินอ่อนบน
  box(brass, 0.7, 0.02, 0.7, PED_H - 0.19);
  box(walnut, 0.8, 0.09, 0.8, PED_H - 0.13);
  box(brass, 0.84, 0.02, 0.84, PED_H - 0.075);
  box(marble, 0.9, 0.065, 0.9, PED_H - 0.032);
  // แถบไฟอุ่นใต้ขั้นหินอ่อน
  for (const [w, d, px, pz] of [
    [1.22, 0.01, 0, 0.646],
    [1.22, 0.01, 0, -0.646],
    [0.01, 1.22, 0.646, 0],
    [0.01, 1.22, -0.646, 0],
  ] as const) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), led);
    st.position.set(px, 0.03, pz);
    g.add(st);
  }
  // ป้ายพระนามทองเหลืองด้านหน้าเสา
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.187),
    new THREE.MeshStandardMaterial({ map: plaqueTexture(tx(HALL.name)), roughness: 0.3, metalness: 0.55 })
  );
  plaque.position.set(0, colY + 0.08, 0.333);
  g.add(plaque);

  // เสากั้นทองเหลือง + เชือกกำมะหยี่แดงเลือดหมู รอบแท่น (ระยะ 1.15 ม.)
  const R = 1.15;
  const posts: Array<[number, number]> = [[-R, -R], [R, -R], [R, R], [-R, R]];
  for (const [px, pz] of posts) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.04, 24), brass);
    base.position.set(px, 0.02, pz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.9, 16), brass);
    pole.position.set(px, 0.47, pz);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), brass);
    ball.position.set(px, 0.95, pz);
    g.add(base, pole, ball);
  }
  for (let i = 0; i < 4; i++) {
    const [ax, az] = posts[i];
    const [bx, bz] = posts[(i + 1) % 4];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ax, 0.86, az),
      new THREE.Vector3((ax + bx) / 2, 0.66, (az + bz) / 2),
      new THREE.Vector3(bx, 0.86, bz),
    ]);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.022, 8, false), velvet);
    g.add(rope);
  }

  // ลำแสงนวลจากเพดานส่องลงมาที่หุ่น
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.85, 3.0, 48, 1, true),
    softBeamMaterial(0xffe7bd, 0.16)
  );
  beam.position.y = 4.2 - 1.5;
  beam.raycast = () => {};
  g.add(beam);

  // วงแสงนวลบนพื้นรอบแท่น
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({ map: floorGlowTexture(), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.015;
  glow.raycast = () => {};
  g.add(glow);

  // กันเดินชนแท่น (กล่องกั้นแนวราบ)
  const guard = new THREE.Object3D();
  guard.userData.barrier = new THREE.Box3(new THREE.Vector3(x - 1.18, 0, z - 1.18), new THREE.Vector3(x + 1.18, 3, z + 1.18));
  g.add(guard);

  // หุ่นครึ่งพระองค์ (โหลดแบบไม่บล็อกฉาก)
  g.add(bloomCarpet());

  // แปลงดอกไม้รอบฐานแท่น (ภายในเชือกกั้น) — โมเดลพุ่มดอกไม้ชุดเดียวกับพุ่มกั้นโซน สี่ด้าน
  void loadFloraModel(withBase('/models/flora/hedge-v2.glb'), 0.42).then((m) => {
    if (!m) return;
    const size = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    const len = 1.85;
    // สำเนาสีสดขึ้น: เพิ่มความอิ่มสีและความสว่างของสีจุดยอด (ไม่กระทบพุ่มชุดอื่นที่ใช้โมเดลเดียวกัน)
    const vivid = m.clone();
    const hsl = { h: 0, s: 0, l: 0 };
    const c = new THREE.Color();
    vivid.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry = mesh.geometry.clone();
      const col = mesh.geometry.getAttribute('color');
      if (!col) return;
      for (let k = 0; k < col.count; k++) {
        c.setRGB(col.getX(k), col.getY(k), col.getZ(k)).getHSL(hsl);
        // ดอก (แดง/ชมพู/ส้ม/เหลือง/ขาว) ดึงเข้าโทนชมพู-ม่วง · ใบเขียวคงไว้ให้ดอกเด่น
        const green = hsl.h > 0.17 && hsl.h < 0.45 && hsl.s > 0.12;
        if (!green) hsl.h = 0.83 + ((hsl.h * 7.3) % 1) * 0.14; // 0.83–0.97 = ม่วงบานเย็น → ชมพู
        c.setHSL(hsl.h % 1, Math.min(1, hsl.s * (green ? 1.2 : 1.7) + (green ? 0 : 0.15)), Math.min(0.85, hsl.l * 1.15));
        col.setXYZ(k, c.r, c.g, c.b);
      }
      col.needsUpdate = true;
    });
    for (let i = 0; i < 4; i++) {
      const bed = vivid.clone();
      const a = (i * Math.PI) / 2; // 0 หน้า · π/2 ขวา · π หลัง · 3π/2 ซ้าย
      bed.scale.set(len / size.x, 1, 1);
      bed.rotation.y = a;
      bed.position.set(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9);
      bed.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).raycast = () => {}) : null));
      g.add(bed);
    }
  });

  void loadFloraModel(STATUE_URL, BUST_H).then((m) => {
    if (!m) return;
    const bust = m.clone();
    bust.position.y = PED_H;
    bust.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.raycast = () => {}; // ใช้กล่องกั้นแทน (ไม่ต้องยิง ray ใส่ 2 แสนหน้า)
      }
    });
    g.add(bust);
  });
  return g;
}
