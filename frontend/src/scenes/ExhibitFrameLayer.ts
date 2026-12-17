import * as THREE from 'three';
import type { Exhibit, Room } from '@/types';
import { GALLERY_HEIGHT } from './gallery';
import { styleOf } from './interiors';
import { softBeamMaterial } from './lightFx';
import { wrapBalanced } from './textWrap';
import { computeRoomLayout, PANEL_MAX_HEIGHT, resolveDoors, WALL_DEFAULT_Y, WALL_PANEL_HEIGHT } from './standeeLayout';

/**
 * เฉดแสงของโคมส่องภาพ: สว่างสุดใต้โคม ไล่จางลงด้านล่างอย่างนุ่ม (กำลังสอง) และจางที่ขอบซ้าย-ขวาแบบโค้ง
 * (ค่า alpha ล้วน ๆ — สีมาจาก material) ไม่มีขอบแข็ง จึงดูเนียนนวลเหมือนแสงตกกระทบผนัง
 */
function pictureLightTexture(): THREE.CanvasTexture {
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1); // 0 = ใต้โคม → 1 = ล่างสุด
    const fall = Math.pow(1 - v, 1.7);
    for (let x = 0; x < W; x++) {
      const u = (x / (W - 1)) * 2 - 1; // -1..1
      // ลำแสงกว้างขึ้นเล็กน้อยเมื่อห่างโคม และจางที่ขอบ
      const half = 0.78 + 0.22 * v;
      const side = Math.max(0, 1 - Math.pow(Math.abs(u) / half, 2.2));
      const a = Math.round(255 * fall * side * side);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * แสงส่องเฉียงขึ้นจากโคมที่มุมล่างซ้ายของป้าย: สว่างสุดที่มุมล่างซ้าย ไล่จางไปทางขวาและขึ้นบนแบบนุ่ม (alpha ล้วน)
 * ใช้ซ้ำสำหรับโคมขวาด้วยการกลับด้านแกน x
 */
function uplightTexture(): THREE.CanvasTexture {
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const v = 1 - y / (H - 1); // 0 = บนสุด ... แต่ v นี้ = ระยะจากขอบล่าง (0 ล่าง → 1 บน)
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1); // 0 = ซ้าย
      const d = Math.hypot(u * 1.0, v * 1.3); // ระยะจากมุมล่างซ้าย: แสงอยู่ที่ส่วนล่างของป้าย ไม่ทับเนื้อหาด้านบน
      const a = Math.pow(Math.max(0, 1 - d / 0.62), 2.2);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * a);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** แอ่งแสงอุ่นบนพื้นหน้าบอร์ด */
let poolTex: THREE.CanvasTexture | null = null;
function poolMap(): THREE.CanvasTexture {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,232,180,0.55)');
  g.addColorStop(0.6, 'rgba(255,220,160,0.18)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  poolTex = new THREE.CanvasTexture(c);
  poolTex.colorSpace = THREE.SRGBColorSpace;
  return poolTex;
}

const PANEL_HEIGHT = 2.3; // ความสูงบอร์ดมาตรฐาน (แบบ roll-up/X-stand ในภาพตัวอย่าง)
const PANEL_BASE = 0.2; // บอร์ดยกจากพื้นบนขาตั้ง
const STANDEE_GAP = 0.38; // ระยะจากผนังถึงบอร์ด (ชิดผนัง — ปลายขาตั้งแตะผนังพอดี)
const BORDER = 0.035;
const MARKER_Y = 2.7; // จุด hotspot ลอยเหนือบอร์ด (ต่ำกว่าป้ายชื่อห้อง)

export interface StandeePlacement {
  center: THREE.Vector3; // กึ่งกลางภาพ
  normal: THREE.Vector3; // ทิศที่บอร์ดหันออก (เข้ากลางห้อง)
  viewDistance: number; // ระยะยืนดูพอดีทั้งแผ่น
  markerY: number;
}

