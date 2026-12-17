import * as THREE from 'three';
import { GALLERY_HEIGHT } from './gallery';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { FirstPersonControls } from './FirstPersonControls';
import { HotspotLayer } from './HotspotLayer';
import { ExhibitFrameLayer } from './ExhibitFrameLayer';
import { ZoneDoorLayer, type DoorLabels } from './ZoneDoorLayer';
import { ConnectionLayer, portalConnections, type Connection } from './ConnectionLayer';
import { styleOf } from './interiors';
import { buildRoomInterior } from './interiors';
import { buildJourneyPath } from './journeyPath';
import { buildZoneHedges } from './zoneHedges';

const ZONE_HEDGES = false;
import type { Exhibit, Hotspot, Quality, Room } from '@/types';

export interface SceneCallbacks {
  onHotspotHover?: (hotspot: Hotspot | null) => void;
  onHotspotClick?: (hotspot: Hotspot) => void;
  onFrameClick?: (exhibitId: string) => void;
  /** คลิกประตูไปโซนอื่น */
  onDoorClick?: (roomId: string) => void;
  /** คลิกประตูปิดหน้าโซน: เปิดการนำเสนอของโซนนั้นโดยไม่ต้องเดินเข้าไป */
  onSlideDoorClick?: (roomId: string) => void;
  /** คลิกป้ายเกมในห้องเกม */
  onGameClick?: (route: string) => void;
  /** ผู้ชมเดินเข้าใกล้จุดเชื่อมระหว่างห้อง (null = ไม่ได้อยู่ใกล้จุดใดเลย) */
  onNearConnection?: (c: { id: string; toRoomId: string; kind: 'door' | 'portal' } | null) => void;
  onRoomChange?: (roomId: string | null) => void;
  onProgress?: (percent: number) => void;
  onReady?: () => void;
  onFps?: (fps: number) => void;
}

const QUALITY_SETTINGS: Record<Quality, { pixelRatio: number; shadows: boolean; fogFar: number }> = {
  // เงาปิดทุกระดับ: โถงปิดมีแสงรอบทิศอยู่แล้ว เงาจากไฟทิศทางแทบไม่เห็นแต่เพิ่มรอบวาดเกือบเท่าตัว
  low: { pixelRatio: 1, shadows: false, fogFar: 35 },
  medium: { pixelRatio: 1, shadows: false, fogFar: 60 },
  high: { pixelRatio: 1.5, shadows: false, fogFar: 90 },
};

export class SceneManager {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly controls: FirstPersonControls;
  readonly hotspots: HotspotLayer;
  readonly exhibitFrames: ExhibitFrameLayer;
  readonly zoneDoors: ZoneDoorLayer;
  readonly connectionLayer: ConnectionLayer;
  private doorConnections: Connection[] = [];
  private portalConns: Connection[] = [];
  private nearId: string | null = null;

  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private clock = new THREE.Clock();
  private frameId: number | null = null;
  private rooms: Room[] = [];
  private currentRoomId: string | null = null;
  /** ฟังก์ชันเคลื่อนไหวของฉาก (พัดลมเพดาน นาฬิกา) เรียกทุกเฟรม */
  private ticks: Array<(dt: number) => void> = [];
  private quality: Quality;
  private pointer = new THREE.Vector2();
  private disposed = false;

  // ตัววัด FPS สำหรับลดคุณภาพอัตโนมัติเมื่อเครื่องช้า
  private roomLamps: THREE.PointLight[] = [];
  private fpsSamples: number[] = [];
  private lastFpsCheck = 0;
  private autoQualityApplied = false;

