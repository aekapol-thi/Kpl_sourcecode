import * as THREE from 'three';
import type { Room } from '@/types';
import { GAME_SUB, tx } from './sceneText';

/**
 * ห้องเกม — ห้องที่มีเฉพาะเกม จัดแบบโซนอาร์เคดโทนม่วงพลัม-ทอง:
 *  · พรมกลางห้องลายวงแหวนทอง · ป้ายเกม 3 ป้าย (จับคู่ · ตอบคำถาม · จิ๊กซอว์) บนแท่นเรืองแสง คลิกแล้วเข้าเกม
 *  · ป้ายใหญ่ "GAME ZONE" ผนังด้านใต้ พร้อมแถวหลอดไฟวิ่ง · แถบไฟ LED รอบเพดาน
 *  · ประกายแสงลอยขึ้น
 * พิกัดเป็นพิกัดโลก (ใช้ตำแหน่งกึ่งกลางห้อง) · ป้ายตั้งที่ z = +GAME_POSTER_Z จากกึ่งกลาง หันหน้าไปทางทางเข้า (เหนือ)
 */
export const GAME_POSTER_Z = 0.8;

const FONT = '"Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif';

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** พรมกลางห้อง: วงแหวนทอง-ชมพู ดาวแปดแฉก */
function rugTexture(): THREE.CanvasTexture {
  return canvasTex(512, 512, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, w / 2);
    g.addColorStop(0, 'rgba(120,36,86,0.95)');
    g.addColorStop(0.7, 'rgba(78,22,58,0.95)');
    g.addColorStop(1, 'rgba(78,22,58,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(244,208,130,0.9)';
    for (const [r, lw] of [[236, 5], [214, 2], [150, 3], [96, 2]] as const) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(244,208,130,0.85)';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(0, -150);
      ctx.lineTo(18, -100);
      ctx.lineTo(0, -60);
      ctx.lineTo(-18, -100);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,170,205,0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
  });
}

function bannerTexture(): THREE.CanvasTexture {
  return canvasTex(2048, 400, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#4a1230');
    bg.addColorStop(0.5, '#7a2552');
    bg.addColorStop(1, '#4a1230');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f0cf85';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const gold = ctx.createLinearGradient(0, 90, 0, 220);
    gold.addColorStop(0, '#fff2c4');
    gold.addColorStop(1, '#e2b25a');
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = gold;
    ctx.font = `800 150px ${FONT}`;
    ctx.fillText('GAME ZONE', w / 2, 205);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd9e8';
    ctx.font = `600 62px ${FONT}`;
    ctx.fillText(tx(GAME_SUB), w / 2, 300);
    ctx.fillStyle = '#f0cf85';
    for (const x of [120, w - 120]) {
      ctx.beginPath();
      ctx.moveTo(x, 130);
      ctx.lineTo(x + 26, 200);
      ctx.lineTo(x, 270);
      ctx.lineTo(x - 26, 200);
      ctx.closePath();
      ctx.fill();
    }
  });
}

type GameKind = 'match' | 'quiz' | 'jigsaw';

const GAMES: { kind: GameKind; route: string; color: number; x: number; name: Record<'th' | 'en' | 'zh', string>; hint: Record<'th' | 'en' | 'zh', string> }[] = [
  // ห้องหันหน้าไปทางใต้: +x อยู่ซ้ายมือของผู้ชม
  { kind: 'match', route: '/game', color: 0xff8fb8, x: 2.9, name: { th: 'เกมจับคู่', en: 'Matching Game', zh: '配对游戏' }, hint: { th: 'เปิดการ์ดหาคู่', en: 'Find the pairs', zh: '翻牌找对' } },
  { kind: 'quiz', route: '/quiz', color: 0xffd27a, x: 0, name: { th: 'เกมตอบคำถาม', en: 'Quiz Game', zh: '问答游戏' }, hint: { th: 'ตอบคำถาม 8 ข้อ', en: '8 questions', zh: '8道题' } },
  { kind: 'jigsaw', route: '/jigsaw', color: 0x9fd8ff, x: -2.9, name: { th: 'เกมจิ๊กซอว์', en: 'Jigsaw Puzzle', zh: '拼图游戏' }, hint: { th: 'ต่อภาพประวัติศาสตร์', en: 'Rebuild a historic photo', zh: '拼出历史照片' } },
];

