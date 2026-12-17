import * as THREE from 'three';
import type { Room } from '@/types';
import { HALL, tx } from './sceneText';
import { buildSignatureRelief } from './signatureRelief';

/**
 * ห้องแสดงหลักแบบ "โถงเกียรติยศเพดานสูง": โดมไฟกลางห้อง · ป้ายชื่อกรอบทอง · พื้นหลังพระนามกลางผนังหลัง
 * · เสาสูงหัวเสาทองรอบโถง + คานบัว · ผนังชั้นบนลายทอง · โคมติดเสา · ซุ้มประตูเรืองแสง · วงแสงบนพื้น
 * ของทุกชิ้นอยู่ชิดผนัง/บนฝ้า/บนพื้น ไม่ขวางทางเดิน
 */
export const HALL_HEIGHT = 8.6;

const DOOR_HW = 1.3; // ครึ่งกว้างซุ้มประตู (ตรงกับ gallery.ts)
const DOOR_STRAIGHT = 2.1;
const COLUMN_H = 5.9; // ยอดเสา → คานบัว
const FONT = '"KPL Serif", "Noto Serif Thai", "Bai Jamjuree", "Noto Sans Thai", "Microsoft YaHei", serif';

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  void document.fonts?.ready.then(() => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
    t.needsUpdate = true;
  });
  return t;
}

/** แสงนวลวงกลม (ใช้กับโคม/แสงบนผนัง) */
function glowTex(inner: string) {
  return canvasTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, inner);
    g.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

/** เส้นซุ้มประตู (ตั้งฉากแล้วโค้งครึ่งวง) ขยายออก pad เมตร */
function archCurve(pad: number, z: number) {
  const r = DOOR_HW + pad;
  const pts: THREE.Vector3[] = [new THREE.Vector3(-r, 0.05, z)];
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI - (Math.PI * i) / 32;
    pts.push(new THREE.Vector3(Math.cos(a) * r, DOOR_STRAIGHT + Math.sin(a) * r, z));
  }
  pts.push(new THREE.Vector3(r, 0.05, z));
  return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.02);
}