  constructor(container: HTMLElement, quality: Quality = 'high', callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = quality;

    const { clientWidth: w, clientHeight: h } = container;

    this.camera = new THREE.PerspectiveCamera(65, w / h, 0.1, 300);
    this.camera.position.set(0, 1.65, 6);

    this.renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.controls = new FirstPersonControls(this.camera, this.renderer.domElement);
    this.hotspots = new HotspotLayer(this.scene);
    this.exhibitFrames = new ExhibitFrameLayer(this.scene);
    this.zoneDoors = new ZoneDoorLayer(this.scene);
    this.connectionLayer = new ConnectionLayer(this.scene);

    this.setupEnvironment();
    this.applyQuality(quality);

    // ตัวช่วยตรวจฉาก (เปิดเฉพาะเมื่อลิงก์มี ?debug=1) — ใช้วางกล้องถ่ายภาพทีละผนัง
    if (typeof window !== 'undefined' && /[?&]debug=1/.test(window.location.search)) (window as unknown as { __jbics?: SceneManager }).__jbics = this;
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('click', this.onClick);
    this.renderer.domElement.addEventListener('touchend', this.onTouchEnd, { passive: true });
  }

  // ---------- setup ----------
  private setupEnvironment() {
    this.scene.background = new THREE.Color(0x11151d);
    this.scene.fog = new THREE.Fog(0x11151d, 12, 90);

    const ambient = new THREE.HemisphereLight(0xfff3e0, 0x2a2f3a, 1.1);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight(0xfff0d8, 1.4);
    key.position.set(12, 18, 8);
    key.castShadow = false;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 80;
    key.shadow.camera.left = -40;
    key.shadow.camera.right = 40;
    key.shadow.camera.top = 40;
    key.shadow.camera.bottom = -40;
    this.scene.add(key);

    // ไฟอุ่นในห้อง: ใช้ไฟชุดเล็ก 3 ดวงที่ย้ายตามผู้ชม (จำนวนไฟคงที่ ไม่ต้องคอมไพล์ shader ใหม่)
    // แทนไฟห้องละ 2 ดวง (รวมกว่า 20 ดวง ทุกพิกเซลต้องคำนวณทุกดวง) — ลดภาระการ์ดจอลงมาก
    for (let i = 0; i < 3; i++) {
      const lamp = new THREE.PointLight(0xffe6c0, i === 2 ? 9 : 13, 16, 2);
      lamp.position.set(0, GALLERY_HEIGHT - 0.9, 0);
      this.scene.add(lamp);
      this.roomLamps.push(lamp);
    }
  }

  getView() {
    return this.controls.getView();
  }

  setView(v: ReturnType<FirstPersonControls['getView']>) {
    this.controls.setView(v);
  }

  /** โหลดแปลนอาคารจากไฟล์ GLB — ถ้าไม่มีไฟล์ จะสร้างห้องแบบ procedural จากข้อมูลใน DB */
  /** เปลี่ยนภาษา → วางบอร์ดใหม่ด้วยภาพของภาษานั้น (ห้องและตำแหน่งเดิม) */
  refreshExhibits(exhibits: Exhibit[], rooms: Room[]) {
    this.exhibitFrames.build(exhibits, rooms);
    this.setHotspots(this.lastHotspots.hotspots, this.lastHotspots.floor);
  }

  async loadFloorPlan(url: string | null, rooms: Room[], exhibits: Exhibit[] = []) {
    this.rooms = rooms;
    let usedProcedural = false;

    if (url) {
      try {
        const loader = new GLTFLoader();
        const draco = new DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/');
        loader.setDRACOLoader(draco);

        const gltf = await loader.loadAsync(url, (e) => {
          if (e.total) this.callbacks.onProgress?.(Math.round((e.loaded / e.total) * 100));
        });

        gltf.scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        this.scene.add(gltf.scene);
        this.controls.colliders = [gltf.scene];
        draco.dispose();
      } catch (err) {
        console.warn('โหลดโมเดลแปลนไม่สำเร็จ — ใช้ห้องจำลองแทน', err);
        this.buildProceduralRooms(rooms);
        usedProcedural = true;
      }
    } else {
      this.buildProceduralRooms(rooms);
      usedProcedural = true;
    }

    // วางภาพติดผนังอัตโนมัติได้เฉพาะห้องจำลอง (ตำแหน่งผนังของโมเดลจริงต้องกำหนดในตัวโมเดลเอง)
    if (usedProcedural) {
      this.exhibitFrames.build(exhibits, rooms);
      this.controls.colliders = [...this.controls.colliders, this.exhibitFrames.group];
    }

    this.setWallBoards(this.wallBoards);
    this.fitBoundsToRooms(rooms);
    this.callbacks.onProgress?.(100);
    this.callbacks.onReady?.();
  }

