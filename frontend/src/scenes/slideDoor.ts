/**
 * บานประตูปิดในซุ้มโค้งของห้องหลัก (ทางเข้าโซน 1 และ 2) — คลิกแล้วเปิดการนำเสนอแบบสไลด์ของโซนนั้น
 * ด้านหลังบาน (เห็นจากในห้องโซน) คลิกแล้วกลับห้องหลัก
 */
import * as THREE from 'three';
import type { Room } from '@/types';
import { tx } from './sceneText';

const BACK = { th: 'กลับห้องแสดงหลัก', en: 'Back to the main hall', zh: '返回主展厅' };

/** ปุ่มเล่นวงกลมมีวงแหวนเรืองรอบ — สัญลักษณ์ "กดได้" ที่ไม่ต้องอ่านข้อความ */
function playSymbol(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const circle = (r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };
  const glow = ctx.createRadialGradient(x, y, 60, x, y, 170);
  glow.addColorStop(0, 'rgba(255,227,168,0.75)');
  glow.addColorStop(1, 'rgba(255,227,168,0)');
  ctx.fillStyle = glow;
  circle(170);
  ctx.fill();
  ctx.strokeStyle = '#ffe9bd';
  for (const [r, width, alpha] of [[138, 3, 0.45], [114, 5, 0.85]]) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    circle(r);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff7e6';
  circle(90);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#e3b866';
  ctx.stroke();
  // สามเหลี่ยมเล่น (เลื่อนขวาเล็กน้อยให้ดูอยู่กึ่งกลางวง)
  ctx.fillStyle = '#7a2f4e';
  ctx.beginPath();
  ctx.moveTo(x - 27, y - 46);
  ctx.lineTo(x + 49, y);
  ctx.lineTo(x - 27, y + 46);
  ctx.closePath();
  ctx.fill();
}

function doorTexture(w: number, h: number, label: string): THREE.CanvasTexture {
  const W = 512;
  const H = Math.round((W * h) / w);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const wood = ctx.createLinearGradient(0, 0, W, 0);
  wood.addColorStop(0, '#4a2a1e');
  wood.addColorStop(0.5, '#754531');
  wood.addColorStop(1, '#4a2a1e');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, W, H);

  const gold = '#e3b866';
  ctx.strokeStyle = gold;
  // กรอบโค้งทองตามรูปซุ้ม
  const arch = (inset: number, width: number) => {
    const r = W / 2 - inset;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(inset, H - inset);
    ctx.lineTo(inset, W / 2);
    ctx.arc(W / 2, W / 2, r, Math.PI, 0);
    ctx.lineTo(W - inset, H - inset);
    ctx.closePath();
    ctx.stroke();
  };
  arch(14, 7);
  arch(32, 2);
  // รอยแบ่งสองบาน + กรอบลูกฟักล่าง + มือจับ
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W / 2, 14);
  ctx.lineTo(W / 2, H - 14);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (const x of [58, W / 2 + 30]) ctx.strokeRect(x, H * 0.7, W / 2 - 88, H * 0.23);
  ctx.fillStyle = '#f3d48f';
  for (const x of [W / 2 - 34, W / 2 + 22]) ctx.fillRect(x, H * 0.53, 12, H * 0.12);

  const y = H * 0.36;
  // ด้านหลังบาน: ป้ายข้อความบอกทางกลับ
  ctx.fillStyle = 'rgba(38,12,28,0.92)';
  ctx.fillRect(48, y - 80, W - 96, 160);
  ctx.lineWidth = 4;
  ctx.strokeRect(48, y - 80, W - 96, 160);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3d48f';
  ctx.font = '64px "Segoe UI Symbol", sans-serif';
  ctx.fillText('↩', W / 2, y - 26);
  ctx.fillStyle = '#fff7e6';
  let size = 34;
  do {
    ctx.font = `700 ${size}px "Bai Jamjuree", "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif`;
    size -= 2;
  } while (ctx.measureText(label).width > W - 130 && size > 18);
  ctx.fillText(label, W / 2, y + 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function canvas(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** ลายไม้สักแนวตั้ง */
function woodTexture(base: string): THREE.CanvasTexture {
  return canvas(256, 512, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 512);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 170; i++) {
      const x = rnd() * 256;
      const sway = 3 + rnd() * 9;
      const phase = rnd() * 6;
      ctx.strokeStyle = rnd() < 0.6 ? `rgba(30,12,4,${0.08 + rnd() * 0.2})` : `rgba(255,190,130,${0.04 + rnd() * 0.1})`;
      ctx.lineWidth = 0.6 + rnd() * 2.2;
      ctx.beginPath();
      for (let y = 0; y <= 512; y += 32) ctx.lineTo(x + Math.sin(y / 90 + phase) * sway, y);
      ctx.stroke();
    }
  });
}

