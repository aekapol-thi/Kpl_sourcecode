import * as THREE from 'three';
import type { Room } from '@/types';
import { addGalleryDecor } from './galleryDecor';

/**
 * ห้องจัดแสดงสไตล์ "แกลเลอรีพิพิธภัณฑ์สมัยใหม่" — ใช้เป็นสไตล์เริ่มต้นของนิทรรศการ
 *  - ผนังสีครีมนวล + ผนังหลังเป็นสีเน้น (ชั้น 1 = ม่วงกุหลาบเข้ม, ชั้น 2 = เขียวหยก) ให้บอร์ดเด่น
 *  - พื้นไม้โอ๊กอ่อนเงา ปูพรมกลางห้อง บัวเชิงผนังไม้เข้ม
 *  - แถบลายไทยทองรอบห้องใต้ฝ้า เส้นไฟทองซ่อนในบัว ฝ้าขาวมีแผงไฟสี่เหลี่ยม
 *  - ป้ายชื่อโซนขนาดใหญ่บนผนังขวา (ผนังที่ไม่วางบอร์ด)
 * ทุกอย่างสร้างจากรูปทรง/ผืนผ้าใบ ไม่ใช้ไฟล์ภาพ — โหลดเร็วและไม่มีลิขสิทธิ์ภาพ
 *
 * ระบบพิกัดผนังเหมือน interiors.ts: ผนังแต่ละด้านหมุนให้ +z ชี้เข้าห้อง ผิวด้านในอยู่ที่ z = 0.1
 */
export const GALLERY_HEIGHT = 4.2;
const FACE = 0.1;

const PALETTES: Record<number, Array<{ wall: number; deep: number; line: string }>> = {
  // ชั้น 1: โทนม่วงกุหลาบ/ไวน์/ม่วงครามสลับกันไปทีละโซน
  1: [
    { wall: 0x5a2240, deep: 0x3c1229, line: '#e3b866' },
    { wall: 0x4b2a5a, deep: 0x2e1a3a, line: '#e6c27a' },
    { wall: 0x6a2c34, deep: 0x431a20, line: '#e8bd6b' },
    { wall: 0x3f2c5e, deep: 0x261a3d, line: '#dfbf7a' },
  ],
  // ชั้น 2: โทนเขียวหยก/เขียวน้ำทะเล/เขียวมะกอก/น้ำเงินเข้ม
  2: [
    { wall: 0x2c5a4b, deep: 0x17382e, line: '#e3c27a' },
    { wall: 0x23525f, deep: 0x12333d, line: '#e6c98a' },
    { wall: 0x41592c, deep: 0x273719, line: '#e3c27a' },
    { wall: 0x2a4766, deep: 0x172d44, line: '#e6c98a' },
    { wall: 0x3d4f3a, deep: 0x24301f, line: '#e3c27a' },
  ],
};
const accentFor = (room: Room) => {
  const list = PALETTES[room.floor_level] ?? PALETTES[1];
  return list[(room.display_order ?? 0) % list.length];
};

/** เลขสุ่มแบบกำหนดซ้ำได้ — ห้องเดียวกันหน้าตาเหมือนเดิมทุกครั้ง */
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
const hashOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** พื้นไม้โอ๊กอ่อน: แผ่นกว้าง 0.2 ม. ตามแนวยาวห้อง รอยต่อสลับกัน */
function floorTexture(w: number, d: number, seed: number): THREE.CanvasTexture {
  const ppm = 64;
  return canvasTexture(Math.round(w * ppm), Math.round(d * ppm), (ctx, W, H) => {
    const r = rng(seed);
    const plank = 0.2 * ppm;
    ctx.fillStyle = '#c9a77c';
    ctx.fillRect(0, 0, W, H);
    for (let y = 0, row = 0; y < H; y += plank, row++) {
      let x = -r() * 2 * ppm;
      while (x < W) {
        const len = (1.6 + r() * 1.4) * ppm;
        const tone = 0.9 + r() * 0.2;
        const base = [212, 178, 134].map((v) => Math.min(255, Math.round(v * tone)));
        ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
        ctx.fillRect(x, y, len - 1.5, plank - 1.5);
        // เสี้ยนไม้
        ctx.strokeStyle = 'rgba(120,80,40,0.16)';
        ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          const gy = y + 3 + r() * (plank - 6);
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.lineTo(x + len, gy + (r() - 0.5) * 2);
          ctx.stroke();
        }
        x += len;
      }
      // ร่องระหว่างแถว
      ctx.fillStyle = 'rgba(70,45,25,0.35)';
      ctx.fillRect(0, y + plank - 1.5, W, 1.5);
    }
    // แสงตกกระทบนวลๆ กลางห้อง
    const g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.65);
    g.addColorStop(0, 'rgba(255,240,210,0.18)');
    g.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
}