  /** ห้องเรียบง่ายที่ใช้ได้จริงก่อนโมเดล 3D ตัวจริงจะมา */
  private buildProceduralRooms(rooms: Room[]) {
    const group = new THREE.Group();
    group.name = 'procedural-rooms';

    // ภายในห้องสร้างเป็นโครงสร้างจริง (ผนังเจาะช่อง หน้าต่าง บันได โคมระย้า ฯลฯ) ดู interiors.ts
    this.ticks = [];
    for (const room of rooms) {
      const interior = buildRoomInterior(room, rooms);
      group.add(interior);
      if (typeof interior.userData.tick === 'function') this.ticks.push(interior.userData.tick as (dt: number) => void);
    }

    // เส้นทางนำชมเรืองแสงตามลำดับโซน (ไหลไปทางที่ควรเดินต่อ)
    const journey = buildJourneyPath(rooms);
    group.add(journey.group);
    this.ticks.push(journey.tick);

    // พุ่มดอกไม้กั้นระหว่างโซน (เว้นช่องกลางให้เดินผ่าน; ชนด้วยกล่องกั้น เดินไถลเลียบได้)
    // ตอนนี้โซนกั้นด้วยผนัง + ประตูโค้งแทน (gallery.ts) จึงปิดพุ่มกั้นไว้ — เปิดกลับได้ด้วย ZONE_HEDGES = true
    if (ZONE_HEDGES) group.add(buildZoneHedges(rooms));

    this.scene.add(group);
    this.controls.colliders = [group];

    // บันไดเดินขึ้นได้ + ราวกั้น: เก็บจากวัตถุที่ interiors.ts ติดป้ายไว้
    const walkables: THREE.Object3D[] = [];
    const barriers: THREE.Box3[] = [];
    this.slideDoors = [];
    group.traverse((o) => {
      if (o.userData.slideRoomId || o.userData.backRoomId || o.userData.gameRoute) this.slideDoors.push(o);
      if (o.userData.walkable) walkables.push(o);
      if (o.userData.barrier) barriers.push(o.userData.barrier as THREE.Box3);
    });
    this.controls.walkables = walkables;
    this.controls.barriers = barriers;
  }

  private fitBoundsToRooms(rooms: Room[]) {
    if (!rooms.length) return;
    const box = new THREE.Box3();
    for (const r of rooms) {
      box.expandByPoint(
        new THREE.Vector3(r.position_x - r.size_width / 2 + 0.7, 0, r.position_z - r.size_height / 2 + 0.7)
      );
      box.expandByPoint(
        new THREE.Vector3(r.position_x + r.size_width / 2 - 0.7, 4, r.position_z + r.size_height / 2 - 0.7)
      );
    }
    this.controls.bounds = box;

    const first = rooms[0];
    this.controls.teleport(new THREE.Vector3(first.position_x, 0, first.position_z + 2));
    // โถงเพดานสูง: เริ่มจากด้านหลังห้อง เงยเล็กน้อยให้เห็นแถบชื่อและโดมตั้งแต่แรก
    if (/zone-intro/.test(first.slug)) this.controls.setView({ x: first.position_x, y: 0, z: first.position_z + 4.2, yaw: 0, pitch: 0.16 });
  }

  /** ป้ายนิทรรศการบนผนัง (ภาพติดผนัง · ป้ายริมผนัง · แผ่นจารึก · ฟรีซเส้นเวลา) — ปิดไว้เป็นค่าเริ่มต้น */
  private wallBoards = false;
  private lastHotspots: { hotspots: Hotspot[]; floor?: number } = { hotspots: [] };

