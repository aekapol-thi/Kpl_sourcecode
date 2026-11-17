import * as THREE from 'three';
import type { Room } from '@/types';
import type { Connection } from './ConnectionLayer';
import { resolveDoors, wallBasis } from './standeeLayout';
import { wallOpenings } from './interiors';
import { findSlot } from './wallSlots';

export interface DoorLabels {
  /** ข้อความบรรทัดบน เช่น "ไปที่" / "ขึ้นชั้น 2" */
  caption: (from: Room, to: Room) => string;
}

const DOOR_W = 1.5;
const DOOR_H = 2.7;
const SIGN_W = 2.1;
const SIGN_H = 0.62;

/** บานประตูไม้คู่มีช่องแสงด้านบน (แบบประตูในภาพตัวอย่างโถงบันได) + ลูกศรนำทาง */
function doorTexture(arrow: string): THREE.CanvasTexture {
  const W = 256;
  const H = 460;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // บานประตูแกลเลอรีสมัยใหม่: กรอบทองเหลืองเข้ม บานไม้วอลนัทเรียบ มีเส้นทองกลางบานและมือจับยาว
  ctx.fillStyle = '#2f2118';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d9ad5b';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  const wood = ctx.createLinearGradient(0, 0, W, 0);
  wood.addColorStop(0, '#5a3426');
  wood.addColorStop(0.5, '#6b3f2d');
  wood.addColorStop(1, '#5a3426');
  ctx.fillStyle = wood;
  ctx.fillRect(14, 14, W - 28, H - 28);
  // เสี้ยนไม้แนวตั้ง
  ctx.strokeStyle = 'rgba(25,12,6,0.28)';
  ctx.lineWidth = 1.2;
  for (let x = 20; x < W - 20; x += 9 + ((x * 7) % 5)) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x + ((x * 3) % 4) - 2, H - 14);
    ctx.stroke();
  }
  // รอยแบ่งสองบาน + เส้นทอง
  ctx.strokeStyle = '#d9ad5b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2, 14);
  ctx.lineTo(W / 2, H - 14);
  ctx.stroke();
  // มือจับทองยาวสองข้างกลางประตู
  ctx.fillStyle = '#f3d48f';
  for (const x of [W / 2 - 22, W / 2 + 16]) ctx.fillRect(x, H * 0.68, 6, 90);
  // แผงกระจกเล็กบนบาน (ช่องแสง)
  ctx.fillStyle = 'rgba(243,212,143,0.18)';
  ctx.fillRect(30, 40, W / 2 - 50, 22);
  ctx.fillRect(W / 2 + 20, 40, W / 2 - 50, 22);
  // ลูกศรสีทองกลางประตู ให้เห็นชัดว่า "ไปต่อได้"
  ctx.fillStyle = 'rgba(28,14,44,0.75)';
  ctx.beginPath();
  ctx.arc(W / 2, 250, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e3b866';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#f3d48f';
  ctx.font = 'bold 64px "Segoe UI Symbol", "Bai Jamjuree", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(arrow, W / 2, 254);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** ป้ายเหนือประตู: บรรทัดบนบอกทิศ (ไปที่ / ขึ้นชั้น 2) บรรทัดล่างชื่อโซนปลายทาง */
function signTexture(caption: string, title: string): THREE.CanvasTexture {
  const W = 768;
  const H = 226;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#6e2a46');
  bg.addColorStop(1, '#47172b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d9ad5b';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e3b866';
  ctx.font = '600 40px "Bai Jamjuree", "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif';
  ctx.fillText(caption, W / 2, 62);

  ctx.fillStyle = '#ffffff';
  let size = 54;
  do {
    ctx.font = `700 ${size}px "Bai Jamjuree", "Noto Sans Thai", "Leelawadee UI", Tahoma, sans-serif`;
    size -= 3;
  } while (ctx.measureText(title).width > W - 60 && size > 22);
  ctx.fillText(title, W / 2, 148);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * "ประตูไปโซนอื่น" บนผนังด้านหน้า (ด้านหลังผู้ชมตอนเข้าห้อง) ของแต่ละห้อง
 * ห้องที่ i มีประตูไปห้อง i-1 และ i+1 ตามลำดับการชม — คลิกแล้ววาร์ปไปห้องนั้น
 */
export class ZoneDoorLayer {
  readonly group = new THREE.Group();
  private pickable: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();

  constructor(scene: THREE.Scene) {
    this.group.name = 'zone-doors';
    scene.add(this.group);
  }

  /** สร้างประตู คืนรายการจุดเชื่อมไว้ให้ ConnectionLayer แสดงสัญลักษณ์เมื่อเข้าใกล้ */
  build(rooms: Room[], labels: DoorLabels): Connection[] {
    this.clear();
    const connections: Connection[] = [];
    if (rooms.length < 2) return connections;

    rooms.forEach((room) => {
      const walls = wallBasis(room);
      const roomDoors = resolveDoors(rooms, room);
      const openingsByWall = wallOpenings(room).openings;
      roomDoors.forEach((def, k) => {
        const to = rooms.find((r) => r.id === def.to_room_id);
        const b = walls[def.wall];
        if (!to || !b) return;
        const arrow = to.floor_level > room.floor_level ? '↑' : to.floor_level < room.floor_level ? '↓' : '→';
        // จุดบนผิวผนังด้านใน ตามตำแหน่งตามแนวผนัง
        const px = b.cx + b.ax * def.offset;
        const pz = b.cz + b.az * def.offset;

        const door = new THREE.Mesh(
          new THREE.PlaneGeometry(DOOR_W, DOOR_H),
          new THREE.MeshStandardMaterial({ map: doorTexture(arrow), roughness: 0.7 })
        );
        door.position.set(px + b.nx * 0.015, DOOR_H / 2, pz + b.nz * 0.015);
        door.rotation.y = b.rotY;
        door.userData.roomId = to.id;

        // ป้ายเหนือประตู: ห้ามซ้อนหน้าต่างหรือป้ายของประตูข้างเคียง — หาที่ว่างและย่อป้ายให้พอดี
        const signY = DOOR_H + 0.42;
        const slot = findSlot(openingsByWall[def.wall] ?? [], b.length, def.offset, SIGN_W, {
          yMin: signY - SIGN_H / 2,
          yMax: signY + SIGN_H / 2,
          min: 1.1,
          margin: 0.15,
          extra: roomDoors.filter((_, q) => q !== k && roomDoors[q].wall === def.wall).map((o): [number, number] => [o.offset - DOOR_W / 2 - 0.15, o.offset + DOOR_W / 2 + 0.15]),
        });
        const sign = slot
          ? new THREE.Mesh(
              new THREE.PlaneGeometry(SIGN_W, SIGN_H),
              new THREE.MeshStandardMaterial({
                map: signTexture(labels.caption(room, to), to.name),
                emissive: 0x401627,
                roughness: 0.5,
              })
            )
          : null;
        if (sign && slot) {
          sign.scale.setScalar(slot.w / SIGN_W);
          sign.position.set(b.cx + b.ax * slot.u + b.nx * 0.02, signY, b.cz + b.az * slot.u + b.nz * 0.02);
          sign.rotation.y = b.rotY;
          sign.userData.roomId = to.id;
        }

        this.group.add(door);
        this.pickable.push(door);
        if (sign) {
          this.group.add(sign);
          this.pickable.push(sign);
        }

        connections.push({
          id: `door-${room.id}-${to.id}-${k}`,
          kind: 'door',
          x: px + b.nx * 1.0, // ยืนหน้าประตูในห้อง
          z: pz + b.nz * 1.0,
          y: DOOR_H + 1.05,
          fromRoomId: room.id,
          toRoomId: to.id,
        });
      });
    });
    return connections;
  }

  /** คืน roomId ปลายทาง ถ้าคลิกโดนประตู/ป้าย */
  pick(ndc: THREE.Vector2, camera: THREE.Camera): string | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = this.raycaster.intersectObjects(this.pickable, false)[0];
    return (hit?.object.userData.roomId as string | undefined) ?? null;
  }

  clear() {
    for (const mesh of this.pickable) {
      mesh.geometry.dispose();
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.group.clear();
    this.pickable = [];
  }

  dispose() {
    this.clear();
    this.group.removeFromParent();
  }
}
