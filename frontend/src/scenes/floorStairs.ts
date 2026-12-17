import * as THREE from 'three';
import type { Room } from '@/types';
import { stairsLabel } from './sceneText';

/**
 * บันไดขึ้นชั้นบน: ห้องที่มีประตูไปชั้นที่สูงกว่า จะมีบันไดไม้เดินขึ้นได้จริงชิดผนังตะวันออก ขึ้นไปทางผนังหลัง (เหนือ)
 * ไปจบที่ชานพักยกสูง และประตูบานคู่บนผนังตะวันออก — เดินถึงชานพักแล้วกดเข้าประตูเพื่อไปชั้นบน
 * (ผนังเรียงชั้นห่างกันคนละพื้นที่ ประตูพาย้ายไปชั้นบนตามเดิม บันไดคือทางเดินสู่ประตู)
 */
export const STAIR = { width: 2.4, steps: 14, riser: 0.1, tread: 0.3, doorOffset: -3.5 };
const FACE = 0.1;

/** ห้องนี้มีบันไดขึ้นหรือไม่: เป็นห้องแกลเลอรีที่ Admin/เนื้อหากำหนดประตูไปห้องที่ชั้นสูงกว่า */
export function hasStairsUp(room: Room, rooms: Room[]): boolean {
  if (!Array.isArray(room.doors)) return false;
  return room.doors.some((d) => {
    const to = rooms.find((r) => r.id === d.to_room_id);
    return !!to && to.floor_level > room.floor_level;
  });
}

export function stairLayout(room: Room) {
  const { width: sw, steps, riser, tread, doorOffset } = STAIR;
  const x1 = room.position_x + room.size_width / 2 - FACE; // ผิวผนังตะวันออกด้านใน
  const x0 = x1 - sw;
  const zWall = room.position_z - room.size_height / 2 + FACE;
  const zStart = room.position_z + 1.6; // ขอบหน้าขั้นแรก
  const zTop = zStart - steps * tread;
  const top = steps * riser;
  return { x0, x1, xc: (x0 + x1) / 2, zWall, zStart, zTop, top, doorZ: room.position_z + doorOffset };
}

function doorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#4b2e1c');
  g.addColorStop(0.5, '#5d3a24');
  g.addColorStop(1, '#4b2e1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#2a170d';
  ctx.lineWidth = 5;
  for (const x of [14, 134]) {
    ctx.strokeRect(x, 16, 108, 150);
    ctx.strokeRect(x, 184, 108, 184);
  }
  ctx.fillStyle = '#d4a850';
  for (const x of [118, 138]) ctx.fillRect(x - 3, 190, 6, 40);
  ctx.fillRect(126, 0, 4, 384);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function plaqueTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2b1218';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#e3b866';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 54px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif';
  ctx.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** สร้างบันไดและประตูชานพัก (พิกัดโลก) — ตัวพื้นเดินขึ้นได้ติดป้าย walkable, ราวด้านตะวันตกเป็น barrier */
export function buildFloorStairs(room: Room, toFloor: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'floor-stairs';
  const { x0, x1, xc, zWall, zStart, zTop, top, doorZ } = stairLayout(room);
  const { width: sw, steps, riser, tread } = STAIR;
  const block = new THREE.MeshStandardMaterial({ color: 0xe2d8bf, roughness: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x45291a, roughness: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a850, roughness: 0.3, metalness: 0.85 });

  const add = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, walk = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (walk) m.userData.walkable = true;
    g.add(m);
    return m;
  };

  // ขั้นบันได: ก้อนทึบ + แผ่นขั้นไม้ (พื้นเดินขึ้นได้)
  for (let i = 0; i < steps; i++) {
    const h = (i + 1) * riser;
    const zc = zStart - (i + 0.5) * tread;
    add(block, sw, h - 0.03, tread, xc, (h - 0.03) / 2, zc);
    add(wood, sw + 0.06, 0.04, tread + 0.05, xc, h - 0.01, zc + 0.02, true);
  }
  // ชานพัก
  const landD = zTop - zWall;
  add(block, sw, top - 0.03, landD, xc, (top - 0.03) / 2, zTop - landD / 2);
  add(wood, sw + 0.06, 0.05, landD, xc, top - 0.01, zTop - landD / 2, true);

  // ราวกันตก ด้านตะวันตก (ลูกกรง + ราวจับตามความลาด + ราวชานพัก)
  const rx = x0 + 0.06;
  const spindleH = 0.85;
  for (let i = 0; i < steps; i++) {
    for (const f of [0.25, 0.75]) {
      add(brass, 0.03, spindleH, 0.03, rx, (i + 1) * riser + spindleH / 2, zStart - (i + f) * tread);
    }
  }
  for (let z = zTop - 0.1; z > zWall + 0.15; z -= 0.2) add(brass, 0.03, spindleH, 0.03, rx, top + spindleH / 2, z);
  const run = steps * tread;
  const slopeLen = Math.hypot(run, top);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, slopeLen), wood);
  rail.position.set(rx, top / 2 + spindleH + 0.05, zStart - run / 2);
  rail.rotation.x = Math.atan2(top, run); // ปลายทาง -z สูงขึ้น
  g.add(rail);
  add(wood, 0.06, 0.05, landD, rx, top + spindleH + 0.03, zTop - landD / 2);
  add(wood, 0.12, 1.1, 0.12, rx, 0.55, zStart + 0.12); // เสาต้นบันไดล่าง
  add(wood, 0.12, 1.1, 0.12, rx, top + 0.55, zTop + 0.05); // เสาต้นบันไดบน

  // กล่องกั้นตามแนวราว: กันเดินทะลุราวจากด้านข้าง (เข้าบันไดได้ทางปลายล่างเท่านั้น)
  g.userData.barrier = new THREE.Box3(new THREE.Vector3(rx - 0.03, 0, zWall), new THREE.Vector3(rx + 0.03, 6, zStart + 0.1));

  // ประตูบานคู่บนผนังตะวันออก ตรงชานพัก + วงกบ + ป้ายเหนือประตู
  const doorW = 1.5;
  const doorH = 2.1;
  const wallX = x1 - 0.005;
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), new THREE.MeshStandardMaterial({ map: doorTexture(), roughness: 0.55 }));
  leaf.position.set(wallX, top + doorH / 2, doorZ);
  leaf.rotation.y = -Math.PI / 2;
  g.add(leaf);
  const jamb = (z: number) => add(wood, 0.1, doorH + 0.1, 0.12, wallX - 0.03, top + doorH / 2 + 0.05, z);
  jamb(doorZ - doorW / 2 - 0.06);
  jamb(doorZ + doorW / 2 + 0.06);
  add(wood, 0.1, 0.14, doorW + 0.24, wallX - 0.03, top + doorH + 0.1, doorZ);
  add(brass, 0.11, 0.025, doorW + 0.3, wallX - 0.035, top + doorH + 0.19, doorZ);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.375),
    new THREE.MeshBasicMaterial({ map: plaqueTexture(stairsLabel(toFloor)), toneMapped: false })
  );
  plate.position.set(wallX - 0.02, top + doorH + 0.5, doorZ);
  plate.rotation.y = -Math.PI / 2;
  g.add(plate);
  return g;
}