  setWallBoards(visible: boolean) {
    this.wallBoards = visible;
    this.exhibitFrames.setWallVisible(visible);
    this.scene.traverse((o) => {
      if (o.userData.wallBoard) o.visible = visible;
    });
    this.setHotspots(this.lastHotspots.hotspots, this.lastHotspots.floor);
  }

  setHotspots(hotspots: Hotspot[], floorLevel?: number) {
    this.lastHotspots = { hotspots, floor: floorLevel };
    hotspots = hotspots.filter((h) => !this.exhibitFrames.isHiddenWallBoard(h.exhibit_id));
    const placed = hotspots.map((h) => {
      const p = this.exhibitFrames.placementFor(h.exhibit_id);
      if (!p) return h;
      const pos = p.center.clone().addScaledVector(p.normal, 0.15);
      return { ...h, position_x: pos.x, position_y: p.markerY, position_z: pos.z };
    });
    this.hotspots.setHotspots(placed, floorLevel);
  }

  // ---------- interaction ----------
  private toNdc(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    return this.pointer;
  }

  private slideDoors: THREE.Object3D[] = [];
  private doorRay = new THREE.Raycaster();

  /** ประตูปิดหน้าโซนที่อยู่ใต้ตัวชี้ (ต้องไม่มีผนังหรือของอื่นบัง) */
  private pickSlideDoor(ndc: THREE.Vector2): { slideRoomId?: string; backRoomId?: string; gameRoute?: string } | null {
    this.doorRay.setFromCamera(ndc, this.camera);
    const hit = this.doorRay.intersectObjects(this.slideDoors, false)[0];
    if (!hit) return null;
    const front = this.doorRay.intersectObjects(this.controls.colliders, true)[0];
    if (front && front.distance < hit.distance - 0.15) return null;
    return hit.object.userData;
  }

  private onMouseMove = (e: MouseEvent) => {
    const ndc = this.toNdc(e.clientX, e.clientY);
    const hit = this.hotspots.pick(ndc, this.camera);
    const hotspot = this.hotspots.setHovered(hit);
    const overFrame =
      !hotspot &&
      Boolean(this.pickSlideDoor(ndc) || this.exhibitFrames.pick(ndc, this.camera) || this.zoneDoors.pick(ndc, this.camera) || this.connectionLayer.pick(ndc, this.camera));
    this.renderer.domElement.style.cursor = hotspot || overFrame ? 'pointer' : 'grab';
    this.callbacks.onHotspotHover?.(hotspot);
  };

