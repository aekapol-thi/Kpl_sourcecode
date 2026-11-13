import * as THREE from 'three';
import type { Hotspot } from '@/types';

const RING_TEXTURE_SIZE = 128;
/** ระยะ (เมตร) ที่หมุดเริ่มปรากฏเต็มที่ / จางหายจนมองไม่เห็น */
const SHOW_NEAR = 3.8;
const SHOW_FAR = 6.2;

function makeMarkerTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = RING_TEXTURE_SIZE;
  const ctx = canvas.getContext('2d')!;
  const c = RING_TEXTURE_SIZE / 2;

  const glow = ctx.createRadialGradient(c, c, 4, c, c, c);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  glow.addColorStop(0.45, 'rgba(255, 184, 60, 0.55)');
  glow.addColorStop(1, 'rgba(255, 184, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, RING_TEXTURE_SIZE, RING_TEXTURE_SIZE);

  ctx.beginPath();
  ctx.arc(c, c, c * 0.42, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface HotspotHit {
  hotspot: Hotspot;
  sprite: THREE.Sprite;
}

/**
 * จุดโต้ตอบเรืองแสงในฉาก — ใช้ Sprite (billboard) จึงหันเข้าหากล้องเสมอ
 * และแชร์ material/texture ชุดเดียวเพื่อลด draw call
 */
export class HotspotLayer {
  readonly group = new THREE.Group();
  private texture = makeMarkerTexture();
  private sprites = new Map<string, THREE.Sprite>();
  private hotspots = new Map<string, Hotspot>();
  private hovered: THREE.Sprite | null = null;
  private raycaster = new THREE.Raycaster();
  private clock = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'hotspots';
    scene.add(this.group);
  }

  setHotspots(hotspots: Hotspot[], floorLevel?: number) {
    this.clear();
    for (const h of hotspots) {
      if (floorLevel !== undefined && h.floor_level !== undefined && h.floor_level !== floorLevel) {
        continue;
      }
      const material = new THREE.SpriteMaterial({
        map: this.texture,
        transparent: true,
        depthWrite: false,
        depthTest: false, // ให้มองเห็นทะลุชิ้นงานเล็กน้อย — หาจุดเจอง่ายขึ้น
      });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(h.position_x, h.position_y, h.position_z);
      sprite.scale.setScalar(0.5);
      sprite.userData.hotspotId = h.id;
      sprite.renderOrder = 999;
      this.group.add(sprite);
      this.sprites.set(h.id, sprite);
      this.hotspots.set(h.id, h);
    }
  }

  /** ชีพจรเบา ๆ ให้สังเกตเห็นได้ง่าย */
  update(dt: number, camera: THREE.Camera) {
    this.clock += dt;
    const pulse = 1 + Math.sin(this.clock * 2.2) * 0.08;
    for (const sprite of this.sprites.values()) {
      const distance = camera.position.distanceTo(sprite.position);
      // แสดงหมุดเฉพาะตอนอยู่ใกล้ภาพ (วัดบนพื้นราบ) แล้วค่อย ๆ จางหายเมื่อเดินห่างออกไป
      const flat = Math.hypot(camera.position.x - sprite.position.x, camera.position.z - sprite.position.z);
      const near = THREE.MathUtils.clamp((SHOW_FAR - flat) / (SHOW_FAR - SHOW_NEAR), 0, 1);
      const isHovered = sprite === this.hovered;
      sprite.visible = near > 0.02 || isHovered;
      if (!sprite.visible) continue;
      // ไกลออกไปให้ใหญ่ขึ้นเล็กน้อย เพื่อให้ยังกดโดนบนจอ
      const scale = THREE.MathUtils.clamp(0.35 + distance * 0.045, 0.35, 1.4);
      sprite.scale.setScalar(scale * pulse * (isHovered ? 1.35 : 1));
      (sprite.material as THREE.SpriteMaterial).opacity = isHovered ? 1 : 0.85 * near;
    }
  }

  /** ndc = พิกัดเมาส์/นิ้วในระบบ -1..1 */
  pick(ndc: THREE.Vector2, camera: THREE.Camera): HotspotHit | null {
    this.raycaster.setFromCamera(ndc, camera);
    // เฉพาะหมุดที่มองเห็นอยู่ (Raycaster ไม่สนใจ visible เอง)
    const hits = this.raycaster.intersectObjects(
      [...this.sprites.values()].filter((sp) => sp.visible),
      false
    );
    const sprite = hits[0]?.object as THREE.Sprite | undefined;
    if (!sprite) return null;
    const hotspot = this.hotspots.get(sprite.userData.hotspotId as string);
    return hotspot ? { hotspot, sprite } : null;
  }

  setHovered(hit: HotspotHit | null) {
    this.hovered = hit?.sprite ?? null;
    return hit?.hotspot ?? null;
  }

  positionOf(hotspotId: string): THREE.Vector3 | null {
    return this.sprites.get(hotspotId)?.position.clone() ?? null;
  }

  clear() {
    for (const sprite of this.sprites.values()) {
      sprite.material.dispose();
      this.group.remove(sprite);
    }
    this.sprites.clear();
    this.hotspots.clear();
    this.hovered = null;
  }

  dispose() {
    this.clear();
    this.texture.dispose();
    this.group.removeFromParent();
  }
}
