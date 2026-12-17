import * as THREE from 'three';

const EYE_HEIGHT = 1.65;
const WALK_SPEED = 3.2;
const SPRINT_MULTIPLIER = 2;
const DAMPING = 10;
const LOOK_SENSITIVITY = 0.0022;
const TOUCH_SENSITIVITY = 0.005;
// ก้าวขึ้น/ลงได้ครั้งละไม่เกินนี้ (บันไดขั้นละ ~0.165 ม.) สูงกว่านี้ถือเป็นกำแพง/ขอบตก
const STEP_MAX = 0.45;
// รัศมีตัวผู้ชมที่ใช้ชนราวกั้น
const BODY_RADIUS = 0.3;
// เงยขึ้น/ก้มลงได้รวมกันไม่เกิน ~50° (±25° จากแนวนอน) ส่วนการหันซ้าย-ขวายังหมุนได้อิสระ
const MAX_PITCH = THREE.MathUtils.degToRad(48); // เงยดูโดมของโถงเพดานสูงได้

/**
 * เดินสำรวจแบบมุมมองบุคคลที่หนึ่ง
 * - เดสก์ท็อป: WASD/ลูกศร + ลากเมาส์ (หรือ pointer lock)
 * - มือถือ: ลากนิ้วเพื่อมอง, virtual joystick ส่งค่ามาทาง setTouchMove()
 */
export class FirstPersonControls {
  readonly camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;

  private velocity = new THREE.Vector3();
  private direction = new THREE.Vector3();
  private keys = new Set<string>();

  private yaw = 0;
  private pitch = 0;

  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private touchMove = { x: 0, y: 0 };
  /** ปุ่มมองรอบบนแถบควบคุม: -1..1 (ซ้าย/ขวา, ลง/ขึ้น) ค้างไว้เพื่อหมุนต่อเนื่อง */
  private lookInput = { x: 0, y: 0 };
  /** หมุนดูรอบตัวอัตโนมัติ (ปุ่ม ✳) */
  autoRotate = false;
  private baseFov: number;

  /** ขอบเขตเดินได้ (กันเดินทะลุกำแพง/ตกขอบแผนที่) */
  bounds: THREE.Box3 | null = null;
  /** ตัวกั้นการชน — ตรวจแบบ ray สั้น ๆ ไปข้างหน้า */
  colliders: THREE.Object3D[] = [];

  /** พื้นที่เดินขึ้นได้ (ขั้นบันได/ชานพัก) — กล้องจะยกตามความสูงของพื้นที่ยืนอยู่ */
  walkables: THREE.Object3D[] = [];
  /** กล่องกั้นแนวราบ (ราวบันไดฯ) ตรวจเฉพาะ x,z */
  barriers: THREE.Box3[] = [];

  /** ความสูงพื้นที่ยืนอยู่ตอนนี้ (กล้องค่อย ๆ เลื่อนตามเพื่อให้ไม่กระชาก) */
  private groundY = 0;

