/**
 * ป้ายชื่อนิทรรศการเหนือประตูโซน 1 / 2 ในโถงหลัก — แผ่นป้ายพลัมมุมเว้าขอบทองสองชั้น มีตราดอกบัวด้านบน
 * ลอยเหนือซุ้มประตู มีแสงอุ่นเรืองด้านหลัง (พิกัดในกรอบผนัง: +z คือด้านในห้อง)
 */
import * as THREE from 'three';
import type { Room } from '@/types';
import { wrapBalanced } from './textWrap';

const W = 1536;
const H = 560;
const SIGN_W = 3.3;
const SIGN_H = (SIGN_W * H) / W;
const FONT = '"Bai Jamjuree", "Noto Sans Thai", "Microsoft YaHei", Tahoma, sans-serif';

/** กรอบสี่เหลี่ยมมุมเว้า (โค้งเข้า) */
function plaquePath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w, y, r, Math.PI, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h - r);
  ctx.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x, y + h, r, 0, -Math.PI / 2, true);
  ctx.lineTo(x, y + r);
  ctx.arc(x, y, r, Math.PI / 2, 0, true);
  ctx.closePath();
}

function crestTexture(name: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const gold = ctx.createLinearGradient(0, 0, 0, H);
  gold.addColorStop(0, '#fff0bd');
  gold.addColorStop(0.5, '#e3b866');
  gold.addColorStop(1, '#b8863a');

  // แผ่นป้าย
  const top = 82;
  plaquePath(ctx, 12, top, W - 24, H - top - 12, 54);
  const bg = ctx.createLinearGradient(0, top, 0, H);
  bg.addColorStop(0, '#7a2450');
  bg.addColorStop(0.55, '#4c1434');
  bg.addColorStop(1, '#2a0a1d');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 11;
  ctx.strokeStyle = gold;
  ctx.stroke();
  plaquePath(ctx, 40, top + 28, W - 80, H - top - 68, 42);
  ctx.lineWidth = 3;
  ctx.stroke();

  // ตราดอกบัวบนขอบ
  ctx.save();
  ctx.translate(W / 2, top + 2);
  ctx.beginPath();
  ctx.arc(0, 0, 70, 0, Math.PI * 2);
  ctx.fillStyle = '#4c1434';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.fillStyle = gold;
  for (const [angle, len, wide] of [[0, 50, 17], [-0.6, 44, 14], [0.6, 44, 14], [-1.15, 36, 11], [1.15, 36, 11]] as const) {
    ctx.save();
    ctx.translate(0, 24);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wide, -len * 0.55, 0, -len - 14);
    ctx.quadraticCurveTo(-wide, -len * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillRect(-42, 30, 84, 6);
  ctx.restore();

  const m = name.match(/^(.+?)\s*[·・]\s*(.+)$/);
  const group = m ? m[1] : '';
  const title = m ? m[2] : name;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // "นิทรรศการที่ …" ตัวเล็กสีทอง มีเส้นและเพชรขนาบสองข้าง
  if (group) {
    ctx.font = `600 52px ${FONT}`;
    ctx.fillStyle = gold;
    const y = 215;
    ctx.fillText(group, W / 2, y);
    const half = ctx.measureText(group).width / 2 + 40;
    for (const s of [-1, 1]) {
      const x = W / 2 + s * half;
      ctx.fillRect(s > 0 ? x : x - 170, y - 2, 170, 4);
      ctx.save();
      ctx.translate(x + s * 186, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-9, -9, 18, 18);
      ctx.restore();
    }
  }

  // ชื่อนิทรรศการตัวใหญ่สีครีมทอง (1–2 บรรทัด ขนาดใหญ่สุดที่พอดี)
  let size = 128;
  let lines: string[] = [title];
  for (const count of [1, 2]) {
    let found = false;
    for (let s = count === 1 ? 128 : 96; s >= (count === 1 ? 88 : 56); s -= 4) {
      ctx.font = `800 ${s}px ${FONT}`;
      const w = wrapBalanced(ctx, title, W - 190, count);
      if (w) {
        size = s;
        lines = w;
        found = true;
        break;
      }
    }
    if (found) break;
  }
  ctx.font = `800 ${size}px ${FONT}`;
  const ink = ctx.createLinearGradient(0, 260, 0, 480);
  ink.addColorStop(0, '#ffffff');
  ink.addColorStop(1, '#ffe2a6');
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = ink;
  const mid = group ? 378 : 330;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, mid + (i - (lines.length - 1) / 2) * size * 1.2));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.scale(1, 0.5);
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,214,140,0.85)');
  g.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** ป้ายพร้อมแสงเรือง วางกึ่งกลางที่ความสูง y · face = ระยะผิวผนังด้านใน */
export function zoneCrest(dest: Room, y: number, face: number): THREE.Group {
  const g = new THREE.Group();
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(SIGN_W * 1.35, SIGN_H * 1.7),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, toneMapped: false })
  );
  glow.position.set(0, y, face + 0.05);
  glow.raycast = () => {};
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_W, SIGN_H), new THREE.MeshBasicMaterial({ map: crestTexture(dest.name), transparent: true, alphaTest: 0.05, toneMapped: false }));
  plate.position.set(0, y, face + 0.16);
  g.add(glow, plate);
  return g;
}