/** ภาพประกอบบนป้ายที่บอกชนิดเกมได้ทันที: ไพ่คู่ · เครื่องหมายคำถามกับตัวเลือก · ชิ้นจิ๊กซอว์ */
function drawArt(ctx: CanvasRenderingContext2D, kind: GameKind) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rr = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke = '#f0cf85') => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  };
  if (kind === 'match') {
    const card = (x: number, y: number, rot: number, open: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      rr(-78, -105, 156, 210, 20, open ? '#fff7e6' : '#8a2a5c');
      ctx.fillStyle = open ? '#c2467a' : '#f0cf85';
      ctx.font = `700 100px ${FONT}`;
      ctx.fillText(open ? '♛' : '?', 0, 6);
      ctx.restore();
    };
    card(200, 250, -0.2, true);
    card(312, 250, 0.2, true);
    card(120, 300, -0.5, false);
    card(392, 300, 0.5, false);
    card(200, 250, -0.2, true);
    card(312, 250, 0.2, true);
    return;
  }
  if (kind === 'quiz') {
    ctx.beginPath();
    ctx.arc(256, 190, 100, 0, Math.PI * 2);
    ctx.fillStyle = '#fff7e6';
    ctx.fill();
    ctx.fillStyle = '#c2467a';
    ctx.font = `800 160px ${FONT}`;
    ctx.fillText('?', 256, 198);
    ['ก', 'ข', 'ค'].forEach((l, i) => {
      const x = 76 + i * 126;
      rr(x, 322, 108, 64, 16, i === 1 ? '#3f9d6a' : '#8a2a5c');
      ctx.fillStyle = '#fff';
      ctx.font = `700 40px ${FONT}`;
      ctx.fillText(i === 1 ? '✓' : l, x + 54, 356);
    });
    return;
  }
  // จิ๊กซอว์ 2×2 ชิ้นสุดท้ายยังไม่เข้าที่
  const piece = (x: number, y: number, rot: number, fill: string, knobs: [number, number, number, number]) => {
    const s = 122;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-s / 2, -s / 2);
    const side = (dir: number, i: number) => {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.lineTo(-18, -s / 2);
      if (dir) ctx.bezierCurveTo(-42, -s / 2 - 40 * dir, 42, -s / 2 - 40 * dir, 18, -s / 2);
      ctx.lineTo(s / 2, -s / 2);
      ctx.restore();
    };
    knobs.forEach(side);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fff7e6';
    ctx.stroke();
    ctx.restore();
  };
  piece(194, 188, 0, '#c2467a', [0, 1, -1, 0]);
  piece(316, 188, 0, '#d9a84e', [0, 0, 1, -1]);
  piece(194, 310, 0, '#7a9ec4', [1, -1, 0, 0]);
  piece(348, 340, 0.35, '#3f9d6a', [-1, 0, 0, 1]);
}

/** ป้ายเกม: ภาพประกอบ + ชื่อเกมตัวใหญ่ + คำอธิบายสั้น + ปุ่มเล่น */
function posterTexture(game: (typeof GAMES)[number]): THREE.CanvasTexture {
  return canvasTex(512, 690, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#6a1f48');
    bg.addColorStop(1, '#2d0f22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const color = `#${game.color.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = color;
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#f0cf85';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    drawArt(ctx, game.kind);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fit = (text: string, y: number, size: number, weight: number, fill: string) => {
      let s = size;
      do {
        ctx.font = `${weight} ${s}px ${FONT}`;
        s -= 2;
      } while (ctx.measureText(text).width > w - 80 && s > 20);
      ctx.fillStyle = fill;
      ctx.fillText(text, w / 2, y);
    };
    fit(tx(game.name), 468, 68, 800, '#fff2c4');
    fit(tx(game.hint), 532, 34, 600, '#ffd9e8');
    ctx.beginPath();
    ctx.roundRect(w / 2 - 130, 574, 260, 76, 38);
    ctx.fillStyle = color;
    ctx.fill();
    fit(`▶ ${tx({ th: 'แตะเพื่อเล่น', en: 'Tap to play', zh: '点击开始' })}`, 614, 36, 800, '#3a0f29');
  });
}