/** ป้ายคำบรรยายใต้ภาพ: พื้นเข้ม ขอบทอง ชื่อภาพ (ตัดบรรทัดอัตโนมัติ สูงสุด 2 บรรทัด) */
function captionTexture(text: string, aspect: number): THREE.CanvasTexture {
  const W = 768;
  const H = Math.round(W / aspect);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1d1016';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d4a850';
  ctx.lineWidth = 5;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.fillStyle = '#fbefd2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const font = (n: number) => `600 ${n}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
  // ตัดบรรทัดที่รอยต่อคำ (ไม่ตัดกลางคำ) สมดุล 1–2 บรรทัด ใช้ตัวอักษรใหญ่สุดที่พอดีกับป้าย
  const maxW = W - 60;
  let size = Math.min(54, H * 0.5);
  let lines: string[] = [text];
  for (; size >= 20; size -= 2) {
    ctx.font = font(size);
    const w = wrapBalanced(ctx, text, maxW, 2);
    if (w && w.length * size * 1.25 <= H - 14) {
      lines = w;
      break;
    }
  }
  ctx.font = font(size);
  const shown = lines.slice(0, 2);
  const lh = size * 1.25;
  shown.forEach((l, i) => ctx.fillText(l, W / 2, H / 2 + (i - (shown.length - 1) / 2) * lh));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const LOAD_RADIUS = 24; // โหลดภาพของบอร์ดภายในระยะนี้ (ม.) — 1 ชั้นกว้างราว 30 ม. จึงโหลดล่วงหน้า 1–2 ห้อง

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
 * จัดวางภาพชิ้นงานเป็น "บอร์ดตั้งพื้น" รอบห้องทั้ง 4 ด้าน (แบบห้องจัดแสดงดั้งเดิม)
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
  /** ชุดวัสดุบอร์ดตั้งพื้นแบบพรีเมียม: กรอบทองเหลืองบาง · ฐานไม้วอลนัทเข้มคาดทองเหลือง · แถบไฟอุ่นขอบฐาน */
  private brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a850, roughness: 0.28, metalness: 0.88 });
  private plinthMat = new THREE.MeshStandardMaterial({ color: 0x2b1a12, roughness: 0.34, metalness: 0.12 });
  private ledMat = new THREE.MeshBasicMaterial({ color: 0xffe3a8, toneMapped: false });
  /** แสงส่องป้ายตั้งพื้นจากโคมซ้าย-ขวาที่ฐาน เฉียงขึ้น (ใช้ร่วมทุกป้าย) */
  private uplightMat = new THREE.MeshBasicMaterial({
    map: uplightTexture(),
    color: 0xffcf8a,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  /** แสงส่องภาพจากโคมเหนือกรอบ: แผ่นไล่เฉดอุ่นแบบ additive ขอบนุ่ม ทอดลงมาบนภาพและป้ายคำบรรยาย (ใช้ร่วมทุกกรอบ) */
  private washMat = new THREE.MeshBasicMaterial({
    map: pictureLightTexture(),
    color: 0xffe6b8,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  private raycaster = new THREE.Raycaster();
  /** ภาพที่ยังไม่ได้โหลด — โหลดเมื่อผู้ชมเข้าใกล้ (ประหยัดเน็ตและหน่วยความจำการ์ดจอ) */
  private pending: Array<{ x: number; z: number; start: () => void }> = [];
  private lastLoadCheck = 0;
  /** สปอตไลต์/แอ่งแสง — แยกจาก group เพราะ group เป็นวัตถุชน (ลำแสงต้องไม่กั้นทางเดิน) */
  readonly fx = new THREE.Group();

  constructor(scene: THREE.Scene) {
    this.group.name = 'exhibit-standees';
    this.fx.name = 'exhibit-spotlights';
    scene.add(this.group);
    scene.add(this.fx);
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

      const list = byRoom.get(room.id) ?? [];
      const layout = computeRoomLayout(room, list, resolveDoors(rooms, room));
      // บอร์ดตั้งพื้น (บอร์ดใหญ่) ในโซนแกลเลอรี: วางกลางโซน หันหน้าเข้าหาทางเข้า เดินอ้อมดูได้ทั้งสองด้าน (หลายแผ่นเรียงข้างกัน)
      // ภาพประกอบบนเส้นกั้นโซนและป้ายในสวนอยู่ตำแหน่งเดิมตามแนวผนัง
      const isFree = (ex: Exhibit) => {
        const s = layout.get(ex.id);
        return !!s && s.mount !== 'wall' && ex.category !== 'photo' && !/garden/.test(room.slug) && styleOf(room) === 'gallery';
      };
      const freeList = list.filter(isFree);
      for (const ex of list) {
        const slot = layout.get(ex.id);
        if (!slot) continue;
        if (/zone-game/.test(room.slug)) continue; // ห้องเกมมีป้ายเกมในฉากแล้ว (gameRoom.ts)
        const onWall = slot.mount === 'wall';
        if (isFree(ex)) {
          const i = freeList.indexOf(ex);
          let wall = walls[0]; // หันหน้าไปทางใต้ (+z) เหมือนบอร์ดผนังหลัง
          // ห้องต้อนรับมีแท่นพระบรมฉายาลักษณ์ 3 มิติตรงกลาง: กางบอร์ดออกสองข้างแท่น
          // ห้องกว้าง (นิทรรศการที่รวมหลายบอร์ด) เว้นระยะบอร์ดกว้างขึ้นตามความกว้างห้อง
          const spacing = /zone-intro/.test(room.slug) ? 5.0 : Math.max(3.4, Math.min(5.5, (room.size_width - 8) / freeList.length));
          const n = freeList.length;
          let bx = room.position_x + (i - (n - 1) / 2) * spacing;
          let bz = room.position_z - 0.4;
          if (n * spacing > room.size_width - 1.5) {
            // แถวเดียวยาวเกินความกว้างห้อง (บอร์ดจะทะลุผนัง) → จัดเป็นตารางหลายแถวในห้อง: คอลัมน์ละ ~3.7 ม. แถวห่างกันตามความลึกห้อง
            const colPitch = 3.7;
            const cols = Math.max(1, Math.min(n, Math.floor((room.size_width - 1.6) / 3.2)));
            const rows = Math.ceil(n / cols);
            const row = Math.floor(i / cols);
            const inRow = row === rows - 1 ? n - cols * (rows - 1) : cols; // แถวสุดท้ายที่ไม่เต็มจัดให้อยู่กึ่งกลาง
            const col = i - row * cols;
            const rowPitch = Math.min(5, (room.size_height - 3) / rows);
            // ห้องลึก: ขยับตารางไปทางผนังหลัง เว้นที่ว่างด้านหน้า (ผู้ชมเริ่มที่ 1/3.5 ของความลึกห้องจากกึ่งกลาง)
            const shift = Math.max(0, room.size_height - 10) * 0.35;
            bx = room.position_x + (col - (inRow - 1) / 2) * colPitch;
            bz = room.position_z - 0.4 - shift + (row - (rows - 1) / 2) * rowPitch;
          }
          const base = new THREE.Vector3(bx, 0, bz);
          this.placingWall = false;
          this.addStandee(ex, base, wall, slot.maxWidth, slot.fixedWidth, false, slot.centerY);
          continue;
        }
        const wall = walls[slot.wall];
        const base = wall.center.clone().addScaledVector(wall.axis, slot.t).addScaledVector(wall.normal, onWall ? 0.03 : STANDEE_GAP);
        this.placingWall = true;
        this.addStandee(ex, base, wall, slot.maxWidth, slot.fixedWidth, onWall, slot.centerY);
        this.placingWall = false;
      }
    }
  }

  /** แสดงป้ายนิทรรศการที่จัดตามแนวผนัง (ภาพติดผนัง/ป้ายริมผนัง) หรือไม่ — ปิดไว้เป็นค่าเริ่มต้น ผู้ชมเปิดเองได้ */
  private wallVisible = false;
  /** กำลังวางชิ้นงานตามแนวผนังอยู่ (ตั้งตอน build) */
  private placingWall = false;
  private wallIds = new Set<string>();

  setWallVisible(v: boolean) {
    this.wallVisible = v;
    for (const root of [this.group, this.fx]) {
      for (const o of root.children) if (o.userData.wallBoard) o.visible = v;
    }
  }

  isHiddenWallBoard(exhibitId: string) {
    return !this.wallVisible && this.wallIds.has(exhibitId);
  }

  private addStandee(exhibit: Exhibit, base: THREE.Vector3, wall: WallSpec, maxWidth: number, fixedWidth: number | null, onWall: boolean, centerY: number | null) {
    const holder = new THREE.Group();
    holder.position.copy(base);
    holder.rotation.y = wall.rotY;
    if (this.placingWall) {
      holder.userData.wallBoard = true;
      holder.visible = this.wallVisible;
      this.wallIds.add(exhibit.id);
    }
    this.group.add(holder);

    // ตำแหน่งโดยประมาณก่อนรู้ขนาดภาพจริง (ใช้วาง hotspot/มุมกล้อง)
    const placement: StandeePlacement = {
      center: base.clone().setY(onWall ? (centerY ?? WALL_DEFAULT_Y) : PANEL_BASE + PANEL_HEIGHT / 2),
      normal: wall.normal.clone(),
      viewDistance: 2.8,
      markerY: MARKER_Y,
    };
    this.placements.set(exhibit.id, placement);

    const startLoad = () => this.textureLoader.load(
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
          // ป้ายคำบรรยายใต้กรอบ + โคมส่องภาพทองเหลืองเหนือกรอบ
          const pw = Math.min(Math.max(w * 0.9, 0.9), 2.0);
          const ph = 0.22;
          const plate = new THREE.Mesh(
            new THREE.PlaneGeometry(pw, ph),
            new THREE.MeshBasicMaterial({ map: captionTexture(exhibit.title, pw / ph), toneMapped: false })
          );
          plate.position.set(0, cy - h / 2 - 0.2, 0.034);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.6, 0.9), 0.03, 0.06), this.goldMat);
          bar.position.set(0, cy + h / 2 + 0.17, 0.09);
          const glow = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.55, 0.85), 0.02), new THREE.MeshBasicMaterial({ color: 0xfff0c8, toneMapped: false }));
          glow.rotation.x = Math.PI / 2;
          glow.position.set(0, cy + h / 2 + 0.152, 0.12);
          holder.add(plate, bar, glow);
          // แสงจากโคมส่องลงมาที่ภาพและป้ายคำบรรยายของชิ้นนั้น (ตั้งแต่ใต้โคมลงไปถึงใต้ป้าย)
          const washTop = cy + h / 2 + 0.15;
          const washBottom = cy - h / 2 - 0.45;
          const wash = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(w * 1.5, 1.6), washTop - washBottom), this.washMat);
          wash.position.set(0, (washTop + washBottom) / 2, 0.075);
          wash.renderOrder = 5;
          holder.add(wash);
        } else {
          // กรอบขาวด้านหลังภาพ
          const frame = new THREE.Mesh(new THREE.BoxGeometry(w + BORDER * 2, h + BORDER * 2, 0.05), this.brassMat);
          frame.position.set(0, cy, -0.026);
          frame.castShadow = true;
          picture.position.set(0, cy, 0.002);
          holder.add(frame, picture, ...this.makeBase(w), ...this.makeUplights(w, h, cy));
          if (exhibit.category === 'photo') {
            // ป้ายคำบรรยายคาดที่ขอบล่างของภาพ (ทั้งสองด้านของภาพตั้งพื้น)
            const pw = w - 0.1;
            const mat = new THREE.MeshBasicMaterial({ map: captionTexture(exhibit.title, pw / 0.2), toneMapped: false });
            const front = new THREE.Mesh(new THREE.PlaneGeometry(pw, 0.2), mat);
            front.position.set(0, PANEL_BASE + 0.16, 0.012);
            const rear = new THREE.Mesh(new THREE.PlaneGeometry(pw, 0.2), mat);
            rear.position.set(0, PANEL_BASE + 0.16, -0.066);
            rear.rotation.y = Math.PI;
            holder.add(front, rear);
          } else this.addSpotlight(holder, w, h, cy);
          // โถงเปิดโล่ง: บอร์ดตั้งพื้นมองเห็นได้ทั้งสองด้าน — ด้านหลังแสดงภาพเดียวกัน (ไม่ใช่แผ่นขาวเปล่า)
          const backPic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
          backPic.position.set(0, cy, -0.064); // ห่างหลังกรอบพอไม่ให้ภาพกะพริบทับกัน
          backPic.rotation.y = Math.PI;
          backPic.userData.exhibitId = exhibit.id;
          holder.add(backPic);
          this.pickable.push(backPic);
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
    this.pending.push({ x: base.x, z: base.z, start: startLoad });
  }

  /** เรียกทุกเฟรม (ตรวจทุก 0.4 วินาที): เริ่มโหลดภาพของบอร์ดที่อยู่ในระยะ {@link LOAD_RADIUS} ม. จากผู้ชม */
  update(camera: THREE.Camera, now: number) {
    if (!this.pending.length || now - this.lastLoadCheck < 0.4) return;
    this.lastLoadCheck = now;
    const { x, z } = camera.position;
    this.pending = this.pending.filter((p) => {
      if (Math.hypot(p.x - x, p.z - z) > LOAD_RADIUS) return true;
      p.start();
      return false;
    });
  }

  /**
   * สปอตไลต์ส่องบอร์ด: โคมที่เพดานหน้าบอร์ด + ลำแสงโปร่งใสเฉียงลงมาที่บอร์ด + แอ่งแสงบนพื้น
   * (ใช้รูปทรงเรืองแสงแทนไฟจริง จึงเบาแม้มีบอร์ดหลายแผ่น)
   */
  private addSpotlight(holder: THREE.Group, w: number, h: number, cy: number) {
    if (w < 0.7) return;
    const g = new THREE.Group();
    g.position.copy(holder.position);
    g.rotation.y = holder.rotation.y;
    const src = new THREE.Vector3(0, GALLERY_HEIGHT - 0.1, 1.7);
    const dst = new THREE.Vector3(0, cy, 0.05);
    const axis = src.clone().sub(dst);
    const len = axis.length();
    const radius = Math.max(w, h) * 0.6;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, radius, len, 48, 1, true),
      softBeamMaterial(0xffe6b8, 0.11) // ลำแสงนุ่ม ขอบไม่แข็ง (ดู lightFx.ts)
    );
    beam.position.copy(dst).addScaledVector(axis, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    beam.renderOrder = 3;
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: 0xffe4b5, toneMapped: false }));
    lamp.rotation.x = Math.PI / 2;
    lamp.position.copy(src).setY(GALLERY_HEIGHT - 0.012);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(2.6, w * 1.7), 2.4),
      new THREE.MeshBasicMaterial({ map: poolMap(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.03, 0.95);
    pool.renderOrder = 2;
    g.add(beam, lamp, pool);
    if (this.placingWall) {
      g.userData.wallBoard = true;
      g.visible = this.wallVisible;
    }
    this.fx.add(g);
  }

  /**
   * ฐานบอร์ดแบบพรีเมียม: แท่นไม้วอลนัทเข้มยาวกว่าบอร์ดเล็กน้อย + ขอบบนทองเหลือง + ปลอกทองเหลืองคาบขอบล่างบอร์ด
   * + แถบไฟอุ่นเรืองที่ขอบหน้าแท่น (แทนขาสามเหลี่ยมสีขาวเดิม) — บอร์ดวางอยู่ที่ y = PANEL_BASE
   */
  private makeBase(panelWidth: number): THREE.Mesh[] {
    const W = panelWidth + 0.34;
    const D = 0.44;
    const plinthH = PANEL_BASE - 0.06;
    const box = (mat: THREE.Material, w: number, h: number, d: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(0, y, z);
      return m;
    };
    const plinth = box(this.plinthMat, W, plinthH, D, plinthH / 2, 0.02);
    plinth.castShadow = true;
    return [
      plinth,
      box(this.brassMat, W + 0.016, 0.012, D + 0.016, plinthH + 0.006, 0.02), // ขอบบนทองเหลือง
      box(this.brassMat, panelWidth + 0.1, 0.06, 0.085, plinthH + 0.036, -0.012), // ปลอกคาบขอบล่างบอร์ด
      box(this.ledMat, W - 0.1, 0.01, 0.008, plinthH * 0.55, 0.02 + D / 2 + 0.002), // แถบไฟหน้าแท่น
      box(this.ledMat, W - 0.1, 0.01, 0.008, plinthH * 0.55, 0.02 - D / 2 - 0.002), // แถบไฟหลังแท่น
    ];
  }

  placementFor(exhibitId: string): StandeePlacement | undefined {
    return this.placements.get(exhibitId);
  }

  /** ndc = พิกัดเมาส์/นิ้วในระบบ -1..1 — คืน exhibitId ถ้าคลิกโดนภาพ */
  pick(ndc: THREE.Vector2, camera: THREE.Camera): string | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = this.raycaster.intersectObjects(this.pickable.filter((m) => m.parent?.visible !== false), false)[0];
    return (hit?.object.userData.exhibitId as string | undefined) ?? null;
  }

  /**
   * โคมส่องป้ายตั้งพื้น: โคมทองเหลืองเล็กที่ฐานซ้าย-ขวา ทั้งหน้าและหลังป้าย ส่องเฉียงขึ้น
   * พร้อมแผ่นแสงนวล (additive ไล่เฉดจากมุมล่าง) บนผิวป้ายทั้งสองด้าน
   */
  private makeUplights(panelWidth: number, h: number, cy: number): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    const plinthTop = PANEL_BASE - 0.06;
    for (const side of [1, -1]) {
      // side: +1 หน้าป้าย (+z) · -1 หลังป้าย (-z)
      for (const sx of [-1, 1]) {
        const x = sx * (panelWidth / 2 - 0.1);
        const z = side * 0.17 - (side < 0 ? 0.03 : 0);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 12), this.brassMat);
        lamp.position.set(x, plinthTop + 0.05, z);
        lamp.rotation.x = side * -0.35; // เอียงหันเข้าหาป้าย
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.034, 14), this.ledMat);
        lens.position.set(x, plinthTop + 0.103, z - side * 0.018);
        lens.rotation.x = -Math.PI / 2 + side * -0.35;
        out.push(lamp, lens);
        // แสงบนผิวป้าย: โคมซ้ายสว่างที่มุมล่างซ้าย โคมขวากลับด้าน (เมื่อมองจากด้านนั้น)
        const wash = new THREE.Mesh(new THREE.PlaneGeometry(panelWidth, h), this.uplightMat);
        wash.position.set(0, cy, side > 0 ? 0.012 : -0.076);
        wash.rotation.y = side > 0 ? 0 : Math.PI;
        wash.scale.x = (sx < 0 ? 1 : -1) * (side > 0 ? 1 : -1);
        wash.renderOrder = 5;
        out.push(wash);
      }
    }
    return out;
  }

  clear() {
    this.pending = [];
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat !== this.standeeMat && mat !== this.goldMat && mat !== this.brassMat && mat !== this.plinthMat && (mat as THREE.Material) !== this.ledMat && (mat as THREE.Material) !== this.washMat && (mat as THREE.Material) !== this.uplightMat) {
        mat.map?.dispose();
        mat.dispose();
      }
    });
    this.fx.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose(); // พื้นผิวแสงใช้ร่วมกัน ไม่ทำลายที่นี่
    });
    this.fx.clear();
    this.group.clear();
    this.pickable = [];
    this.placements.clear();
    this.wallIds.clear();
  }

  dispose() {
    this.clear();
    this.standeeMat.dispose();
    this.goldMat.dispose();
    this.brassMat.dispose();
    this.plinthMat.dispose();
    this.ledMat.dispose();
    this.uplightMat.map?.dispose();
    this.uplightMat.dispose();
    this.washMat.map?.dispose();
    this.washMat.dispose();
    this.group.removeFromParent();
    this.fx.removeFromParent();
  }
}
