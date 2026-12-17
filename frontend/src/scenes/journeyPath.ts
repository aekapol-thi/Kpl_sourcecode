import * as THREE from 'three';
import type { Room } from '@/types';
import { neighbourRooms } from './gallery';

/**
 * เส้นทางนำชมเรืองแสงบนพื้น: ลูกศรทองไหลไปตามลำดับโซน (ชั้น 1 → ขึ้นบันได → ชั้น 2) พร้อมวงแหวนที่ศูนย์กลางแต่ละโซน
 * ช่วยร้อยเรียงเรื่องราวให้ผู้ชมเดินตามได้ในโถงเปิดโล่ง — ปรับได้จากข้อมูลห้อง (ไม่ผูกกับเนื้อหา)
 */
const PATH_W = 0.62;
const Y = 0.026;

function chevronTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 64);
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(243,212,143,0)');
  g.addColorStop(0.5, 'rgba(255,226,160,0.95)');
  g.addColorStop(1, 'rgba(243,212,143,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(40, 10);
  ctx.lineTo(80, 32);
  ctx.lineTo(40, 54);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function ringTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 126);
  g.addColorStop(0, 'rgba(255,226,160,0.0)');
  g.addColorStop(0.55, 'rgba(255,226,160,0.0)');
  g.addColorStop(0.68, 'rgba(255,226,160,0.9)');
  g.addColorStop(0.74, 'rgba(255,226,160,0.0)');
  g.addColorStop(0.86, 'rgba(255,226,160,0.5)');
  g.addColorStop(1, 'rgba(255,226,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

type P = [number, number];

/** จุดผ่านของเส้นทางภายในชั้นเดียว: ศูนย์กลางห้องตามลำดับ ปลายทางชั้นล่างไปจบที่ประตู "ขึ้นชั้น 2" */
function waypoints(rooms: Room[]): P[][] {
  const levels = [...new Set(rooms.map((r) => r.floor_level))].sort((a, b) => a - b);
  return levels.flatMap((lv) => {
    const list = rooms.filter((r) => r.floor_level === lv).sort((a, b) => a.display_order - b.display_order);
    const centre = (r: Room): P => [r.position_x, r.position_z];
    const lines: P[][] = [];
    list.forEach((r, i) => {
      const door = r.doors?.[0];
      // เริ่มต้นชั้นบนจากประตูที่ขึ้นมา
      if (i === 0 && door) lines.push([doorPoint(r, door.wall), centre(r)]);
      if (i > 0) {
        // ผังแตกแขนง (โซน 1 | ห้องแสดงหลัก | โซน 2 / ห้องเกมใต้ห้องแสดงหลัก): ต่อกับห้องก่อนหน้าที่ผนังติดกัน เส้นผ่านกึ่งกลางประตูโค้งพอดี
        const touching = neighbourRooms(r, rooms).filter(Boolean) as Room[];
        const prev = [...list.slice(0, i)].reverse().find((p) => touching.some((n) => n.id === p.id)) ?? list[i - 1];
        lines.push([centre(prev), centre(r)]);
      }
      // จบชั้นที่ประตู (ถ้ามี)
      if (i === list.length - 1 && door) lines.push([centre(r), doorPoint(r, door.wall)]);
    });
    return lines;
  });
}

function doorPoint(r: Room, wall: number): P {
  const inset = 1.6;
  return [
    [r.position_x, r.position_z - r.size_height / 2 + inset],
    [r.position_x - r.size_width / 2 + inset, r.position_z],
    [r.position_x + r.size_width / 2 - inset, r.position_z],
    [r.position_x, r.position_z + r.size_height / 2 - inset],
  ][wall] as P;
}

export function buildJourneyPath(rooms: Room[]): { group: THREE.Group; tick: (dt: number) => void } {
  const group = new THREE.Group();
  group.name = 'journey-path';
  const chev = chevronTexture();
  const ring = ringTexture();
  const mats: THREE.MeshBasicMaterial[] = [];
  const textures: THREE.Texture[] = [];
  const rings: THREE.Mesh[] = [];

  for (const pts of waypoints(rooms)) {
    for (let i = 1; i < pts.length; i++) {
      const [x1, z1] = pts[i - 1];
      const [x2, z2] = pts[i];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.5) continue;
      const tex = chev.clone();
      tex.repeat.set(len / 1.1, 1);
      tex.needsUpdate = true;
      textures.push(tex);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 });
      mats.push(mat);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, PATH_W), mat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -Math.atan2(z2 - z1, x2 - x1);
      m.position.set((x1 + x2) / 2, Y, (z1 + z2) / 2);
      m.renderOrder = 2;
      group.add(m);
    }
  }
  // วงแหวนที่ศูนย์กลางแต่ละโซน
  for (const r of rooms) {
    const mat = new THREE.MeshBasicMaterial({ map: ring, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    mats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(r.position_x, Y + 0.002, r.position_z);
    m.userData.phase = r.display_order * 0.9;
    rings.push(m);
    group.add(m);
  }

  let time = 0;
  const tick = (dt: number) => {
    time += dt;
    for (const t of textures) t.offset.x -= dt * 0.55;
    rings.forEach((m) => {
      const s = 1 + 0.07 * Math.sin(time * 1.6 + (m.userData.phase as number));
      m.scale.setScalar(s);
    });
  };
  group.userData.dispose = () => {
    chev.dispose();
    ring.dispose();
    textures.forEach((t) => t.dispose());
    mats.forEach((m) => m.dispose());
  };
  return { group, tick };
}