  /** จุดที่กดเมาส์ลง — ใช้แยก "คลิก" ออกจาก "ลากเพื่อหันมอง" */
  private pointerDownAt: { x: number; y: number } | null = null;
  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownAt = { x: e.clientX, y: e.clientY };
  };

  private onClick = (e: MouseEvent) => {
    // ปล่อยเมาส์หลังลากหันกล้อง ไม่ถือเป็นการคลิกเลือกชิ้นงาน/ประตู
    const down = this.pointerDownAt;
    this.pointerDownAt = null;
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const ndc = this.toNdc(e.clientX, e.clientY);
    const hit = this.hotspots.pick(ndc, this.camera);
    if (hit) return this.focusHotspot(hit.hotspot);
    const exhibitId = this.exhibitFrames.pick(ndc, this.camera);
    if (exhibitId) return this.callbacks.onFrameClick?.(exhibitId);
    const door = this.pickSlideDoor(ndc);
    if (door?.slideRoomId) return this.callbacks.onSlideDoorClick?.(door.slideRoomId);
    if (door?.gameRoute) return this.callbacks.onGameClick?.(door.gameRoute);
    const roomId = door?.backRoomId ?? this.zoneDoors.pick(ndc, this.camera) ?? this.connectionLayer.pick(ndc, this.camera);
    if (roomId) this.callbacks.onDoorClick?.(roomId);
  };

  private onTouchEnd = (e: TouchEvent) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    const ndc = this.toNdc(touch.clientX, touch.clientY);
    const hit = this.hotspots.pick(ndc, this.camera);
    if (hit) return this.focusHotspot(hit.hotspot);
    const exhibitId = this.exhibitFrames.pick(ndc, this.camera);
    if (exhibitId) return this.callbacks.onFrameClick?.(exhibitId);
    const door = this.pickSlideDoor(ndc);
    if (door?.slideRoomId) return this.callbacks.onSlideDoorClick?.(door.slideRoomId);
    if (door?.gameRoute) return this.callbacks.onGameClick?.(door.gameRoute);
    const roomId = door?.backRoomId ?? this.zoneDoors.pick(ndc, this.camera) ?? this.connectionLayer.pick(ndc, this.camera);
    if (roomId) this.callbacks.onDoorClick?.(roomId);
  };

  /** เลื่อนกล้องเข้าหาชิ้นงานแล้วเปิดแผงข้อมูล */
  focusHotspot(hotspot: Hotspot) {
    // ชิ้นงานบนบอร์ด: ยืนตรงหน้าบอร์ดพอดีให้อ่านได้ทั้งแผ่น
    const p = this.exhibitFrames.placementFor(hotspot.exhibit_id);
    if (p) {
      const spot = p.center.clone().addScaledVector(p.normal, p.viewDistance);
      this.controls.moveTo(spot, p.center, 0.9);
      this.callbacks.onHotspotClick?.(hotspot);
      return;
    }
    const target = new THREE.Vector3(hotspot.position_x, hotspot.position_y, hotspot.position_z);
    const viewingSpot = target
      .clone()
      .sub(this.camera.position)
      .setY(0)
      .normalize()
      .multiplyScalar(-2)
      .add(target);
    this.controls.moveTo(viewingSpot, target, 0.9);
    this.callbacks.onHotspotClick?.(hotspot);
  }

  /** สร้างประตูไปโซนอื่น (เรียกซ้ำได้เมื่อเปลี่ยนภาษา) */
  buildZoneDoors(rooms: Room[], labels: DoorLabels) {
    this.doorConnections = this.zoneDoors.build(rooms, labels);
    this.portalConns = portalConnections(rooms, styleOf);
    this.connectionLayer.set([...this.doorConnections, ...this.portalConns]);
  }

  /** ย้ายเข้าห้องทันที (ใช้ตอนจอมืดระหว่างเปลี่ยนโซน) หันหน้าเข้าผนังหลังของห้อง */
  enterRoom(room: Room) {
    const { spot, look } = this.entryFor(room);
    this.controls.teleport(spot);
    this.controls.moveTo(spot, look, 0.01);
  }

  teleportToRoom(room: Room) {
    const { spot, look } = this.entryFor(room);
    this.controls.moveTo(spot, look);
  }

  /**
   * จุดเข้าห้อง + ทิศที่มอง: โดยทั่วไปยืนค่อนไปทางผนังหลัง (ที่วางบอร์ดหลัก) ให้เห็นบอร์ดใหญ่ชัดตั้งแต่เข้าโซน
   * สวนดอกไม้มีสระกลางห้อง จึงยืนฝั่งใต้ของสระ มองข้ามสระไปทางป้ายดอกไม้ผนังหลัง (ไม่ยืนทับสระ)
   */
  private entryFor(room: Room): { spot: THREE.Vector3; look: THREE.Vector3 } {
    const { position_x: x, position_z: z, size_height: d } = room;
    if (/garden/.test(room.slug)) {
      return { spot: new THREE.Vector3(x, 0, z + d / 2 - 2.2), look: new THREE.Vector3(x, 1.5, z - d / 2) };
    }
    // ยืนค่อนไปทางหน้าห้อง (ห่างผนังหลังราว 7 ม.) เดินเข้าหาบอร์ดได้ไกลขึ้น ไม่ติดผนังตั้งแต่ก้าวแรก
    return { spot: new THREE.Vector3(x, 0, z + d / 3.5), look: new THREE.Vector3(x, 1.65, z - d / 2) };
  }

  /** ไฟสามดวง: สองดวงอยู่กลางห้องที่ผู้ชมอยู่ (หลังคา) อีกดวงตามตัวผู้ชม */
  private followLamps() {
    const cam = this.camera.position;
    const room = this.rooms.find((r) => Math.abs(cam.x - r.position_x) <= r.size_width / 2 && Math.abs(cam.z - r.position_z) <= r.size_height / 2);
    const y = GALLERY_HEIGHT - 0.9;
    const base = room ? new THREE.Vector3(room.position_x, 0, room.position_z) : new THREE.Vector3(cam.x, 0, cam.z);
    const floorY = 0; // ทุกชั้นพื้นอยู่ที่ y = 0 (ต่างชั้นอยู่ห่างกันตามแกน z)
    const w = room ? room.size_width : 10;
    this.roomLamps[0].position.set(base.x - w * 0.25, floorY + y, base.z);
    this.roomLamps[1].position.set(base.x + w * 0.25, floorY + y, base.z);
    this.roomLamps[2].position.set(cam.x, floorY + y, cam.z);
  }

  private detectRoom() {
    const { x, z } = this.camera.position;
    const room = this.rooms.find(
      (r) =>
        Math.abs(x - r.position_x) <= r.size_width / 2 && Math.abs(z - r.position_z) <= r.size_height / 2
    );
    const id = room?.id ?? null;
    if (id !== this.currentRoomId) {
      this.currentRoomId = id;
      this.callbacks.onRoomChange?.(id);
    }
  }

  // ---------- quality & loop ----------
  applyQuality(quality: Quality) {
    this.quality = quality;
    const s = QUALITY_SETTINGS[quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, s.pixelRatio));
    this.renderer.shadowMap.enabled = s.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.far = s.fogFar;
    this.camera.far = s.fogFar + 40;
    this.camera.updateProjectionMatrix();
  }

  private monitorFps(dt: number, elapsed: number) {
    this.fpsSamples.push(1 / Math.max(dt, 1e-4));
    if (elapsed - this.lastFpsCheck < 2) return;

    const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.fpsSamples = [];
    this.lastFpsCheck = elapsed;
    this.callbacks.onFps?.(Math.round(avg));

    // ลดคุณภาพให้อัตโนมัติหนึ่งครั้ง ถ้าเฟรมเรตต่ำจริง ๆ
    if (!this.autoQualityApplied && avg < 25 && this.quality !== 'low') {
      this.autoQualityApplied = true;
      this.applyQuality(this.quality === 'high' ? 'medium' : 'low');
    }
  }

  private animate = () => {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.elapsedTime;

    this.controls.update(dt);
    this.hotspots.update(dt, this.camera);
    for (const tick of this.ticks) tick(dt);
    const near = this.connectionLayer.update(dt, this.camera);
    if ((near?.id ?? null) !== this.nearId) {
      this.nearId = near?.id ?? null;
      this.callbacks.onNearConnection?.(near ? { id: near.id, toRoomId: near.toRoomId, kind: near.kind } : null);
    }
    this.detectRoom();
    this.monitorFps(dt, elapsed);
    this.exhibitFrames.update(this.camera, elapsed);
    this.followLamps();

    this.renderer.render(this.scene, this.camera);
  };

  start() {
    if (this.frameId === null) {
      this.clock.start();
      this.animate();
    }
  }

  stop() {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
  }

  private onResize = () => {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  dispose() {
    this.disposed = true;
    this.stop();
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('click', this.onClick);
    this.renderer.domElement.removeEventListener('touchend', this.onTouchEnd);

    this.controls.dispose();
    this.hotspots.dispose();
    this.exhibitFrames.dispose();
    this.zoneDoors.dispose();
    this.connectionLayer.dispose();

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });

    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