export function buildGameRoom(room: Room, H: number): { group: THREE.Group; tick: (dt: number) => void } {
  const group = new THREE.Group();
  group.name = 'game-room-decor';
  const cx = room.position_x;
  const cz = room.position_z;
  const w = room.size_width;
  const d = room.size_height;
  const tickers: Array<(t: number) => void> = [];

  // พรมกลางห้อง
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(Math.min(w, d) * 0.46, 64),
    new THREE.MeshBasicMaterial({ map: rugTexture(), transparent: true, toneMapped: false, depthWrite: false })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(cx, 0.025, cz);
  rug.renderOrder = 1;
  group.add(rug);

  // ป้ายเกม 3 ป้ายบนแท่นเรืองแสง หันหน้าไปทางประตูทางเข้า (คลิกแล้วเข้าเกม — SceneManager อ่าน userData.gameRoute)
  GAMES.forEach((game, k) => {
    const px = cx + game.x;
    const pz = cz + GAME_POSTER_Z;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.33, 0.1, 48), new THREE.MeshStandardMaterial({ color: 0x3a1229, roughness: 0.4, metalness: 0.3 }));
    disc.position.set(px, 0.05, pz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.29, 0.035, 10, 64), new THREE.MeshBasicMaterial({ color: game.color, toneMapped: false }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px, 0.11, pz);
    const ringMat = new THREE.MeshBasicMaterial({ color: game.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 64), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(px, 0.125, pz);
    group.add(disc, rim, ring);

    const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.56), new THREE.MeshBasicMaterial({ map: posterTexture(game), toneMapped: false }));
    poster.position.set(px, 1.5, pz);
    poster.rotation.y = Math.PI;
    poster.userData.gameRoute = game.route;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.98, 2.64, 0.08), new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.5 }));
    back.position.set(px, 1.5, pz + 0.05);
    group.add(poster, back);

    tickers.push((t) => {
      const s = 1 + 0.07 * Math.sin(t * 2 + k * 1.6);
      ring.scale.set(s, s, s);
      ringMat.opacity = 0.35 + 0.25 * Math.sin(t * 2 + k * 1.6);
    });
  });

  // ป้ายใหญ่ผนังด้านใต้ + หลอดไฟวิ่งรอบป้าย
  const bw = Math.min(w - 1.2, 6);
  const bh = bw / 5.12;
  const by = H - 0.75; // สูงพ้นหัวป้ายเกม
  const bz = cz + d / 2 - 0.14;
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: bannerTexture(), toneMapped: false }));
  banner.position.set(cx, by, bz);
  banner.rotation.y = Math.PI; // หันหน้าเข้าห้อง (ไปทางเหนือ)
  group.add(banner);
  const bulbs: THREE.Mesh[] = [];
  const bulbGeo = new THREE.SphereGeometry(0.05, 10, 8);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    // เดินรอบกรอบสี่เหลี่ยม
    const per = 2 * (bw + bh);
    let s = u * per;
    let x: number;
    let y: number;
    if (s < bw) { x = -bw / 2 + s; y = bh / 2; }
    else if ((s -= bw) < bh) { x = bw / 2; y = bh / 2 - s; }
    else if ((s -= bh) < bw) { x = bw / 2 - s; y = -bh / 2; }
    else { s -= bw; x = -bw / 2; y = -bh / 2 + s; }
    const m = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffe3a8, toneMapped: false }));
    m.position.set(cx - x, by + y, bz - 0.03);
    bulbs.push(m);
    group.add(m);
  }
  tickers.push((t) => {
    bulbs.forEach((b, i) => {
      const on = Math.sin(t * 4 - i * 0.55) > 0;
      (b.material as THREE.MeshBasicMaterial).color.setHex(on ? 0xfff0c8 : 0xb7803a);
    });
  });

  // แถบไฟ LED ใต้เพดานรอบห้อง
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xff9ec4, toneMapped: false });
  const y = H - 0.12;
  for (const [lx, lz, lw, ld] of [
    [cx, cz - d / 2 + 0.2, w - 0.6, 0.06],
    [cx, cz + d / 2 - 0.2, w - 0.6, 0.06],
    [cx - w / 2 + 0.2, cz, 0.06, d - 0.6],
    [cx + w / 2 - 0.2, cz, 0.06, d - 0.6],
  ] as const) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.05, ld), ledMat);
    led.position.set(lx, y, lz);
    group.add(led);
  }
  tickers.push((t) => ledMat.color.setHSL(0.93 + 0.04 * Math.sin(t * 0.8), 0.9, 0.72));

  // ประกายแสงลอยขึ้น
  const count = 70;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = cx + (Math.random() - 0.5) * (w - 1.2);
    pos[i * 3 + 1] = Math.random() * (H - 0.3);
    pos[i * 3 + 2] = cz + (Math.random() - 0.5) * (d - 1.2);
    seed[i * 2] = Math.random() * Math.PI * 2;
    seed[i * 2 + 1] = 0.15 + Math.random() * 0.25;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparkTex = canvasTex(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,244,210,1)');
    g.addColorStop(0.4, 'rgba(255,196,120,0.7)');
    g.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ map: sparkTex, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.raycast = () => {}; // ประกายแสงห้ามบังการคลิกป้าย/การเดิน
  group.add(sparks);
  tickers.push((t) => {
    const a = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      let yy = a.getY(i) + seed[i * 2 + 1] * 0.016;
      if (yy > H - 0.3) yy = 0.1;
      a.setY(i, yy);
      a.setX(i, a.getX(i) + Math.sin(t + seed[i * 2]) * 0.0015);
    }
    a.needsUpdate = true;
  });

  let time = 0;
  return {
    group,
    tick: (dt: number) => {
      time += dt;
      tickers.forEach((f) => f(time));
    },
  };
}
