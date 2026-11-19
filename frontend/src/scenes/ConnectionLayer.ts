import * as THREE from 'three';
import type { Room } from '@/types';
import { nicheSides } from './interiors';

/**
 * จุดเชื่อมระหว่างห้อง (ประตู / ซุ้มทางเดินโค้ง) — เมื่อผู้ชมเดินเข้าใกล้จะเห็นวงแหวนทองเรืองแสงบนพื้น
 * และลูกศรทองลอยเหนือจุดนั้น ส่วนการ์ดข้อความเป็นหน้าที่ของฝั่ง React (ConnectionPrompt)
 */
export interface Connection {
  id: string;
  kind: 'door' | 'portal';
  /** จุดยืนบนพื้นหน้าช่องเชื่อม */
  x: number;
  z: number;
  /** ความสูงของลูกศรลอย */
  y: number;
  /** ระดับพื้นที่ยืน (วงแหวนวางที่ระดับนี้) — ชานพักบันได; ไม่ระบุ = พื้นห้อง */
  floorY?: number;
  fromRoomId: string;
  toRoomId: string;
  /** ซุ้มทางเดิน: กรอบสำหรับคลิกในฉาก */
  pick?: { x: number; y: number; z: number; w: number; h: number; rotY: number };
}

const SHOW_DIST = 7.5; // เริ่มเห็นวงแหวนจาง ๆ
const TRIGGER_DIST = 2.4; // ระยะที่ถือว่า "เข้าใกล้" แสดงการ์ดและกดเดินได้

function badgeTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d')!;
  const mid = S / 2;
  const glow = ctx.createRadialGradient(mid, mid, 20, mid, mid, mid);
  glow.addColorStop(0, 'rgba(255,214,130,0.85)');
  glow.addColorStop(0.5, 'rgba(255,190,80,0.28)');
  glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, S, S);
  // ป้ายรูปข้าวหลามตัดขอบทอง พื้นม่วงเข้ม
  ctx.save();
  ctx.translate(mid, mid);
  ctx.rotate(Math.PI / 4);
  const r = 64;
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, '#6e2a46');
  grad.addColorStop(1, '#3a1424');
  ctx.fillStyle = grad;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.strokeStyle = '#f3d48f';
  ctx.lineWidth = 7;
  ctx.strokeRect(-r, -r, r * 2, r * 2);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-r + 11, -r + 11, r * 2 - 22, r * 2 - 22);
  ctx.restore();
  // ลูกศรซ้อนสองชั้น ชี้ไปข้างหน้า
  ctx.strokeStyle = '#f3d48f';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const dy of [-16, 14]) {
    ctx.beginPath();
    ctx.moveTo(mid - 30, mid + 20 + dy);
    ctx.lineTo(mid, mid - 10 + dy);
    ctx.lineTo(mid + 30, mid + 20 + dy);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ConnectionLayer {
  readonly group = new THREE.Group();
  private items: { c: Connection; sprite: THREE.Sprite; ring: THREE.Mesh }[] = [];
  private picks: THREE.Mesh[] = [];
  private texture = badgeTexture();
  private raycaster = new THREE.Raycaster();
  private clock = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'connections';
    scene.add(this.group);
  }

  set(connections: Connection[]) {
    this.clear();
    for (const c of connections) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, opacity: 0 })
      );
      sprite.position.set(c.x, c.y, c.z);
      sprite.visible = false;
      sprite.renderOrder = 998;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.58, 0.86, 56),
        new THREE.MeshBasicMaterial({
          color: 0xf3d48f,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(c.x, (c.floorY ?? 0) + 0.03, c.z);
      ring.visible = false;

      this.group.add(sprite, ring);
      this.items.push({ c, sprite, ring });

      if (c.pick) {
        const p = new THREE.Mesh(
          new THREE.PlaneGeometry(c.pick.w, c.pick.h),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        p.position.set(c.pick.x, c.pick.y, c.pick.z);
        p.rotation.y = c.pick.rotY;
        p.userData.roomId = c.toRoomId;
        this.group.add(p);
        this.picks.push(p);
      }
    }
  }

  /** คืนจุดเชื่อมที่ใกล้ที่สุดภายในระยะ TRIGGER_DIST (หรือ null) */
  update(dt: number, camera: THREE.Camera): Connection | null {
    this.clock += dt;
    let best: Connection | null = null;
    let bestD = Infinity;
    for (const { c, sprite, ring } of this.items) {
      const d = Math.hypot(camera.position.x - c.x, camera.position.z - c.z);
      const fade = THREE.MathUtils.clamp((SHOW_DIST - d) / (SHOW_DIST - TRIGGER_DIST - 1), 0, 1);
      const visible = fade > 0.02;
      sprite.visible = visible;
      ring.visible = visible;
      if (!visible) continue;
      // จุดบนชานพักบันได: ต้องขึ้นไปยืนบนชานพักจริงถึงจะกดเข้าประตูได้ (ยืนข้างล่างใกล้ ๆ ไม่นับ)
      const near = d <= TRIGGER_DIST && (c.floorY === undefined || camera.position.y > c.floorY + 1.2);
      const pulse = 1 + Math.sin(this.clock * 3) * 0.07;
      (sprite.material as THREE.SpriteMaterial).opacity = fade * (near ? 1 : 0.8);
      sprite.position.y = c.y + Math.sin(this.clock * 2.4) * 0.07;
      sprite.scale.setScalar((near ? 0.95 : 0.7) * pulse);
      (ring.material as THREE.MeshBasicMaterial).opacity = fade * (0.35 + 0.25 * Math.sin(this.clock * 3));
      ring.scale.setScalar(near ? pulse * 1.15 : pulse);
      if (near && d < bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  /** คลิกโดนซุ้มทางเดินโค้งในฉาก — คืน roomId ปลายทาง */
  pick(ndc: THREE.Vector2, camera: THREE.Camera): string | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = this.raycaster.intersectObjects(this.picks, false)[0];
    return (hit?.object.userData.roomId as string | undefined) ?? null;
  }

  clear() {
    for (const { sprite, ring } of this.items) {
      sprite.material.dispose();
      (ring.material as THREE.Material).dispose();
      ring.geometry.dispose();
      this.group.remove(sprite, ring);
    }
    for (const p of this.picks) {
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
      this.group.remove(p);
    }
    this.items = [];
    this.picks = [];
  }

  dispose() {
    this.clear();
    this.texture.dispose();
    this.group.removeFromParent();
  }
}

/**
 * ซุ้มทางเดินโค้งกลางผนังซ้าย/ขวา (ดู interiors.ts nicheSides) จะเป็นทางเชื่อมจริง
 * ถ้ามีห้องอีกห้องอยู่ถัดไปทางด้านนั้นในแนวเดียวกัน (z ใกล้เคียง) — ห้องที่ใกล้ที่สุดคือปลายทาง
 */
export function portalConnections(rooms: Room[], styleOf: (r: Room) => Parameters<typeof nicheSides>[0]): Connection[] {
  const out: Connection[] = [];
  const base = rooms.filter((r) => !r.is_custom);
  for (const r of base) {
    if (r.show_niches === false) continue; // Admin ปิดซุ้มโค้งของห้องนี้
    for (const side of nicheSides(styleOf(r))) {
      const dir = side === 'east' ? 1 : -1;
      const target = base
        .filter((o) => o.id !== r.id && Math.abs(o.position_z - r.position_z) < 3 && (o.position_x - r.position_x) * dir > 0)
        .sort((a, b) => Math.abs(a.position_x - r.position_x) - Math.abs(b.position_x - r.position_x))[0];
      if (!target) continue; // ไม่มีห้องถัดไป — เป็นแค่ซุ้มตกแต่ง
      const wallX = r.position_x + (dir * r.size_width) / 2;
      out.push({
        id: `portal-${r.id}-${side}`,
        kind: 'portal',
        x: wallX - dir * 1.5,
        z: r.position_z,
        y: 2.15,
        fromRoomId: r.id,
        toRoomId: target.id,
        pick: { x: wallX - dir * 0.15, y: 1.65, z: r.position_z, w: 2.2, h: 3.3, rotY: dir === 1 ? -Math.PI / 2 : Math.PI / 2 },
      });
    }
  }
  return out;
}