function rect(w: number, h: number): THREE.Shape {
  return new THREE.Shape([new THREE.Vector2(-w / 2, -h / 2), new THREE.Vector2(w / 2, -h / 2), new THREE.Vector2(w / 2, h / 2), new THREE.Vector2(-w / 2, h / 2)]);
}

/**
 * ประตูไม้สักบานคู่ด้านหน้า: ลูกฟักนูนขอบลบมุม · มือจับและบานพับทองเหลือง · ช่องแสงรูปพัดเหนือบาน
 * · เหรียญปุ่มเล่นกลางประตู · พื้นผิวเริ่มที่ z = 0.045
 */
function doorFront(shape: THREE.Shape, w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const r = w / 2;
  const spring = h - r; // ความสูงช่วงตรง
  const wood = (base: string, repeat: boolean) => {
    const map = woodTexture(base);
    if (repeat) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(1 / 1.1, 1 / 2.2); // UV ของ ExtrudeGeometry เป็นหน่วยเมตร
    }
    return new THREE.MeshStandardMaterial({ map, roughness: 0.38, metalness: 0.05 });
  };
  const leafMat = wood('#6e3d24', true);
  const panelMat = wood('#83492a', true);
  const trimMat = wood('#4a2616', true);
  const boxMat = wood('#55301d', false);
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8b05a, roughness: 0.25, metalness: 0.85, emissive: 0x3a2a08 });
  const gap = new THREE.MeshBasicMaterial({ color: 0x140804 });

  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => {
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  const box = (bw: number, bh: number, bd: number, m: THREE.Material, x: number, y: number, z: number) =>
    add(new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m), x, y, z);
  const slab = (s: THREE.Shape, depth: number, bevel: number, m: THREE.Material, x: number, y: number, z: number) =>
    add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 28 }), m), x, y, z + bevel);

  add(new THREE.Mesh(new THREE.ShapeGeometry(shape, 28), gap), 0, 0, 0.045); // เงาร่องรอบบาน

  // ---- บานประตูสองบาน
  const leafW = r - 0.075;
  const leafH = spring - 0.05;
  for (const side of [-1, 1]) {
    const cx = side * (0.008 + leafW / 2);
    slab(rect(leafW - 0.016, leafH - 0.016), 0.012, 0.008, leafMat, cx, leafH / 2, 0.046);
    // ลูกฟัก 3 ช่อง: กรอบคิ้วเข้ม + แผ่นนูนตรงกลาง
    const pw = leafW - 0.3;
    for (const [py, ph] of [[0.42, 0.42], [1.02, 0.54], [1.72, 0.54]]) {
      const molding = rect(pw, ph);
      molding.holes.push(new THREE.Path(rect(pw - 0.1, ph - 0.1).getPoints()));
      slab(molding, 0.006, 0.012, trimMat, cx, py, 0.074);
      slab(rect(pw - 0.2, ph - 0.2), 0.002, 0.022, panelMat, cx, py, 0.07);
    }
    // มือจับดึงยาวคู่กลาง + แป้นกุญแจ
    const hx = side * 0.1;
    const bar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 14), brass), hx, 1.02, 0.135);
    bar.castShadow = true;
    for (const dy of [-0.19, 0.19]) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10), brass), hx, 1.02 + dy, 0.105).rotation.x = Math.PI / 2;
      add(new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), brass), hx, 1.02 + dy * 1.25, 0.135);
    }
    add(new THREE.Mesh(new THREE.CircleGeometry(0.024, 16), brass), hx, 0.66, 0.11);
    box(0.008, 0.022, 0.004, gap, hx, 0.655, 0.112);
    // บานพับ + แผ่นกันเตะ
    for (const y of [0.3, 1.1, 1.82]) add(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 10), brass), side * (r - 0.085), y, 0.085);
    box(leafW - 0.12, 0.13, 0.008, brass, cx, 0.11, 0.078);
  }
  box(0.022, leafH, 0.02, trimMat, 0, leafH / 2, 0.082); // คิ้วปิดรอยต่อสองบาน

  // ---- คานเหนือบาน + ช่องแสงรูปพัด
  box(w, 0.1, 0.07, boxMat, 0, spring, 0.08);
  box(w, 0.018, 0.012, brass, 0, spring + 0.05, 0.117);
  box(w, 0.018, 0.012, brass, 0, spring - 0.05, 0.117);
  const fanR = r - 0.09;
  const glass = canvas(512, 256, (ctx) => {
    const gr = ctx.createRadialGradient(256, 256, 10, 256, 256, 260);
    gr.addColorStop(0, '#fff3cf');
    gr.addColorStop(0.55, '#f1c276');
    gr.addColorStop(1, '#8a5a3a');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 512, 256);
  });
  add(new THREE.Mesh(new THREE.CircleGeometry(fanR, 40, 0, Math.PI), new THREE.MeshBasicMaterial({ map: glass, toneMapped: false })), 0, spring + 0.05, 0.06);
  const half = (radius: number, tube: number, m: THREE.Material, y: number, z: number) =>
    add(new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 48, Math.PI), m), 0, y, z);
  half(fanR * 0.36, 0.016, boxMat, spring + 0.05, 0.072);
  half(fanR * 0.7, 0.012, boxMat, spring + 0.05, 0.072);
  for (let i = 1; i < 6; i++) {
    const a = (Math.PI * i) / 6;
    const len = fanR * 0.64;
    const mid = fanR * 0.36 + len / 2;
    box(len, 0.022, 0.018, boxMat, Math.cos(a) * mid, spring + 0.05 + Math.sin(a) * mid, 0.072).rotation.z = a;
  }

  // ---- วงกบในซุ้ม
  half(r - 0.045, 0.045, boxMat, spring, 0.078);
  half(r - 0.1, 0.01, brass, spring, 0.11);
  for (const side of [-1, 1]) box(0.09, spring, 0.07, boxMat, side * (r - 0.045), spring / 2, 0.08);
  box(w - 0.1, 0.025, 0.1, brass, 0, 0.013, 0.1); // ธรณีประตู

  // ---- เหรียญปุ่มเล่นกลางประตู (สัญลักษณ์ว่ากดได้)
  const badge = canvas(512, 512, (ctx) => playSymbol(ctx, 256, 256));
  add(new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), new THREE.MeshBasicMaterial({ map: badge, transparent: true, depthWrite: false, toneMapped: false })), 0, 1.56, 0.14);
  return g;
}

/**
 * บานประตูรูปโค้ง (พิกัดในกรอบผนัง: +z คือด้านในห้องหลัก)
 * shape = เส้นรูปช่องโค้ง · dest = ห้องโซนหลังประตู · hall = ห้องหลัก
 */
export function slideDoor(shape: THREE.Shape, w: number, h: number, dest: Room, hall: Room): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.ShapeGeometry(shape, 28);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h);

  const face = (label: string, z: number, rotY: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: doorTexture(w, h, label), toneMapped: false }));
    m.position.z = z;
    m.rotation.y = rotY;
    g.add(m);
    return m;
  };
  const front = doorFront(shape, w, h);
  front.traverse((o) => (o.userData.slideRoomId = dest.id));
  g.add(front);
  face(tx(BACK), 0.03, Math.PI).userData.backRoomId = hall.id;
  return g;
}
