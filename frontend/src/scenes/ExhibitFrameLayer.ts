import * as THREE from 'three';
import type { Exhibit, Room } from '@/types';
import { roomSignTexture } from './thaiDecor';
import { computeRoomLayout, PANEL_MAX_HEIGHT, resolveDoors, WALL_DEFAULT_Y, WALL_PANEL_HEIGHT } from './standeeLayout';
import { wallOpenings } from './interiors';
import { findSlot } from './wallSlots';

const PANEL_HEIGHT = 2.3; // ความสูงบอร์ดมาตรฐาน (แบบ roll-up/X-stand ในภาพตัวอย่าง)
const PANEL_BASE = 0.2; // บอร์ดยกจากพื้นบนขาตั้ง
const STANDEE_GAP = 0.38; // ระยะจากผนังถึงบอร์ด (ชิดผนัง — ปลายขาตั้งแตะผนังพอดี)
const BORDER = 0.05;
const MARKER_Y = 2.7; // จุด hotspot ลอยเหนือบอร์ด (ต่ำกว่าป้ายชื่อห้อง)
const SIGN_Y = 3.17;

export interface StandeePlacement {
  center: THREE.Vector3; // กึ่งกลางภาพ
  normal: THREE.Vector3; // ทิศที่บอร์ดหันออก (เข้ากลางห้อง)
  viewDistance: number; // ระยะยืนดูพอดีทั้งแผ่น
  markerY: number;
}

interface WallSpec {
  center: THREE.Vector3; // จุดกึ่งกลางผิวผนังด้านใน (y=0)
  axis: THREE.Vector3; // แนวยาวของผนัง (แกน x ของบอร์ดหลังหมุน)
  normal: THREE.Vector3;
  rotY: number;
  length: number;
}

/** ผนัง 4 ด้านของห้อง เรียงตามลำดับการวาง: หลัง (ตรงหน้าเมื่อเข้าห้อง) → ซ้าย → ขวา → หน้า */
function wallsOf(room: Room): WallSpec[] {
  const { position_x: cx, position_z: cz, size_width: w, size_height: d } = room;
  const inset = 0.1; // ผนังหนา 0.2m
  return [
    { center: new THREE.Vector3(cx, 0, cz - d / 2 + inset), axis: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1), rotY: 0, length: w },
    { center: new THREE.Vector3(cx - w / 2 + inset, 0, cz), axis: new THREE.Vector3(0, 0, -1), normal: new THREE.Vector3(1, 0, 0), rotY: Math.PI / 2, length: d },
    { center: new THREE.Vector3(cx + w / 2 - inset, 0, cz), axis: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(-1, 0, 0), rotY: -Math.PI / 2, length: d },
    { center: new THREE.Vector3(cx, 0, cz + d / 2 - inset), axis: new THREE.Vector3(-1, 0, 0), normal: new THREE.Vector3(0, 0, -1), rotY: Math.PI, length: w },
  ];
}

/**
 * จัดวางภาพชิ้นงานเป็น "บอร์ดตั้งพื้น" รอบห้องทั้ง 4 ด้าน (แบบภาพจำลองบรรยากาศศาลากลางหลังเก่า)
 * ชิ้นที่ 1 → ผนังหลัง, 2 → ซ้าย, 3 → ขวา, 4 → หน้า, 5 → วนกลับผนังหลัง ...
 * พร้อมป้ายชื่อห้องลายไทยบนผนังด้านหลัง
 *
 * ใช้ได้กับห้องที่สร้างแบบ procedural เท่านั้น (ตำแหน่งคำนวณจาก room bounds)
 */
export class ExhibitFrameLayer {
  readonly group = new THREE.Group();
  private textureLoader = new THREE.TextureLoader();
  private pickable: THREE.Mesh[] = [];
  private placements = new Map<string, StandeePlacement>();
  private standeeMat = new THREE.MeshStandardMaterial({ color: 0xf7f5f0, roughness: 0.5 });
  private goldMat = new THREE.MeshStandardMaterial({ color: 0x8a6a2b, roughness: 0.4, metalness: 0.45 });
  private raycaster = new THREE.Raycaster();

