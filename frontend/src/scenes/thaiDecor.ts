import * as THREE from 'three';

/**
 * เท็กซ์เจอร์ตกแต่งแบบ procedural (วาดด้วย canvas — ไม่ต้องโหลดไฟล์ภาพเพิ่ม)
 * อิงบรรยากาศศาลากลางหลังเก่าตามภาพจำลอง: ผนังปูนทาสีขาว พื้นกระเบื้อง/ไม้กระดานทาสีขาว ฝ้าไม้ตีเกล็ดขาว
 * (ส่วนโครงสร้าง เช่น หน้าต่างโค้ง ประตู บันได โคมระย้า อยู่ใน interiors.ts)
 */

const GOLD = '#d9ad5b';
const GOLD_LIGHT = '#f3d48f';
const PURPLE = '#6e2a46';
const PURPLE_DARK = '#47172b';

const cache = new Map<string, THREE.CanvasTexture>();

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function finish(c: HTMLCanvasElement, key: string): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** สุ่มแบบกำหนด seed — ให้ผลซ้ำเดิมทุกครั้งที่โหลด */
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** เรียกฟังก์ชันวาดซ้ำโดยเลื่อน ±S เพื่อให้ลายที่ล้นขอบต่อกับด้านตรงข้าม (tile ได้) */
function wrapDraw(S: number, draw: (dx: number, dy: number) => void) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) draw(dx, dy);
}

/** เส้นรอยร้าวเดินสุ่ม มีแตกกิ่ง */
function crack(ctx: CanvasRenderingContext2D, r: () => number, x: number, y: number, len: number, w: number, dir: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  let cx = x;
  let cy = y;
  let a = dir;
  for (let i = 0; i < len; i++) {
    a += (r() - 0.5) * 0.9;
    cx += Math.cos(a) * (3 + r() * 5);
    cy += Math.sin(a) * (3 + r() * 5);
    ctx.lineTo(cx, cy);
    if (r() < 0.07 && len > 6) crack(ctx, r, cx, cy, Math.floor(len / 3), w * 0.7, a + (r() < 0.5 ? 0.8 : -0.8));
  }
  ctx.lineWidth = w;
  ctx.stroke();
}