  enabled = true;
  private transition: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    lookAt: THREE.Vector3;
    t: number;
    duration: number;
  } | null = null;

  private raycaster = new THREE.Raycaster();
  private downDir = new THREE.Vector3(0, -1, 0);
  private probe = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.baseFov = camera.fov;
    this.camera.position.y = EYE_HEIGHT;
    this.camera.rotation.order = 'YXZ';
    this.attach();
  }

  // ---------- input ----------
  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    // กัน space/ลูกศรเลื่อนหน้าเว็บระหว่างเดิน
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.dragging = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (document.pointerLockElement === this.domElement) {
      this.applyLook(e.movementX * LOOK_SENSITIVITY, e.movementY * LOOK_SENSITIVITY);
      return;
    }
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    const sensitivity = e.pointerType === 'touch' ? TOUCH_SENSITIVITY : LOOK_SENSITIVITY * 1.6;
    this.applyLook(dx * sensitivity, dy * sensitivity);
  };

  /** ลูกกลิ้งเมาส์: เลื่อนขึ้น = ซูมเข้า · เลื่อนลง = ซูมออก (ปรับมุมมองกล้อง ไม่เลื่อนหน้าเว็บ) */
  private onWheel = (e: WheelEvent) => {
    if (!this.enabled || this.transition) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; // บรรทัด/หน้า → พิกเซล
    const dy = Math.max(-300, Math.min(300, e.deltaY * unit));
    this.zoomBy(Math.exp(-dy * 0.0015));
  };

  private onPointerUp = () => {
    this.dragging = false;
  };

  private applyLook(deltaYaw: number, deltaPitch: number) {
    if (!this.enabled) return;
    this.yaw -= deltaYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch - deltaPitch, -MAX_PITCH, MAX_PITCH);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
  }

  requestPointerLock() {
    void this.domElement.requestPointerLock?.();
  }

  /** จอยสติ๊กบนมือถือ: ค่า -1..1 */
  setTouchMove(x: number, y: number) {
    this.touchMove = { x, y };
  }

  /** ปุ่มมองรอบ: ค่า -1..1 (x = หันซ้าย/ขวา, y = ก้ม/เงย) */
  setLookInput(x: number, y: number) {
    this.lookInput = { x, y };
  }

  /** ซูม: ปรับมุมมองกล้อง (factor > 0 ซูมเข้า) ภายใน 30°–ค่าเริ่มต้น */
  zoomBy(factor: number) {
    this.camera.fov = THREE.MathUtils.clamp(this.camera.fov / factor, 30, this.baseFov);
    this.camera.updateProjectionMatrix();
  }

  resetView() {
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.autoRotate = false;
  }

  // ---------- movement ----------
  /** เคลื่อนกล้องแบบนุ่มนวลไปยังจุดหมาย (ใช้ตอนวาร์ป/โฟกัสชิ้นงาน) */
  moveTo(target: THREE.Vector3, lookAt?: THREE.Vector3, duration = 1.2) {
    const ground = this.groundAt(target.x, target.z, 6, 7);
    this.groundY = ground;
    this.transition = {
      from: this.camera.position.clone(),
      to: new THREE.Vector3(target.x, ground + EYE_HEIGHT, target.z),
      lookAt: lookAt?.clone() ?? new THREE.Vector3(target.x, ground + EYE_HEIGHT, target.z - 1),
      t: 0,
      duration,
    };
  }

  /** ตำแหน่งและมุมมองปัจจุบัน — ใช้คืนตำแหน่งเดิมหลังสร้างฉากใหม่ (เช่น ตอนเปลี่ยนภาษา) */
  getView() {
    return { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z, yaw: this.yaw, pitch: this.pitch };
  }

  setView(v: { x: number; y: number; z: number; yaw: number; pitch: number }) {
    this.groundY = this.groundAt(v.x, v.z, 6, 7);
    this.camera.position.set(v.x, this.groundY + EYE_HEIGHT, v.z);
    this.velocity.set(0, 0, 0);
    this.transition = null;
    this.yaw = v.yaw;
    this.pitch = v.pitch;
    this.camera.rotation.set(v.pitch, v.yaw, 0);
  }

  teleport(target: THREE.Vector3) {
    this.groundY = this.groundAt(target.x, target.z, 6, 7);
    this.camera.position.set(target.x, this.groundY + EYE_HEIGHT, target.z);
    this.velocity.set(0, 0, 0);
    this.transition = null;
  }

  get isTransitioning() {
    return this.transition !== null;
  }

  /**
   * ความสูงพื้นที่จุด (x,z): ยิง ray ลงจากเหนือ refY ขึ้นไป `up` ลงไปไกล `down`
   * ไม่เจอพื้นพิเศษ (บันได) ถือว่าเป็นพื้นห้องที่ y=0
   */
  private groundAt(x: number, z: number, up = STEP_MAX, down = 0.7): number {
    if (!this.walkables.length) return 0;
    this.probe.set(x, this.groundY + up, z);
    this.raycaster.set(this.probe, this.downDir);
    this.raycaster.far = up + down;
    const hit = this.raycaster.intersectObjects(this.walkables, true)[0];
    return hit ? Math.max(0, hit.point.y) : 0;
  }

  private insideBarrier(x: number, z: number): boolean {
    for (const b of this.barriers) {
      if (x > b.min.x - BODY_RADIUS && x < b.max.x + BODY_RADIUS && z > b.min.z - BODY_RADIUS && z < b.max.z + BODY_RADIUS) return true;
    }
    return false;
  }

  /** ก้าวไปจุดใหม่ได้ไหม: ขั้นต้องไม่สูง/ต่ำเกิน STEP_MAX และไม่ชนราวกั้น */
  private canStep(x: number, z: number): boolean {
    const g = this.groundAt(x, z);
    if (g > this.groundY + STEP_MAX || g < this.groundY - STEP_MAX) return false;
    const p = this.camera.position;
    return !this.insideBarrier(x, z) || this.insideBarrier(p.x, p.z);
  }

  private blocked(delta: THREE.Vector3): boolean {
    if (!this.colliders.length) return false;
    const dir = delta.clone().setY(0);
    if (dir.lengthSq() < 1e-8) return false;
    dir.normalize();
    this.raycaster.set(this.camera.position, dir);
    this.raycaster.far = 0.6;
    this.raycaster.camera = this.camera; // Sprite ใดๆ ในฉากตรวจ raycast ได้โดยไม่ error
    // ชนเฉพาะผิวของ Mesh จริง — กลีบดอกไม้ลอย (Points) / ป้าย Sprite เป็นแค่เอฟเฟกต์ ไม่ใช่สิ่งกีดขวาง
    // (Raycaster ตรวจ Points ด้วยรัศมี 1 ม. จึงเคยทำให้เดินติดอากาศเปล่าในห้องต้อนรับกับสวน)
    return this.raycaster.intersectObjects(this.colliders, true).some((h) => {
      if ((h.object as THREE.Mesh).isMesh !== true) return false;
      for (let o: THREE.Object3D | null = h.object; o; o = o.parent) if (!o.visible) return false; // ป้ายที่ซ่อนอยู่ไม่กีดขวาง
      return true;
    });
  }

  update(dt: number) {
    if (this.transition) {
      const tr = this.transition;
      tr.t = Math.min(1, tr.t + dt / tr.duration);
      const eased = tr.t < 0.5 ? 2 * tr.t * tr.t : 1 - (-2 * tr.t + 2) ** 2 / 2; // easeInOutQuad
      this.camera.position.lerpVectors(tr.from, tr.to, eased);
      if (tr.t >= 1) {
        this.camera.lookAt(tr.lookAt);
        this.yaw = this.camera.rotation.y;
        this.pitch = THREE.MathUtils.clamp(this.camera.rotation.x, -MAX_PITCH, MAX_PITCH);
        this.transition = null;
      }
      return;
    }

    if (!this.enabled) return;

    // มองรอบด้วยปุ่ม / หมุนอัตโนมัติ
    // Q / E หมุนซ้าย / ขวา (เดินไปทางที่หันอยู่ได้โดยไม่ต้องลากเมาส์)
    const spin = this.lookInput.x + (this.autoRotate ? -0.25 : 0) + Number(this.keys.has('KeyQ')) - Number(this.keys.has('KeyE'));
    if (spin || this.lookInput.y) this.applyLook(-spin * 1.4 * dt, -this.lookInput.y * 1.0 * dt);

    const forward =
      Number(this.keys.has('KeyW') || this.keys.has('ArrowUp')) -
      Number(this.keys.has('KeyS') || this.keys.has('ArrowDown')) -
      this.touchMove.y;
    const strafe =
      Number(this.keys.has('KeyD') || this.keys.has('ArrowRight')) -
      Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft')) +
      this.touchMove.x;

    const speed = WALK_SPEED * (this.keys.has('ShiftLeft') ? SPRINT_MULTIPLIER : 1);

    this.direction.set(strafe, 0, -forward);
    if (this.direction.lengthSq() > 1) this.direction.normalize();
    this.direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);

    // damping ทำให้หยุดนุ่ม ๆ แทนที่จะหยุดกึก
    this.velocity.lerp(this.direction.multiplyScalar(speed), Math.min(1, DAMPING * dt));

    const delta = this.velocity.clone().multiplyScalar(dt);
    // ชนผนัง/บอร์ดตรง ๆ: ไถลไปตามแกนที่ยังโล่ง (เดินเลียบผนังได้ ไม่ติดแน่นอยู่กับที่)
    if (delta.lengthSq() > 1e-9 && this.blocked(delta)) {
      const okX = Math.abs(delta.x) > 1e-6 && !this.blocked(new THREE.Vector3(delta.x, 0, 0));
      const okZ = Math.abs(delta.z) > 1e-6 && !this.blocked(new THREE.Vector3(0, 0, delta.z));
      if (okX && (!okZ || Math.abs(delta.x) >= Math.abs(delta.z))) delta.z = 0;
      else if (okZ) delta.x = 0;
      else delta.set(0, 0, 0);
    }
    if (delta.lengthSq() > 1e-9) {
      const p = this.camera.position;
      // ลองเดินเต็มทาง ถ้าไม่ได้ลองไถลไปตามแกน x หรือ z (เดินเลียบราว/ขอบบันไดได้)
      if (this.canStep(p.x + delta.x, p.z + delta.z)) {
        p.x += delta.x;
        p.z += delta.z;
      } else if (Math.abs(delta.x) > 1e-6 && this.canStep(p.x + delta.x, p.z)) {
        p.x += delta.x;
      } else if (Math.abs(delta.z) > 1e-6 && this.canStep(p.x, p.z + delta.z)) {
        p.z += delta.z;
      }
      this.groundY = this.groundAt(p.x, p.z);
    }

    // กล้องยกตามพื้นอย่างนุ่มนวล (ขึ้น/ลงบันไดไม่กระชาก)
    const targetY = this.groundY + EYE_HEIGHT;
    const dy = targetY - this.camera.position.y;
    this.camera.position.y = Math.abs(dy) < 0.002 ? targetY : this.camera.position.y + dy * Math.min(1, 14 * dt);

    if (this.bounds) {
      this.camera.position.x = THREE.MathUtils.clamp(
        this.camera.position.x,
        this.bounds.min.x,
        this.bounds.max.x
      );
      this.camera.position.z = THREE.MathUtils.clamp(
        this.camera.position.z,
        this.bounds.min.z,
        this.bounds.max.z
      );
    }
  }
}