  constructor(scene: THREE.Scene) {
    this.group.name = 'exhibit-standees';
    scene.add(this.group);
  }

  build(exhibits: Exhibit[], rooms: Room[]) {
    this.clear();

    const byRoom = new Map<string, Exhibit[]>();
    for (const ex of exhibits) {
      if (!ex.image_urls?.length) continue;
      const list = byRoom.get(ex.room_id) ?? [];
      list.push(ex);
      byRoom.set(ex.room_id, list);
    }

    for (const room of rooms) {
      const walls = wallsOf(room);
      this.addRoomSign(room, walls[0], rooms);

      const list = byRoom.get(room.id) ?? [];
      const layout = computeRoomLayout(room, list, resolveDoors(rooms, room));
      for (const ex of list) {
        const slot = layout.get(ex.id);
        if (!slot) continue;
        const wall = walls[slot.wall];
        const onWall = slot.mount === 'wall';
        const base = wall.center.clone().addScaledVector(wall.axis, slot.t).addScaledVector(wall.normal, onWall ? 0.03 : STANDEE_GAP);
        this.addStandee(ex, base, wall, slot.maxWidth, slot.fixedWidth, onWall, slot.centerY);
      }
    }
  }

  private addStandee(exhibit: Exhibit, base: THREE.Vector3, wall: WallSpec, maxWidth: number, fixedWidth: number | null, onWall: boolean, centerY: number | null) {
    const holder = new THREE.Group();
    holder.position.copy(base);
    holder.rotation.y = wall.rotY;
    this.group.add(holder);

    // ตำแหน่งโดยประมาณก่อนรู้ขนาดภาพจริง (ใช้วาง hotspot/มุมกล้อง)
    const placement: StandeePlacement = {
      center: base.clone().setY(onWall ? (centerY ?? WALL_DEFAULT_Y) : PANEL_BASE + PANEL_HEIGHT / 2),
      normal: wall.normal.clone(),
      viewDistance: 2.8,
      markerY: MARKER_Y,
    };
    this.placements.set(exhibit.id, placement);

    this.textureLoader.load(
      exhibit.image_urls[0],
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        const aspect = texture.image.width / texture.image.height;
        let h = onWall ? WALL_PANEL_HEIGHT : PANEL_HEIGHT;
        let w = h * aspect;
        if (fixedWidth) {
          // Admin กำหนดความกว้างกรอบเอง (จำกัดความสูงไม่ให้เกินเพดานห้อง)
          w = fixedWidth;
          h = w / aspect;
          if (h > PANEL_MAX_HEIGHT) {
            h = PANEL_MAX_HEIGHT;
            w = h * aspect;
          }
        } else if (w > maxWidth) {
          w = maxWidth;
          h = w / aspect;
        }
        const cy = onWall ? Math.min(Math.max(centerY ?? WALL_DEFAULT_Y, h / 2 + 0.3), 3.9 - h / 2) : PANEL_BASE + h / 2;

        const picture = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 })
        );
        picture.userData.exhibitId = exhibit.id;

        if (onWall) {
          // กรอบไม้ปิดทองแขวนติดผนัง (ไม่มีขาตั้ง)
          const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.06), this.goldMat);
          frame.position.set(0, cy, 0.03);
          frame.castShadow = true;
          picture.position.set(0, cy, 0.064);
          holder.add(frame, picture);
        } else {
          // กรอบขาวด้านหลังภาพ
          const frame = new THREE.Mesh(new THREE.BoxGeometry(w + BORDER * 2, h + BORDER * 2, 0.05), this.standeeMat);
          frame.position.set(0, cy, -0.026);
          frame.castShadow = true;
          picture.position.set(0, cy, 0.002);
          holder.add(frame, picture, ...this.makeFeet(w));
        }
        this.pickable.push(picture);

        placement.center.setY(cy);
        if (onWall) placement.markerY = Math.min(cy + h / 2 + 0.45, 3.7);
        // ระยะถอยให้เห็นทั้งแผ่น (fov ~70°) แต่ไม่ชิดเกินไป
        placement.viewDistance = Math.max(2.2, Math.max(h, w * 0.75) * 1.25);
      },
      undefined,
      () => {
        // โหลดภาพไม่สำเร็จ — ไม่แสดงบอร์ด แต่ไม่ทำให้ฉากพัง
      }
    );
  }

  /** ขาตั้งทรงสามเหลี่ยมสองข้างแบบในภาพตัวอย่าง */
  private makeFeet(panelWidth: number): THREE.Mesh[] {
    const shape = new THREE.Shape();
    shape.moveTo(-0.32, 0);
    shape.lineTo(0.32, 0);
    shape.lineTo(0.03, 0.55);
    shape.lineTo(-0.03, 0.55);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
    geo.rotateY(Math.PI / 2); // ให้ฐานสามเหลี่ยมยื่นไปหน้า-หลังบอร์ด
    return [-1, 1].map((side) => {
      const foot = new THREE.Mesh(geo, this.standeeMat);
      foot.position.set(side * (panelWidth / 2 - 0.12) - 0.035, 0, -0.02);
      foot.castShadow = true;
      return foot;
    });
  }

  private addRoomSign(room: Room, wall: WallSpec, rooms: Room[]) {
    if (!room.name) return;
    // ผนังหลังมีภาพพื้นหลัง: ป้ายจะบังเนื้อหาของภาพ (ชื่อโซนยังแสดงที่แถบด้านบนอยู่แล้ว)
    if (room.wall_images?.['0']) return;
    // ป้ายชื่อห้องต้องไม่ซ้อนหน้าต่าง/ประตูบนผนังหลัง: หาที่ว่างที่กว้างพอ (ย่อป้ายลงได้ถึงขั้นต่ำ)
    const doorExtra = resolveDoors(rooms, room)
      .filter((d) => d.wall === 0)
      .map((d): [number, number] => [d.offset - 1.3, d.offset + 1.3]);
    const SIGN_W = 3.3;
    const slot = findSlot(wallOpenings(room).openings[0], wall.length, 0, SIGN_W, {
      yMin: SIGN_Y - 0.32,
      yMax: SIGN_Y + 0.32,
      min: 1.7,
      extra: doorExtra,
    });
    if (!slot) return;
    const tex = roomSignTexture(room.name);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(SIGN_W, 0.64),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.1 })
    );
    sign.scale.setScalar(slot.w / SIGN_W);
    sign.position.copy(wall.center).addScaledVector(wall.axis, slot.u).addScaledVector(wall.normal, 0.02).setY(SIGN_Y);
    sign.rotation.y = wall.rotY;
    this.group.add(sign);
  }

  placementFor(exhibitId: string): StandeePlacement | undefined {
    return this.placements.get(exhibitId);
  }

  /** ndc = พิกัดเมาส์/นิ้วในระบบ -1..1 — คืน exhibitId ถ้าคลิกโดนภาพ */
  pick(ndc: THREE.Vector2, camera: THREE.Camera): string | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = this.raycaster.intersectObjects(this.pickable, false)[0];
    return (hit?.object.userData.exhibitId as string | undefined) ?? null;
  }

  clear() {
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat !== this.standeeMat && mat !== this.goldMat) {
        mat.map?.dispose();
        mat.dispose();
      }
    });
    this.group.clear();
    this.pickable = [];
    this.placements.clear();
  }

  dispose() {
    this.clear();
    this.standeeMat.dispose();
    this.goldMat.dispose();
    this.group.removeFromParent();
  }
}