/** สำเนาเท็กซ์เจอร์ที่ใช้ภาพเดียวกันแต่ตั้งค่า repeat ต่างกันได้ */
function repeated(base: THREE.Texture, rx: number, ry: number) {
  const t = base.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

/** พื้นกระเบื้องขาวแบบในภาพตัวอย่าง (ชั้นล่าง) — 1 tile ของ texture = 1m */
export function tileFloorTexture(w: number, d: number): THREE.Texture {
  const key = 'tile-aged';
  let base = cache.get(key);
  if (!base) {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    const r = rng(404);
    const n = 3; // กระเบื้องซีเมนต์ ~33 ซม. ลายหมากรุกสองสีหม่น
    const t = S / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const dark = (i + j) % 2 === 0;
        ctx.fillStyle = dark ? '#b8ae93' : '#dcd2b8';
        ctx.fillRect(i * t, j * t, t, t);
        // คราบสึกในแต่ละแผ่น
        const g = ctx.createRadialGradient(i * t + r() * t, j * t + r() * t, 4, i * t + t / 2, j * t + t / 2, t * 0.8);
        g.addColorStop(0, `rgba(255,250,235,${0.08 + r() * 0.12})`);
        g.addColorStop(1, 'rgba(90,70,40,0.08)');
        ctx.fillStyle = g;
        ctx.fillRect(i * t, j * t, t, t);
        // รอยแตกร้าวของแผ่น
        if (r() < 0.35) {
          ctx.strokeStyle = 'rgba(60,45,28,0.55)';
          crack(ctx, r, i * t + r() * t, j * t + r() * t, 5 + Math.floor(r() * 6), 0.9, r() * Math.PI * 2);
        }
      }
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(80,65,45,${r() * 0.07})`;
      ctx.fillRect(r() * S, r() * S, 2, 2);
    }
    // ร่องยาแนวเก่า
    ctx.strokeStyle = 'rgba(76,64,46,0.85)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo(i * t, 0);
      ctx.lineTo(i * t, S);
      ctx.moveTo(0, i * t);
      ctx.lineTo(S, i * t);
      ctx.stroke();
    }
    base = finish(c, key);
  }
  return repeated(base, w, d);
}

/** พื้นไม้สัก (ชั้นบน) */
export function woodFloorTexture(w: number, d: number): THREE.Texture {
  const key = 'wood';
  let base = cache.get(key);
  if (!base) {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    const planks = 6;
    for (let i = 0; i < planks; i++) {
      const y = (S / planks) * i;
      const tone = 120 + Math.random() * 30;
      ctx.fillStyle = `rgb(${tone + 40},${tone - 10},${tone - 60})`;
      ctx.fillRect(0, y, S, S / planks);
      for (let g = 0; g < 14; g++) {
        ctx.strokeStyle = `rgba(60,30,10,${0.08 + Math.random() * 0.08})`;
        ctx.beginPath();
        const gy = y + Math.random() * (S / planks);
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(S * 0.3, gy + 3, S * 0.6, gy - 3, S, gy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(40,20,5,0.55)';
      ctx.fillRect(0, y, S, 2);
      ctx.fillRect((i * 97) % S, y, 2, S / planks);
    }
    base = finish(c, key);
  }
  return repeated(base, w / 2, d / 2);
}

/** ฝ้าไม้ตีเกล็ดสีขาว (เหมือนภาพตัวอย่างโถงบันได) */
export function ceilingTexture(w: number, d: number): THREE.Texture {
  const key = 'ceiling-aged';
  let base = cache.get(key);
  if (!base) {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    const r = rng(2468);
    ctx.fillStyle = '#efe7d0';
    ctx.fillRect(0, 0, S, S);
    const boards = 8;
    for (let i = 0; i < boards; i++) {
      const x = (S / boards) * i;
      ctx.fillStyle = `rgba(${150 + r() * 25},${125 + r() * 20},${85 + r() * 20},${0.06 + r() * 0.1})`;
      ctx.fillRect(x, 0, S / boards, S);
      ctx.fillStyle = 'rgba(95,76,48,0.7)';
      ctx.fillRect(x, 0, 2.2, S);
    }
    // คราบน้ำรั่วจากหลังคา
    for (let i = 0; i < 5; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 30 + r() * 60;
      wrapDraw(S, (dx, dy) => {
        const g = ctx.createRadialGradient(x + dx, y + dy, 3, x + dx, y + dy, rad);
        g.addColorStop(0, `rgba(120,88,42,${0.06 + r() * 0.05})`);
        g.addColorStop(0.7, `rgba(120,88,42,${0.06})`);
        g.addColorStop(1, 'rgba(120,88,42,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
      });
    }
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = `rgba(90,70,40,${r() * 0.06})`;
      ctx.fillRect(r() * S, r() * S, 2, 3);
    }
    base = finish(c, key);
  }
  return repeated(base, w / 1, d / 1);
}

/** ปูนฉาบทาสีขาวนวล — 1 tile = 4 ม. (UV ของ ExtrudeGeometry เป็นหน่วยเมตร จึงตั้ง repeat = 1/4) */
export function plasterTexture(seed = 0): THREE.Texture {
  const key = 'plaster-aged';
  let base = cache.get(key);
  if (!base) {
    const S = 512;
    const [c, ctx] = canvas(S, S);
    const r = rng(1932);
    // ปูนฉาบทาสีขาวที่ออกเหลืองตามอายุ
    ctx.fillStyle = '#f6edd6';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 7000; i++) {
      ctx.fillStyle = `rgba(${95 + r() * 40},${75 + r() * 30},${40 + r() * 25},${r() * 0.025})`;
      ctx.fillRect(r() * S, r() * S, 2 + r() * 4, 2 + r() * 4);
    }
    // ปื้นสีไม่สม่ำเสมอ (ทาสีซ้ำหลายยุค)
    for (let i = 0; i < 12; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 40 + r() * 110;
      wrapDraw(S, (dx, dy) => {
        const g = ctx.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, rad);
        g.addColorStop(0, `rgba(${r() < 0.5 ? '120,92,50' : '255,250,235'},${0.03 + r() * 0.035})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
      });
    }
    // คราบน้ำไหลเป็นทางตามแนวตั้ง
    for (let i = 0; i < 6; i++) {
      const x = r() * S;
      const y0 = r() * S;
      const len = 90 + r() * 240;
      const w = 5 + r() * 16;
      wrapDraw(S, (dx, dy) => {
        const g = ctx.createLinearGradient(0, y0 + dy, 0, y0 + dy + len);
        g.addColorStop(0, `rgba(125,100,60,${0.04 + r() * 0.03})`);
        g.addColorStop(1, 'rgba(105,78,40,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - w / 2, y0 + dy, w, len);
      });
    }
    // ราขึ้นเป็นจุดคล้ำเขียวหม่น
    for (let i = 0; i < 25; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 1.5 + r() * 5;
      ctx.fillStyle = `rgba(${55 + r() * 20},${62 + r() * 20},${42 + r() * 15},${0.1 + r() * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // ปูนหลุดร่อน: เห็นปูนชั้นใน และบางจุดเห็นอิฐ
    for (let i = 0; i < 3; i++) {
      const x = 30 + r() * (S - 60);
      const y = 30 + r() * (S - 60);
      const brick = i < 1; // เห็นอิฐแค่จุดเดียวต่อแผ่น
      const rad = brick ? 9 + r() * 12 : 12 + r() * 24;
      const pts: [number, number][] = [];
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2;
        const rr = rad * (0.6 + r() * 0.6);
        pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8]);
      }
      const path = () => {
        ctx.beginPath();
        pts.forEach(([px, py], k) => (k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath();
      };
      path();
      ctx.fillStyle = brick ? '#a87358' : '#d9cdb0';
      ctx.fill();
      if (brick) {
        ctx.save();
        path();
        ctx.clip();
        ctx.strokeStyle = 'rgba(70,40,25,0.6)';
        ctx.lineWidth = 1.4;
        for (let by = y - rad; by < y + rad; by += 8) {
          ctx.beginPath();
          ctx.moveTo(x - rad, by);
          ctx.lineTo(x + rad, by);
          ctx.stroke();
          for (let bx = x - rad + ((by / 8) % 2) * 9; bx < x + rad; bx += 18) {
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx, by + 8);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      path();
      ctx.strokeStyle = 'rgba(90,70,45,0.32)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    // รอยร้าวและรอยแตกลายงา
    ctx.strokeStyle = 'rgba(70,52,32,0.6)';
    for (let i = 0; i < 4; i++) crack(ctx, r, r() * S, r() * S, 10 + Math.floor(r() * 16), 0.8 + r() * 0.9, r() * Math.PI * 2);
    base = finish(c, key);
  }
  const t = repeated(base, 0.25, 0.25);
  // เลื่อนจุดเริ่มต่อผนังแต่ละแผ่น ไม่ให้ลายซ้ำกันทุกด้าน
  const sr = rng(seed + 7)();
  t.offset.set(sr, rng(seed + 31)());
  return t;
}

/** ไม้กระดานหน้ากว้างทาสีขาว (โถงซุ้มโค้งตามภาพจำลอง) — 1 tile = 1 ม. */
export function paintedPlankFloorTexture(w: number, d: number): THREE.Texture {
  const key = 'plank-aged';
  let base = cache.get(key);
  if (!base) {
    const S = 256;
    const [c, ctx] = canvas(S, S);
    const r = rng(77);
    ctx.fillStyle = '#c8bda4';
    ctx.fillRect(0, 0, S, S);
    const boards = 4;
    for (let i = 0; i < boards; i++) {
      const y = (S / boards) * i;
      const bh = S / boards;
      ctx.fillStyle = `rgba(${130 + r() * 30},${112 + r() * 25},${82 + r() * 20},${0.1 + r() * 0.1})`;
      ctx.fillRect(0, y, S, bh);
      // สีที่ทาไว้สึกจนเห็นเนื้อไม้ตามแนวทางเดิน
      const g = ctx.createLinearGradient(0, y, 0, y + bh);
      g.addColorStop(0, 'rgba(110,80,48,0)');
      g.addColorStop(0.5, `rgba(110,80,48,${0.12 + r() * 0.2})`);
      g.addColorStop(1, 'rgba(110,80,48,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, S, bh);
      for (let k = 0; k < 12; k++) {
        ctx.strokeStyle = `rgba(95,75,50,${0.05 + r() * 0.08})`;
        ctx.beginPath();
        const gy = y + r() * bh;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(S * 0.3, gy + 2, S * 0.6, gy - 2, S, gy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(52,38,24,0.75)';
      ctx.fillRect(0, y, S, 2.4);
      ctx.fillRect(((i * 97) % S) + 20, y, 2, bh);
      // ตาไม้ / รอยตะปู
      ctx.fillStyle = 'rgba(70,52,34,0.5)';
      ctx.beginPath();
      ctx.arc(r() * S, y + bh / 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    // คราบสกปรกและรอยขูด
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = `rgba(70,55,35,${r() * 0.1})`;
      ctx.fillRect(r() * S, r() * S, 10 + r() * 40, 2 + r() * 5);
    }
    base = finish(c, key);
  }
  return repeated(base, w, d);
}

/** ภาพทิวทัศน์นอกหน้าต่าง (ท้องฟ้า + แนวต้นไม้) วางหลังกระจกให้เห็นแสงวิวภายนอกแทนความมืด */
export function outsideViewTexture(): THREE.CanvasTexture {
  const key = 'outside-aged';
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 256;
  const H = 512;
  const [c, ctx] = canvas(W, H);
  const r = rng(909);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#d6a9bc');
  sky.addColorStop(0.55, '#dde6e4');
  sky.addColorStop(0.8, '#f3ead0');
  sky.addColorStop(1, '#dcd1af');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (const [x, y, rad] of [[60, 90, 34], [95, 80, 26], [180, 150, 30], [150, 160, 22]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(${60 + r() * 25},${98 + r() * 35},${58 + r() * 20},0.9)`;
    ctx.beginPath();
    ctx.arc(r() * W, H * 0.72 + r() * 40, 26 + r() * 34, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7a975a';
  ctx.fillRect(0, H * 0.9, W, H * 0.1);
  // แสงอุ่นอมฝุ่น + กระจกเก่ามีคราบ
  ctx.fillStyle = 'rgba(236,208,150,0.14)';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) {
    const x = r() * W;
    const y = r() * H;
    const rad = 20 + r() * 60;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(0, 'rgba(150,125,80,0.12)');
    g.addColorStop(1, 'rgba(150,125,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** บานประตูไม้ทาสีขาวลูกฟักคู่ (ใช้กับประตูบานคู่ในโถงบันได) */
export function paneledDoorTexture(): THREE.CanvasTexture {
  const key = 'door-aged';
  const hit = cache.get(key);
  if (hit) return hit;
  const W = 256;
  const H = 512;
  const [c, ctx] = canvas(W, H);
  const r = rng(321);
  ctx.fillStyle = '#ddd2b6';
  ctx.fillRect(0, 0, W, H);
  const panel = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#d2c6a8';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(80,64,40,0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(240,232,210,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
  };
  for (const x0 of [12, W / 2 + 6]) {
    panel(x0, 22, W / 2 - 18, 190);
    panel(x0, 232, W / 2 - 18, 258);
  }
  // สีลอก เห็นเนื้อไม้ + คราบสกปรกบริเวณมือจับและโคนบาน
  for (let i = 0; i < 40; i++) {
    const x = r() < 0.5 ? r() * W : W / 2 + (r() - 0.5) * 40;
    const y = r() < 0.5 ? r() * H : H - r() * 60;
    ctx.fillStyle = `rgba(${105 + r() * 30},${75 + r() * 20},${46 + r() * 15},${0.35 + r() * 0.4})`;
    ctx.fillRect(x, y, 3 + r() * 10, 2 + r() * 6);
  }
  const grime = ctx.createLinearGradient(0, H * 0.7, 0, H);
  grime.addColorStop(0, 'rgba(80,60,35,0)');
  grime.addColorStop(1, 'rgba(80,60,35,0.35)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, H * 0.7, W, H * 0.3);
  ctx.fillStyle = 'rgba(60,48,32,0.85)';
  ctx.fillRect(W / 2 - 1.5, 0, 3, H);
  ctx.fillStyle = '#9b7a35';
  ctx.beginPath();
  ctx.arc(W / 2 - 14, H * 0.52, 7, 0, Math.PI * 2);
  ctx.arc(W / 2 + 14, H * 0.52, 7, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** ผนังส่วนล่างทาสีเข้มสึกเป็นรอยขูด (ผนังเก่านิยมทาสีส่วนล่างเข้มกว่า) — 1 tile กว้าง 2 ม. สูง 1.1 ม. */
export function dadoTexture(lengthMeters: number): THREE.Texture {
  const key = 'dado-aged';
  let base = cache.get(key);
  if (!base) {
    const W = 256;
    const H = 140;
    const [c, ctx] = canvas(W, H);
    const r = rng(5150);
    ctx.fillStyle = '#86a08f'; // เขียวเสจนุ่ม ตัดกับผนังครีม
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = `rgba(${r() < 0.5 ? '245,238,215' : '70,55,35'},${r() * 0.12})`;
      ctx.fillRect(r() * W, r() * H, 14 + r() * 60, 1 + r() * 3);
    }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(60,45,25,0)');
    g.addColorStop(1, 'rgba(60,45,25,0.3)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = 'rgba(60,45,28,0.45)';
      crack(ctx, r, r() * W, r() * H, 6 + Math.floor(r() * 8), 0.8, r() * Math.PI * 2);
    }
    base = finish(c, key);
  }
  return repeated(base, lengthMeters / 2, 1);
}

const FONT = '"Bai Jamjuree", "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif';

/** แผ่นจารึกทองเหลืองบนแผ่นไม้สัก สองภาษา (หัวข้อ + ข้อความ + แหล่งที่มา) */
export function plaqueTexture(titleTh: string, titleEn: string, lines: string[], footer: string): THREE.CanvasTexture {
  const W = 512;
  const H = 640;
  const [c, ctx] = canvas(W, H);
  const r = rng(titleTh.length * 31 + lines.length);
  // แผ่นไม้สักเก่า
  ctx.fillStyle = '#4a2f1a';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = `rgba(${30 + r() * 30},${18 + r() * 14},${8},${0.25 + r() * 0.3})`;
    ctx.beginPath();
    const y = r() * H;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + 6, W * 0.7, y - 6, W, y);
    ctx.stroke();
  }
  // แผ่นทองเหลืองหม่น
  const m = 28;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#b08a43');
  g.addColorStop(0.5, '#a07a36');
  g.addColorStop(1, '#8f6c2d');
  ctx.fillStyle = g;
  ctx.fillRect(m, m, W - m * 2, H - m * 2);
  ctx.strokeStyle = 'rgba(55,38,12,0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(m + 14, m + 14, W - (m + 14) * 2, H - (m + 14) * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(m + 22, m + 22, W - (m + 22) * 2, H - (m + 22) * 2);
  // คราบเขียวทองเหลือง + รอยขัดถู
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(${r() < 0.5 ? '80,95,55' : '230,200,130'},${r() * 0.08})`;
    ctx.fillRect(m + r() * (W - m * 2), m + r() * (H - m * 2), 6 + r() * 30, 1 + r() * 3);
  }
  // น็อตมุม
  ctx.fillStyle = '#5a4119';
  for (const [x, y] of [[m + 8, m + 8], [W - m - 8, m + 8], [m + 8, H - m - 8], [W - m - 8, H - m - 8]]) {
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // ตัวอักษรจารึก
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(48,32,10,0.92)';
  ctx.font = `700 40px ${FONT}`;
  // หัวเรื่องยาวตัดเป็น 2 บรรทัดได้ — เลื่อนบรรทัดอังกฤษ/เส้นคั่น/เนื้อความตามบรรทัดสุดท้ายของหัวเรื่อง
  const titleEnd = wrapText(ctx, titleTh, W / 2, 112, W - 120, 46);
  ctx.font = `italic 600 25px ${FONT}`;
  ctx.fillText(titleEn, W / 2, titleEnd + 78);
  ctx.fillRect(W / 2 - 60, titleEnd + 94, 120, 2.5);
  ctx.font = `500 28px ${FONT}`;
  // บรรทัดถัดไปต้องห่างจาก baseline บรรทัดก่อนเท่าความสูงบรรทัด (เดิม +14 ทำให้ข้อความทับกัน)
  let y = titleEnd + 150;
  for (const line of lines) y = wrapText(ctx, line, W / 2, y, W - 130, 36) + 42;
  ctx.font = `500 21px ${FONT}`;
  ctx.fillStyle = 'rgba(60,42,14,0.8)';
  ctx.fillText(footer, W / 2, H - m - 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lh: number): number {
  // ภาษาไทยไม่มีช่องว่างระหว่างคำ — ตัดด้วย Intl.Segmenter ถ้ามี
  const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  const words = seg ? [...seg.segment(text)].map((x) => x.segment) : text.split(/(\s+)/);
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line + w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line.trim(), cx, yy);
      line = w;
      yy += lh;
    } else line = test;
  }
  if (line.trim()) ctx.fillText(line.trim(), cx, yy);
  return yy;
}

/** แถบเส้นเวลาประวัติศาสตร์ปิดทอง บนแผ่นไม้สักเข้ม — ใช้เป็นฟรีซรอบผนัง */
export function friezeTexture(lengthMeters: number, items: [string, string][], heightMeters = 0.5): THREE.CanvasTexture {
  const ppm = 128;
  const W = Math.round(lengthMeters * ppm);
  const H = Math.round(heightMeters * ppm);
  const [c, ctx] = canvas(W, H);
  const r = rng(W);
  ctx.fillStyle = '#3e2615';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(${20 + r() * 25},${12 + r() * 12},6,${0.25 + r() * 0.3})`;
    ctx.beginPath();
    const y = r() * H;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + 3, W * 0.7, y - 3, W, y);
    ctx.stroke();
  }
  // เส้นขอบทอง
  ctx.strokeStyle = '#b9923f';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.lineWidth = 1;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  const cell = W / items.length;
  items.forEach(([year, text], i) => {
    const cx = cell * (i + 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e3bd63';
    ctx.font = `700 ${Math.round(H * 0.38)}px ${FONT}`;
    ctx.fillText(year, cx, H * 0.45);
    ctx.fillStyle = 'rgba(236,214,160,0.92)';
    ctx.font = `500 ${Math.round(H * 0.24)}px ${FONT}`;
    // ตัดข้อความยาวเป็นสองบรรทัด
    wrapText(ctx, text, cx, H * 0.74, cell - 36, H * 0.24);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(185,146,63,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cell * i, 16);
      ctx.lineTo(cell * i, H - 16);
      ctx.stroke();
      ctx.fillStyle = '#b9923f';
      ctx.beginPath();
      ctx.moveTo(cell * i, H / 2 - 7);
      ctx.lineTo(cell * i + 7, H / 2);
      ctx.lineTo(cell * i, H / 2 + 7);
      ctx.lineTo(cell * i - 7, H / 2);
      ctx.closePath();
      ctx.fill();
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** หน้าปัดนาฬิกาแขวนผนังโบราณ: เลขโรมัน ขอบทองเหลือง กระจกขึ้นฝ้า */
export function clockFaceTexture(): THREE.CanvasTexture {
  const key = 'clock-face';
  const hit = cache.get(key);
  if (hit) return hit;
  const S = 512;
  const [c, ctx] = canvas(S, S);
  const r = rng(1);
  const cx = S / 2;
  ctx.fillStyle = '#5a3d22';
  ctx.beginPath();
  ctx.arc(cx, cx, cx, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(cx, cx, cx * 0.6, cx, cx, cx * 0.95);
  g.addColorStop(0, '#d9c9a2');
  g.addColorStop(1, '#a98f5c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, cx * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.arc(cx, cx, cx * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,35,15,0.9)';
  ctx.lineWidth = 4;
  ctx.stroke();
  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#2a1c0c';
  ctx.font = `700 40px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  numerals.forEach((n, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * cx * 0.64, cx + Math.sin(a) * cx * 0.64);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(n, 0, 0);
    ctx.restore();
  });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const len = i % 5 === 0 ? 16 : 7;
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * cx * 0.78, cx + Math.sin(a) * cx * 0.78);
    ctx.lineTo(cx + Math.cos(a) * (cx * 0.78 - len), cx + Math.sin(a) * (cx * 0.78 - len));
    ctx.stroke();
  }
  // คราบ/รอยอับบนหน้าปัด
  for (let i = 0; i < 20; i++) {
    const x = cx + (r() - 0.5) * cx * 1.4;
    const y = cx + (r() - 0.5) * cx * 1.4;
    const rad = 10 + r() * 40;
    const gg = ctx.createRadialGradient(x, y, 1, x, y, rad);
    gg.addColorStop(0, 'rgba(120,90,45,0.18)');
    gg.addColorStop(1, 'rgba(120,90,45,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** ป้ายชื่อห้องพื้นม่วงขอบทองลายไทย */
export function roomSignTexture(title: string): THREE.CanvasTexture {
  const W = 1024;
  const H = 200;
  const [c, ctx] = canvas(W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, PURPLE);
  bg.addColorStop(1, PURPLE_DARK);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // ขอบทองสองชั้น
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // ดอกประจำยามที่มุมและข้างชื่อ
  const prajamyam = (x: number, y: number, s: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = GOLD;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.35, -s * 0.6, s * 0.3, -s * 0.25, 0, -s * 0.12);
      ctx.bezierCurveTo(-s * 0.3, -s * 0.25, -s * 0.35, -s * 0.6, 0, -s);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = GOLD_LIGHT;
    ctx.fill();
    ctx.restore();
  };
  prajamyam(60, H / 2, 30);
  prajamyam(W - 60, H / 2, 30);

  ctx.fillStyle = GOLD_LIGHT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 64;
  do {
    ctx.font = `600 ${size}px ${FONT}`;
    size -= 4;
  } while (ctx.measureText(title).width > W - 220 && size > 24);
  ctx.fillText(title, W / 2, H / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
