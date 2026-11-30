import * as THREE from 'three';
import type { Room } from '@/types';
import { loadFloraModel } from './gardenFlora';

/**
 * แท่นแสดงพระบรมฉายาลักษณ์เสมือน 3 มิติ กลางโซนทางเข้า (ห้องต้อนรับ):
 * แท่นไม้วอลนัทคาดทองเหลือง + ป้ายพระนามด้านหน้า + วงแสงนวลบนพื้น · หุ่นครึ่งพระองค์ (statue.glb ย่อจากไฟล์ Meshy)
 * หันหน้าไปทางใต้ (+z) รับผู้ชมที่เดินเข้าห้อง
 */
export const STATUE_URL = '/models/statue/regal-grace.glb';
const PED_H = 1.1; // ความสูงแท่น (ม.)
const BUST_H = 0.9; // ความสูงหุ่นครึ่งพระองค์บนแท่น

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
  ctx.font = '700 54px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif';
  ctx.fillText(lines[0], 384, 92);
  ctx.font = '600 44px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif';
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

/** ตำแหน่งแท่น (พิกัดโลก) — ใช้ร่วมกับการจัดบอร์ดตั้งพื้นของห้องต้อนรับให้เว้นที่ตรงกลาง */
export function statueSpot(room: Room): { x: number; z: number } {
  return { x: room.position_x, z: room.position_z - 0.2 };
}

export function buildEntranceStatue(room: Room): THREE.Group {
  const g = new THREE.Group();
  g.name = 'entrance-statue';
  const { x, z } = statueSpot(room);
  g.position.set(x, 0, z);

  const walnut = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.35, metalness: 0.1 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a850, roughness: 0.28, metalness: 0.88 });
  const led = new THREE.MeshBasicMaterial({ color: 0xffe3a8, toneMapped: false });
  const box = (m: THREE.Material, w: number, h: number, d: number, y: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.y = y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  // ฐาน 2 ชั้น · ตัวแท่น · บัวทองเหลือง · แผ่นบน
  box(walnut, 0.95, 0.12, 0.95, 0.06);
  box(brass, 0.97, 0.02, 0.97, 0.13);
  box(walnut, 0.82, 0.08, 0.82, 0.18);
  box(walnut, 0.66, PED_H - 0.34, 0.66, 0.22 + (PED_H - 0.34) / 2);
  box(brass, 0.7, 0.025, 0.7, PED_H - 0.11);
  box(walnut, 0.8, 0.08, 0.8, PED_H - 0.06);
  box(brass, 0.82, 0.02, 0.82, PED_H - 0.01);
  // แถบไฟอุ่นรอบฐาน
  for (const [w, d, px, pz] of [
    [0.9, 0.01, 0, 0.476],
    [0.9, 0.01, 0, -0.476],
    [0.01, 0.9, 0.476, 0],
    [0.01, 0.9, -0.476, 0],
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), led);
    s.position.set(px, 0.09, pz);
    g.add(s);
  }
  // ป้ายพระนามทองเหลืองด้านหน้า
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.193),
    new THREE.MeshStandardMaterial({ map: plaqueTexture(['สมเด็จพระนางเจ้ารำไพพรรณี', 'พระบรมราชินี ในรัชกาลที่ 7']), roughness: 0.35, metalness: 0.5 })
  );
  plaque.position.set(0, 0.68, 0.331);
  g.add(plaque);
  // วงแสงนวลบนพื้นรอบแท่น
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: floorGlowTexture(), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.015;
  glow.raycast = () => {};
  g.add(glow);

  // กันเดินชนแท่น (กล่องกั้นแนวราบ)
  const guard = new THREE.Object3D();
  guard.userData.barrier = new THREE.Box3(new THREE.Vector3(x - 0.5, 0, z - 0.5), new THREE.Vector3(x + 0.5, 3, z + 0.5));
  g.add(guard);

  // หุ่นครึ่งพระองค์ (โหลดแบบไม่บล็อกฉาก)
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