/** พรมกลางห้อง: พื้นม่วงกุหลาบ/เขียว ขอบทองสองชั้น ลายข้าวหลามตัด */
function rugTexture(wallHex: number, line: string): THREE.CanvasTexture {
  const col = '#' + wallHex.toString(16).padStart(6, '0');
  return canvasTexture(768, 384, (ctx, W, H) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = line;
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, W - 68, H - 68);
    // แถวข้าวหลามตัดตามขอบใน
    ctx.fillStyle = line;
    for (let x = 60; x < W - 50; x += 36) {
      for (const y of [52, H - 52]) {
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 9, y);
        ctx.lineTo(x, y + 9);
        ctx.lineTo(x - 9, y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // ดอกกลางพรม
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.globalAlpha = 0.9;
    for (let k = 0; k < 8; k++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(26, -52, 0, -92);
      ctx.quadraticCurveTo(-26, -52, 0, -12);
      ctx.fill();
    }
    ctx.restore();
  });
}

/** แถบลายไทยทอง (กระหนกเปลวแบบเรขาคณิต) ที่ต่อซ้ำได้แนวนอน — กว้าง 1 รอบ = 1.6 ม. สูง 0.4 ม. */
function friezeTexture(): THREE.CanvasTexture {
  const t = canvasTexture(256, 64, (ctx, W, H) => {
    ctx.fillStyle = '#3f1429';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d9ad5b';
    ctx.fillRect(0, 5, W, 2);
    ctx.fillRect(0, H - 7, W, 2);
    // เปลวกลาง
    const flame = (cx: number, s: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, H - 12);
      ctx.quadraticCurveTo(cx - 26 * s, H - 24, cx - 16 * s, H - 38);
      ctx.quadraticCurveTo(cx - 8 * s, H - 34, cx, H - 54);
      ctx.quadraticCurveTo(cx + 8 * s, H - 34, cx + 16 * s, H - 38);
      ctx.quadraticCurveTo(cx + 26 * s, H - 24, cx, H - 12);
      ctx.fill();
    };
    flame(W / 2, 1);
    flame(0, 0.62);
    flame(W, 0.62);
    // เม็ดไข่ปลาคั่น
    ctx.fillStyle = '#f3d48f';
    for (const x of [W / 4, (W * 3) / 4]) {
      ctx.beginPath();
      ctx.arc(x, H / 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** ป้ายชื่อโซน — เหรียญรหัสโซนซ้าย · กลุ่ม/นิทรรศการ (ทอง) · ชื่อโซน (ขาวนวล) · ชั้น พื้นเข้มกรอบทองสองชั้น */
function zoneTitleTexture(room: Room, accentHex: number): THREE.CanvasTexture {
  const accent = '#' + accentHex.toString(16).padStart(6, '0');
  const m = room.name.match(/^(\d+\.\d+)\s*[·・]\s*(.*)$/);
  const code = m ? m[1] : '';
  const title = m ? m[2] : room.name;
  const group = room.description ?? '';
  const font = (s: number, w = 700) => `${w} ${s}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
  const GOLD = '#e3b866';
  return canvasTexture(1280, 320, (ctx, W, H) => {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, accent);
    bg.addColorStop(1, '#1d0b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    for (let x = -H; x < W; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x + H, 0);
      ctx.stroke();
    }
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 5;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.fillStyle = GOLD;
    for (const [x, y] of [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28], [W / 2, 14], [W / 2, H - 14]]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 11);
      ctx.lineTo(x - 11, y);
      ctx.closePath();
      ctx.fill();
    }
    // เหรียญรหัสโซน (หรือหมายเลขชั้นถ้าไม่มีรหัส)
    const mx = 170;
    const my = H / 2;
    const ring = ctx.createRadialGradient(mx, my, 30, mx, my, 100);
    ring.addColorStop(0, 'rgba(255,230,170,0.25)');
    ring.addColorStop(1, 'rgba(255,230,170,0.02)');
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(mx, my, 100, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(mx, my, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fbe9bd';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = font(code ? 62 : 70, 800);
    ctx.fillText(code || `F${room.floor_level}`, mx, my - 8);
    ctx.fillStyle = GOLD;
    ctx.font = font(22, 600);
    ctx.fillText(code ? 'ZONE' : 'FLOOR', mx, my + 38);
    // ข้อความ
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const x0 = 330;
    const maxW = W - x0 - 70;
    const fit = (txt: string, size: number, min: number, weight = 700) => {
      ctx.font = font(size, weight);
      while (ctx.measureText(txt).width > maxW && size > min) ctx.font = font((size -= 3), weight);
      return ctx.measureText(txt).width <= maxW;
    };
    if (group) {
      ctx.fillStyle = GOLD;
      fit(group, 34, 20, 600);
      ctx.fillText(group, x0, 82);
    }
    ctx.fillStyle = '#fff7e6';
    let lines = [title];
    if (!fit(title, 78, 48)) {
      const chars = [...title];
      let cut = -1;
      for (let k = 0; k < chars.length / 2; k++) {
        for (const i of [Math.floor(chars.length / 2) - k, Math.floor(chars.length / 2) + k]) {
          if (cut < 0 && i > 3 && i < chars.length - 3 && chars[i] === ' ') cut = i;
        }
      }
      if (cut < 0) cut = Math.ceil(chars.length / 2);
      lines = [chars.slice(0, cut).join('').trim(), chars.slice(cut).join('').trim()];
      let size = 58;
      ctx.font = font(size);
      while (lines.some((l) => ctx.measureText(l).width > maxW) && size > 32) ctx.font = font((size -= 3));
    }
    const lh = lines.length > 1 ? 66 : 0;
    const y0 = lines.length > 1 ? 160 : 190;
    lines.forEach((l, i) => ctx.fillText(l, x0, y0 + i * lh));
    ctx.fillStyle = GOLD;
    ctx.font = font(26, 600);
    ctx.fillText(`FLOOR ${room.floor_level}`, x0, H - 52);
  });
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

/** ภาพพื้นหลังผนังที่ Admin เลือก (เต็มผนัง) — โหลดเสร็จแล้วค่อยแสดง */
function backdrop(url: string, len: number, H: number): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, H), mat);
  mesh.position.set(0, H / 2, FACE + 0.006);
  mesh.visible = false;
  const img = new Image();
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    mat.map = tex;
    mat.needsUpdate = true;
    mesh.visible = true;
  };
  img.src = url;
  return mesh;
}

/**
 * ผนังด้านใดของห้องนี้ "เปิดโล่ง" (ไม่สร้างผนัง) = มีโซนอื่นในชั้นเดียวกันต่ออยู่ติดกันด้านนั้น
 * ลำดับ: 0 หลัง(เหนือ) · 1 ซ้าย(ตะวันตก) · 2 ขวา(ตะวันออก) · 3 หน้า(ใต้) — เหลือผนังเฉพาะขอบนอกของชั้น
 */
export function openWalls(room: Room, rooms: Room[]): [boolean, boolean, boolean, boolean] {
  const touches = (o: Room, dx: number, dz: number) => {
    if (o.id === room.id || o.floor_level !== room.floor_level) return false;
    const ex = (room.size_width + o.size_width) / 2;
    const ez = (room.size_height + o.size_height) / 2;
    const rx = o.position_x - room.position_x;
    const rz = o.position_z - room.position_z;
    // ห้องที่อยู่ติดกัน: ห่างกันเท่าครึ่งขนาดรวมตามแกนหนึ่ง และซ้อนทับกันตามอีกแกน
    return dx !== 0 ? Math.abs(rx - dx * ex) < 0.6 && Math.abs(rz) < ez - 0.5 : Math.abs(rz - dz * ez) < 0.6 && Math.abs(rx) < ex - 0.5;
  };
  const has = (dx: number, dz: number) => rooms.some((o) => touches(o, dx, dz));
  return [has(0, -1), has(-1, 0), has(1, 0), has(0, 1)];
}

/** ป้ายชื่อโซนแขวนจากเพดาน (สองแผ่นไขว้ มองเห็นได้จากทุกทิศ): กรอบไม้เข้มขอบทองเหลือง แถบไฟใต้ป้าย สลิงยึดฐานทอง */
function hangingSign(room: Room, accent: number, H: number, cx: number, cz: number): THREE.Group {
  const g = new THREE.Group();
  const w = 4.8;
  const h = w / 4;
  const tex = zoneTitleTexture(room, accent);
  const face = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const frame = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a850, roughness: 0.3, metalness: 0.85 });
  const led = new THREE.MeshBasicMaterial({ color: 0xffe3a8, toneMapped: false });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.6 });
  const y = H - 0.95;
  for (const rot of [0, Math.PI / 2]) {
    const pivot = new THREE.Group();
    pivot.rotation.y = rot;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.07), frame);
    body.position.set(0, y, 0);
    pivot.add(body);
    for (const sz of [1, -1]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), face);
      f.position.set(0, y, sz * 0.037);
      if (sz < 0) f.rotation.y = Math.PI;
      pivot.add(f);
    }
    const edge = (len: number, ex: number, ey: number, vertical: boolean) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(vertical ? 0.025 : len, vertical ? len : 0.025, 0.085), brass);
      m.position.set(ex, y + ey, 0);
      pivot.add(m);
    };
    edge(w + 0.16, 0, h / 2 + 0.07, false);
    edge(w + 0.16, 0, -h / 2 - 0.07, false);
    edge(h + 0.16, w / 2 + 0.07, 0, true);
    edge(h + 0.16, -w / 2 - 0.07, 0, true);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.025, 0.05), led);
    strip.position.set(0, y - h / 2 - 0.1, 0);
    pivot.add(strip);
    const len = H - (y + h / 2 + 0.07);
    for (const sx of [-w / 2 + 0.35, w / 2 - 0.35]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, len, 6), cableMat);
      cable.position.set(sx, y + h / 2 + 0.07 + len / 2, 0);
      pivot.add(cable);
      const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.04, 16), brass);
      canopy.position.set(sx, H - 0.02, 0);
      pivot.add(canopy);
      const clamp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), brass);
      clamp.position.set(sx, y + h / 2 + 0.09, 0);
      pivot.add(clamp);
    }
    g.add(pivot);
  }
  g.position.set(cx, 0, cz);
  return g;
}

/** กลีบดอกไม้ลอยช้า ๆ (อนุภาค) — ให้บรรยากาศมีชีวิตในห้องต้อนรับและสวนดอกไม้ */
function petalField(w: number, d: number, H: number, count: number, cx: number, cz: number): { points: THREE.Points; tick: (dt: number) => void } {
  const tex = canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,236,244,1)');
    g.addColorStop(0.55, 'rgba(244,160,196,0.9)');
    g.addColorStop(1, 'rgba(244,160,196,0)');
    ctx.save();
    ctx.translate(32, 32);
    ctx.scale(0.55, 1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  const r = rng(hashOf(`petals${cx}${cz}`));
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = cx + (r() - 0.5) * (w - 1);
    pos[i * 3 + 1] = r() * (H - 0.4);
    pos[i * 3 + 2] = cz + (r() - 0.5) * (d - 1);
    seed[i * 2] = r() * Math.PI * 2;
    seed[i * 2 + 1] = 0.12 + r() * 0.22;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex, size: 0.3, transparent: true, depthWrite: false, sizeAttenuation: true, toneMapped: false, opacity: 0.9 }));
  points.frustumCulled = false;
  let t = 0;
  const tick = (dt: number) => {
    t += dt;
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] -= seed[i * 2 + 1] * dt;
      pos[i * 3] += Math.sin(t * 0.6 + seed[i * 2]) * 0.18 * dt;
      pos[i * 3 + 2] += Math.cos(t * 0.5 + seed[i * 2]) * 0.14 * dt;
      if (pos[i * 3 + 1] < 0.05) pos[i * 3 + 1] = H - 0.5;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { points, tick };
}

/** ป้ายต้อนรับขนาดใหญ่ในห้องแนะนำโครงการ: ชื่อนิทรรศการ + ตราวาระ 120 / 100 */
function introPlate(room: Room, H: number): THREE.Group {
  const g = new THREE.Group();
  const W = 7.5;
  const Hh = 2.5;
  const tex = canvasTexture(2100, 700, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const f = (s: number, wgt = 700) => `${wgt} ${s}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
    const glow = ctx.createLinearGradient(0, 0, w, 0);
    glow.addColorStop(0, '#f6dca0');
    glow.addColorStop(0.5, '#fff3cf');
    glow.addColorStop(1, '#f6dca0');
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f3d48f';
    ctx.font = f(54);
    ctx.fillText('เทิดพระเกียรติ', w / 2, 110);
    ctx.fillStyle = glow;
    ctx.font = f(128);
    ctx.fillText('สมเด็จพระนางเจ้ารำไพพรรณี', w / 2, 270);
    ctx.font = f(78);
    ctx.fillText('พระบรมราชินี ในรัชกาลที่ 7', w / 2, 375);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e9c27a';
    ctx.fillRect(w / 2 - 260, 410, 520, 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = f(44, 500);
    ctx.fillText('Virtual Exhibition in Honour of Queen Rambhai Barni', w / 2, 480);
    ctx.fillStyle = '#f3d48f';
    ctx.font = f(40, 500);
    ctx.fillText('120 ปี พระราชสมภพ   ·   100 ปี สถาปนาพระบรมราชินี   ·   UNESCO 2026–2027', w / 2, 585);
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  plate.position.set(0, 2.15, FACE + 0.03);
  // รัศมีเรืองแสงด้านหลังป้าย
  const halo = canvasTexture(256, 128, (ctx, w, h) => {
    const gr = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,214,140,0.45)');
    gr.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
  });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.35, Hh * 1.7), new THREE.MeshBasicMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  haloMesh.position.set(0, 2.15, FACE + 0.015);
  g.add(haloMesh, plate);
  g.position.set(room.position_x, 0, room.position_z - room.size_height / 2);
  void H;
  return g;
}

/**
 * เกาะกลางสวนดอกไม้รำไพพรรณี: สระบัวล้อมด้วยกล้วยไม้ — บัวหลวงสีชมพู, ใบบัว, กล้วยไม้ม่วง/ชมพูบนก้านโค้ง
 * ทั้งหมดไหวเบา ๆ มีแสงเรืองและวงน้ำกระเพื่อม (ใช้ InstancedMesh จึงเบา)
 */
function buildGarden(room: Room, H: number): { group: THREE.Group; tick: (dt: number) => void } {
  const group = new THREE.Group();
  group.position.set(room.position_x, 0, room.position_z);
  const r = rng(hashOf(room.slug));
  const dummy = new THREE.Object3D();

  // ฐานหินกลมขอบทอง + น้ำ + ใบบัว
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xd9cdb6, roughness: 0.7 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.25, 0.5, 56), baseMat);
  base.position.y = 0.25;
  const trim = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.045, 10, 64), new THREE.MeshStandardMaterial({ color: 0xd9ad5b, metalness: 0.6, roughness: 0.35 }));
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.5;
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.78, 56), new THREE.MeshStandardMaterial({ color: 0x1b5568, roughness: 0.05, metalness: 0.35, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.508;
  group.add(base, trim, water);

  const padMat = new THREE.MeshStandardMaterial({ color: 0x2f7a4c, roughness: 0.7, side: THREE.DoubleSide });
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 18), padMat, 14);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const rad = 0.5 + r() * 2.1;
    dummy.position.set(Math.cos(a) * rad, 0.518, Math.sin(a) * rad);
    dummy.rotation.set(-Math.PI / 2, 0, r() * 6);
    dummy.scale.setScalar(0.7 + r() * 0.6);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
  }
  group.add(pads);

  // ดอกบัวหลวง: กลีบรูปไข่เรียงวง 2 ชั้น
  const petalGeo = new THREE.SphereGeometry(1, 10, 8);
  const lotusCenters: [number, number][] = [[0, 0], [1.25, 0.6], [-1.15, 0.85], [0.35, -1.45], [-0.6, -1.35], [1.6, -0.9], [-1.8, -0.2]];
  const lotusPetals = lotusCenters.length * 16;
  const lotusMesh = new THREE.InstancedMesh(petalGeo, new THREE.MeshStandardMaterial({ roughness: 0.55, emissive: 0x4a1830, emissiveIntensity: 0.35 }), lotusPetals);
  const up = new THREE.Vector3(0, 0, 1);
  let li = 0;
  lotusCenters.forEach(([x, z], k) => {
    const scale = k === 0 ? 1.25 : 0.8 + r() * 0.3;
    for (let ring = 0; ring < 2; ring++) {
      const n = ring === 0 ? 10 : 6;
      for (let i = 0; i < n; i++) {
        const th = (i / n) * Math.PI * 2 + ring * 0.3;
        const open = ring === 0 ? 0.42 : 0.95;
        const d = new THREE.Vector3(Math.cos(th) * Math.cos(open), Math.sin(open), Math.sin(th) * Math.cos(open));
        const len = (ring === 0 ? 0.36 : 0.3) * scale;
        dummy.position.set(x + d.x * len * 0.9, 0.56 + 0.04 + d.y * len * 0.9, z + d.z * len * 0.9);
        dummy.quaternion.setFromUnitVectors(up, d);
        dummy.scale.set(0.11 * scale, 0.024 * scale, len);
        dummy.updateMatrix();
        lotusMesh.setMatrixAt(li, dummy.matrix);
        const tint = new THREE.Color().setHSL(0.94 + r() * 0.03, 0.78 - ring * 0.14, 0.7 + ring * 0.07);
        lotusMesh.setColorAt(li, tint);
        li++;
      }
    }
  });
  lotusMesh.count = li;
  lotusMesh.instanceColor!.needsUpdate = true;
  group.add(lotusMesh);

  // กล้วยไม้ก้านโค้งรอบขอบสระ: ก้าน (Tube) + ดอก 5 กลีบ
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3c7a4d, roughness: 0.7 });
  const orchidColors = [0x9a58c9, 0xd9549b, 0x7f66d6, 0xe0709f, 0xb06ad6];
  const orchidCount = 7;
  const orchidPetals = new THREE.InstancedMesh(petalGeo, new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: 0x2a0f3a, emissiveIntensity: 0.3 }), orchidCount * 4 * 6);
  const swayers: { obj: THREE.Object3D; phase: number }[] = [];
  let oi = 0;
  for (let k = 0; k < orchidCount; k++) {
    const a = (k / orchidCount) * Math.PI * 2 + 0.2;
    const rx = Math.cos(a);
    const rz = Math.sin(a);
    const height = 1.5 + r() * 0.7;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx * 2.55, 0.5, rz * 2.55),
      new THREE.Vector3(rx * 2.75, 0.5 + height * 0.45, rz * 2.75),
      new THREE.Vector3(rx * 2.35, 0.5 + height * 0.85, rz * 2.35),
      new THREE.Vector3(rx * 1.9, 0.5 + height, rz * 1.9),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.022, 6, false), stemMat);
    group.add(stem);
    const col = new THREE.Color(orchidColors[k % orchidColors.length]);
    for (let f = 0; f < 4; f++) {
      const tpos = curve.getPoint(0.55 + f * 0.15);
      const outward = new THREE.Vector3(rx, 0.35, rz).normalize();
      for (let pI = 0; pI < 6; pI++) {
        const th = (pI / 6) * Math.PI * 2;
        const lateral = new THREE.Vector3(-rz, 0, rx).multiplyScalar(Math.cos(th)).add(new THREE.Vector3(0, 1, 0).multiplyScalar(Math.sin(th)));
        const d = outward.clone().multiplyScalar(0.55).add(lateral.multiplyScalar(0.85)).normalize();
        const len = pI % 3 === 2 ? 0.07 : 0.115;
        dummy.position.copy(tpos).addScaledVector(d, len * 0.8);
        dummy.quaternion.setFromUnitVectors(up, d);
        dummy.scale.set(0.042, 0.012, len);
        dummy.updateMatrix();
        orchidPetals.setMatrixAt(oi, dummy.matrix);
        orchidPetals.setColorAt(oi, col.clone().offsetHSL((r() - 0.5) * 0.03, 0, (pI % 3 === 2 ? 0.1 : 0) + (r() - 0.5) * 0.06));
        oi++;
      }
    }
    swayers.push({ obj: stem, phase: k * 0.9 });
  }
  orchidPetals.count = oi;
  orchidPetals.instanceColor!.needsUpdate = true;
  group.add(orchidPetals);

  // แสงเรืองกลางสระ + แสงทองรอบฐานบนพื้น
  const glowTex = canvasTexture(256, 256, (ctx, w, h) => {
    const gr = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,200,230,0.0)');
    gr.addColorStop(0.6, 'rgba(255,200,230,0.0)');
    gr.addColorStop(0.72, 'rgba(255,214,150,0.55)');
    gr.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
  });
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.022;
  group.add(floorGlow);
  const lamp = new THREE.PointLight(0xffc4e0, 9, 9, 2);
  lamp.position.set(0, 2.4, 0);
  group.add(lamp);

  // วงน้ำกระเพื่อม
  const rippleMats: THREE.MeshBasicMaterial[] = [];
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    rippleMats.push(mat);
    const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 48), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(i === 0 ? 0 : (i - 1) * 1.4, 0.522, i === 0 ? 0.1 : -0.4 + i * 0.5);
    ripples.push(m);
    group.add(m);
  }

  let t = 0;
  const tick = (dt: number) => {
    t += dt;
    group.children.forEach((ch) => {
      if (ch === lotusMesh) ch.position.y = Math.sin(t * 0.9) * 0.012;
    });
    swayers.forEach((s) => {
      s.obj.rotation.z = Math.sin(t * 0.8 + s.phase) * 0.012;
    });
    ripples.forEach((m, i) => {
      const k = (t * 0.28 + i / 3) % 1;
      m.scale.setScalar(0.25 + k * 1.0);
      rippleMats[i].opacity = 0.42 * (1 - k);
    });
  };
  void H;
  return { group, tick };
}