export function buildGrandHall(room: Room, open: boolean[]): { group: THREE.Group; tick: (dt: number) => void } {
  const H = HALL_HEIGHT;
  const { position_x: cx, position_z: cz, size_width: w, size_height: d } = room;
  const root = new THREE.Group();
  root.name = 'grand-hall';

  const stone = new THREE.MeshStandardMaterial({ color: 0xf6eee2, roughness: 0.55, emissive: 0x2a211c });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9ac55, roughness: 0.28, metalness: 0.8, emissive: 0x3a2606 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc, toneMapped: false });
  const glowMap = glowTex('rgba(255,236,190,0.95)');
  const halo = (size: number, opacity: number) =>
    new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );

  // ผนังทั้งสี่ในพิกัดของผนังเอง (+z = ด้านในห้อง): 0 หลัง · 1 ซ้าย · 2 ขวา · 3 หน้า
  const walls = [
    { x: cx, z: cz - d / 2, len: w, rot: 0 },
    { x: cx - w / 2, z: cz, len: d, rot: Math.PI / 2 },
    { x: cx + w / 2, z: cz, len: d, rot: -Math.PI / 2 },
    { x: cx, z: cz + d / 2, len: w, rot: Math.PI },
  ].map((wl) => {
    const g = new THREE.Group();
    g.position.set(wl.x, 0, wl.z);
    g.rotation.y = wl.rot;
    root.add(g);
    return { g, len: wl.len };
  });

  // ---------- ผนังชั้นบน: พื้นม่วงเข้มลายทองรังผึ้ง ----------
  const damask = canvasTex(256, 256, (ctx, W) => {
    ctx.fillStyle = '#5a1f3c';
    ctx.fillRect(0, 0, W, W);
    ctx.strokeStyle = 'rgba(231,193,118,0.55)';
    ctx.lineWidth = 3;
    for (const [x, y] of [[0, 0], [256, 0], [128, 128], [0, 256], [256, 256]]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 110);
      ctx.quadraticCurveTo(x + 40, y - 40, x + 110, y);
      ctx.quadraticCurveTo(x + 40, y + 40, x, y + 110);
      ctx.quadraticCurveTo(x - 40, y + 40, x - 110, y);
      ctx.quadraticCurveTo(x - 40, y - 40, x, y - 110);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  damask.wrapS = damask.wrapT = THREE.RepeatWrapping;
  const upperH = H - COLUMN_H - 1.0;

  // ---------- เสา + คานบัว + โคม ----------
  const shaftGeo = new THREE.CylinderGeometry(0.17, 0.2, COLUMN_H - 0.75, 20);
  const fluteGeo = new THREE.CylinderGeometry(0.018, 0.022, COLUMN_H - 0.9, 6);
  const column = (parent: THREE.Group, x: number) => {
    const col = new THREE.Group();
    col.position.set(x, 0, 0.36);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.56), stone);
    plinth.position.y = 0.17;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.05, 8, 24), gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.4;
    const shaft = new THREE.Mesh(shaftGeo, stone);
    shaft.position.y = 0.35 + (COLUMN_H - 0.75) / 2;
    col.add(plinth, ring, shaft);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const flute = new THREE.Mesh(fluteGeo, stone);
      flute.position.set(Math.cos(a) * 0.185, shaft.position.y, Math.sin(a) * 0.185);
      col.add(flute);
    }
    const neck = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 24), gold);
    neck.rotation.x = Math.PI / 2;
    neck.position.y = COLUMN_H - 0.4;
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.17, 0.28, 20), gold);
    bell.position.y = COLUMN_H - 0.24;
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), stone);
    abacus.position.y = COLUMN_H - 0.05;
    // โคมติดเสาและแสงส่องขึ้นจากโคนเสา
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.3, 12), lightMat);
    lamp.position.set(0, 3.3, 0.24);
    const lampGlow = halo(1.1, 0.55);
    lampGlow.position.set(0, 3.3, 0.3);
    const up = halo(1.5, 0.4);
    up.position.set(0, 0.55, 0.3);
    col.add(neck, bell, abacus, lamp, lampGlow, up);
    parent.add(col);
  };

  walls.forEach(({ g, len }, wi) => {
    const edge = len / 2 - 0.55;
    const nearDoor = DOOR_HW + 0.75;
    // ผนังหลังมีซุ้มพระฉายาลักษณ์ → เสาคู่ขนาบซุ้ม; ผนังอื่นเสาขนาบประตู + มุมห้อง
    const xs = wi === 0 ? [-edge, edge] : open[wi] ? [-edge, -nearDoor, nearDoor, edge] : [-edge, -1.6, 1.6, edge];
    xs.forEach((x) => column(g, x));

    const beam = (h: number, depth: number, y: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(len, h, depth), m);
      b.position.set(0, y, 0.1 + depth / 2);
      g.add(b);
    };
    beam(0.34, 0.5, COLUMN_H + 0.17, stone);
    beam(0.07, 0.56, COLUMN_H + 0.02, gold);
    beam(0.3, 0.36, COLUMN_H + 0.49, stone);
    beam(0.09, 0.62, COLUMN_H + 0.69, gold);
    beam(0.03, 0.4, COLUMN_H + 0.34, lightMat);

    const map = damask.clone();
    map.repeat.set(len / 1.3, upperH / 1.3);
    map.needsUpdate = true;
    const upper = new THREE.Mesh(new THREE.PlaneGeometry(len, upperH), new THREE.MeshStandardMaterial({ map, roughness: 0.75, emissive: 0x241019 }));
    upper.position.set(0, COLUMN_H + 0.75 + upperH / 2, 0.11);
    g.add(upper);
    // โคมกลมแถวบน
    for (let x = -len / 2 + 1.4; x < len / 2 - 1; x += 2.4) {
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), lightMat);
      dot.position.set(x, COLUMN_H + 1.25, 0.13);
      const h2 = halo(0.8, 0.6);
      h2.position.set(x, COLUMN_H + 1.25, 0.14);
      g.add(dot, h2);
    }
  });

  // ---------- ซุ้มประตูเรืองแสง ----------
  const doorColors = [0xf3c96b, 0xff8fb8, 0xb59bff, 0xf3c96b];
  const pulses: THREE.MeshBasicMaterial[] = [];
  walls.forEach(({ g }, wi) => {
    if (!open[wi]) return;
    const core = new THREE.MeshBasicMaterial({ color: doorColors[wi], toneMapped: false });
    const soft = new THREE.MeshBasicMaterial({ color: doorColors[wi], transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    pulses.push(soft);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve(0.24, 0.17), 90, 0.028, 8), core));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve(0.24, 0.17), 90, 0.13, 8), soft));
  });

  // ---------- พื้นหลังพระนามเดิม: ลายพระหัตถ์ทองนูน · พระนาม · ชื่ออังกฤษ · วาระ 120 / 100 ----------
  const back = walls[0].g;
  if (!open[0]) {
    const names0 = tx(HALL.name);
    const plateTex = canvasTex(2100, 700, (ctx, pw) => {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      const f = (size: number, weight = 700) => `${weight} ${size}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
      const gg = ctx.createLinearGradient(0, 0, pw, 0);
      gg.addColorStop(0, '#f6dca0');
      gg.addColorStop(0.5, '#fff3cf');
      gg.addColorStop(1, '#f6dca0');
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 18;
      // แถวบนสุดเว้นไว้ให้ลายพระหัตถ์ทองนูน
      ctx.fillStyle = gg;
      ctx.font = f(128);
      ctx.fillText(names0[0], pw / 2, 330);
      ctx.font = f(78);
      ctx.fillText(names0[1], pw / 2, 430);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e9c27a';
      ctx.fillRect(pw / 2 - 260, 462, 520, 3);
      ctx.fillStyle = '#ffffff';
      ctx.font = f(44, 500);
      ctx.fillText(tx(HALL.sub), pw / 2, 528);
      ctx.fillStyle = '#f3d48f';
      ctx.font = f(40, 500);
      ctx.fillText(tx(HALL.years), pw / 2, 625);
    });
    // ยกขึ้นจากตำแหน่งเดิมให้พ้นพระเศียรของพระบรมรูป อ่านพระนามได้เต็ม
    const lift = 1.9;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.5), new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, toneMapped: false }));
    plate.position.set(0, 2.15 + lift, 0.14);
    const aura = halo(7, 0.22);
    aura.scale.y = 0.55;
    aura.position.set(0, 2.15 + lift, 0.125);
    const sig = buildSignatureRelief(1.85);
    sig.position.set(0, 3.02 + lift, 0.16);
    back.add(aura, plate, sig);
  }

  // ---------- ฝ้าสูง เจาะช่องโดม ----------
  const domeR = Math.min(w, d) * 0.36;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, -d / 2);
  shape.lineTo(w / 2, -d / 2);
  shape.lineTo(w / 2, d / 2);
  shape.lineTo(-w / 2, d / 2);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, domeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const ceil = new THREE.Mesh(new THREE.ShapeGeometry(shape, 48), new THREE.MeshStandardMaterial({ color: 0xf3e6d4, roughness: 0.9, emissive: 0x4a3a2c }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, H, cz);
  root.add(ceil);

  const domeMap = canvasTex(64, 256, (ctx, W, Hh) => {
    const g = ctx.createLinearGradient(0, 0, 0, Hh);
    g.addColorStop(0, '#fff3d2');
    g.addColorStop(0.5, '#f1c277');
    g.addColorStop(1, '#a2643c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, Hh);
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(domeR, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: domeMap, side: THREE.BackSide, toneMapped: false }));
  dome.scale.y = 0.55;
  dome.position.set(cx, H, cz);
  root.add(dome);
  for (const [r, y, tube, m] of [[domeR, H - 0.02, 0.11, gold], [domeR - 0.2, H - 0.01, 0.045, lightMat], [domeR + 0.35, H - 0.02, 0.05, gold]] as const) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 96), m);
    t.rotation.x = Math.PI / 2;
    t.position.set(cx, y, cz);
    root.add(t);
  }
  const bulbs = 16;
  for (let i = 0; i < bulbs; i++) {
    const a = (i / bulbs) * Math.PI * 2;
    const r = domeR * 0.82;
    const y = H + domeR * 0.55 * Math.sqrt(1 - 0.82 * 0.82) - 0.08;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), lightMat);
    b.position.set(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r);
    const h2 = halo(0.9, 0.7);
    h2.position.set(b.position.x, y - 0.12, b.position.z);
    h2.rotation.x = Math.PI / 2;
    root.add(b, h2);
  }

  // ---------- ป้ายชื่อนิทรรศการเหนือผนังหลัง ----------
  const names = tx({
    th: ['รัศมีรำไพ', 'หนึ่งศตวรรษแห่งการสร้างสรรค์สังคม'],
    en: ['The Radiance of Rambhai', 'A Century of Creating a Better Society'],
    zh: ['兰派之光', '社会创造的百年'],
  });
  const banner = canvasTex(2048, 300, (ctx, W, Hh) => {
    const bg = ctx.createLinearGradient(0, 0, 0, Hh);
    bg.addColorStop(0, '#6b2347');
    bg.addColorStop(1, '#3b0f26');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, Hh);
    ctx.fillStyle = '#e8c06f';
    ctx.fillRect(0, 8, W, 8);
    ctx.fillRect(0, Hh - 16, W, 8);
    ctx.textAlign = 'center';
    const fit = (text: string, size: number, weight: number) => {
      do {
        ctx.font = `${weight} ${size}px ${FONT}`;
        size -= 3;
      } while (ctx.measureText(text).width > W * 0.92 && size > 26);
    };
    const gg = ctx.createLinearGradient(0, 40, 0, 170);
    gg.addColorStop(0, '#fff4cc');
    gg.addColorStop(1, '#e0ad52');
    ctx.fillStyle = gg;
    fit(names[0], 124, 800);
    ctx.fillText(names[0], W / 2, 150);
    ctx.fillStyle = '#ffe3ee';
    fit(names[1], 62, 700);
    ctx.fillText(names[1], W / 2, 246);
  });
  // ป้ายตรง (ไม่โค้ง) กรอบทอง ติดหน้าคานบัวของผนังหลัง
  const signW = Math.min(6.6, w - 2.6);
  const signH = (signW * 300) / 2048;
  const sign = new THREE.Group();
  sign.position.set(0, COLUMN_H + 0.72, 0.8);
  const frameBox = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.16, signH + 0.16, 0.08), gold);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), new THREE.MeshBasicMaterial({ map: banner, toneMapped: false }));
  face.position.z = 0.046;
  sign.add(frameBox, face);
  walls[0].g.add(sign);

  // ---------- วงแสงบนพื้นรอบแท่นพระบรมรูป ----------
  const floorRing = (r: number, width: number, color: number, opacity: number) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r, r + width, 96),
      new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false, toneMapped: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, 0.022, cz);
    root.add(m);
    return m;
  };
  floorRing(2.45, 0.07, 0xffe1a0, 1);
  floorRing(2.56, 0.3, 0xffc98a, 0.22);
  floorRing(3.7, 0.04, 0xd9ac55, 1);

  const warm = new THREE.PointLight(0xffdfb0, 26, 14, 2);
  warm.position.set(cx, H - 1.2, cz);
  root.add(warm);

  let t = 0;
  return {
    group: root,
    tick: (dt: number) => {
      t += dt;
      pulses.forEach((m, i) => (m.opacity = 0.22 + 0.12 * (0.5 + 0.5 * Math.sin(t * 1.6 + i))));
    },
  };
}