export function buildGalleryRoom(room: Room, rooms: Room[] = []): THREE.Group {
  const H = GALLERY_HEIGHT;
  const w = room.size_width;
  const d = room.size_height;
  const cx = room.position_x;
  const cz = room.position_z;
  const acc = accentFor(room);
  const seed = hashOf(room.slug);
  const root = new THREE.Group();
  root.name = `room-${room.slug}`;

  const ivory = new THREE.MeshStandardMaterial({ color: 0xf1e9db, roughness: 0.92 });
  const accentMat = new THREE.MeshStandardMaterial({ color: acc.wall, roughness: 0.88 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a3326, roughness: 0.6 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf7f1e4, roughness: 0.8 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xf3d48f, toneMapped: false });
  const panelLight = new THREE.MeshBasicMaterial({ color: 0xfff1d2, toneMapped: false });

  // พื้นไม้ + พรม
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: floorTexture(w, d, seed), roughness: 0.42 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  floor.receiveShadow = true;
  root.add(floor);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(7.2, w * 0.45), Math.min(3.6, d * 0.3)), new THREE.MeshStandardMaterial({ map: rugTexture(acc.wall, acc.line), roughness: 0.96 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(cx, 0.012, cz);
  root.add(rug);

  // ผนังสี่ด้าน (0 หลัง · 1 ซ้าย · 2 ขวา · 3 หน้า) — ผนังหลังเป็นสีเน้น
  const open = openWalls(room, rooms);
  const walls = [
    { x: cx, z: cz - d / 2, len: w, rot: 0 },
    { x: cx - w / 2, z: cz, len: d, rot: Math.PI / 2 },
    { x: cx + w / 2, z: cz, len: d, rot: -Math.PI / 2 },
    { x: cx, z: cz + d / 2, len: w, rot: Math.PI },
  ];
  const frieze = friezeTexture();
  walls.forEach((wl, wi) => {
    if (open[wi]) return; // โถงเปิดโล่ง: ไม่สร้างผนังด้านที่ต่อกับโซนอื่น
    const g = new THREE.Group();
    g.position.set(wl.x, 0, wl.z);
    g.rotation.y = wl.rot;
    const L = wl.len;
    g.add(box(L, H, 0.2, 0, H / 2, 0, wi === 0 ? accentMat : ivory));

    const backUrl = room.wall_images?.[String(wi)];
    if (backUrl) g.add(backdrop(backUrl, L, H));

    // บัวเชิงผนังไม้เข้ม
    g.add(box(L, 0.14, 0.05, 0, 0.07, FACE + 0.025, darkWood));
    g.add(box(L, 0.03, 0.07, 0, 0.155, FACE + 0.035, darkWood));
    // แถบลายไทยใต้ฝ้า + เส้นไฟทอง + บัวฝ้า
    const fz = new THREE.MeshStandardMaterial({ map: frieze.clone(), roughness: 0.7 });
    (fz.map as THREE.Texture).repeat.set(L / 1.6, 1);
    (fz.map as THREE.Texture).needsUpdate = true;
    const band = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.4), fz);
    band.position.set(0, H - 0.42, FACE + 0.006);
    g.add(band);
    g.add(box(L, 0.03, 0.04, 0, H - 0.66, FACE + 0.02, glow));
    g.add(box(L, 0.1, 0.09, 0, H - 0.05, FACE + 0.045, cream));
    root.add(g);
  });

  // ฝ้าเพดานขาว + แผงไฟสี่เหลี่ยม
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0xfbf8f1, roughness: 0.95, emissive: 0x6d665a }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(cx, H, cz);
  root.add(ceiling);
  const cols = Math.max(2, Math.round(w / 4.5));
  for (let i = 0; i < cols; i++) {
    const px = cx - w / 2 + (w / cols) * (i + 0.5);
    for (const pz of [-d / 4, d / 4]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.55), panelLight);
      p.rotation.x = Math.PI / 2;
      p.position.set(px, H - 0.012, cz + pz);
      root.add(p);
    }
  }

  // เฟอร์นิเจอร์/ของตกแต่ง: ม้านั่ง กระถางต้นไม้ โคมระย้า คานฝ้า แผงไม้ผนัง เส้นทองฝังพื้น
  addGalleryDecor(root, { w, d, cx, cz, H, open, accent: acc.wall, line: parseInt(acc.line.slice(1), 16), seed, skipFurniture: /garden/.test(room.slug) });

  // ป้ายชื่อโซนแขวนจากเพดาน (ผนังกั้นระหว่างโซนถูกตัดออก จึงใช้ป้ายแขวนบอกว่าอยู่โซนไหน)
  root.add(hangingSign(room, acc.wall, H, cx, cz));

  // แสงในห้อง: โทนขาวอุ่น
  for (const sx of [-0.25, 0.25]) {
    const lamp = new THREE.PointLight(0xffe6c0, 12, Math.max(w, d) * 1.1, 2);
    lamp.position.set(cx + sx * w, H - 0.9, cz);
    root.add(lamp);
  }

  // เอฟเฟกต์เฉพาะโซน: ห้องต้อนรับ (ป้ายใหญ่ + กลีบดอกไม้ลอย) และสวนดอกไม้ (สระบัว กล้วยไม้ กลีบดอกไม้)
  const ticks: Array<(dt: number) => void> = [];
  if (/zone-intro/.test(room.slug)) {
    if (!open[0]) root.add(introPlate(room, H));
    const p = petalField(w, d, H, 70, cx, cz);
    root.add(p.points);
    ticks.push(p.tick);
  }
  if (/garden/.test(room.slug)) {
    const g = buildGarden(room, H);
    root.add(g.group);
    ticks.push(g.tick);
    const p = petalField(w, d, H, 130, cx, cz);
    root.add(p.points);
    ticks.push(p.tick);
  }
  if (ticks.length) root.userData.tick = (dt: number) => ticks.forEach((f) => f(dt));
  return root;
}
