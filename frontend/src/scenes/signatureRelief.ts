import * as THREE from 'three';
import { withBase } from '@/utils/base';

/**
 * ลายพระหัตถ์ (ลายพระนาม) สมเด็จพระนางเจ้ารำไพพรรณี — ทองนูนติดผนัง
 * อ่านเส้นจาก PNG โปร่งใส (alpha = เส้นหมึก) แล้วสร้างเป็นนูนต่ำในเบราว์เซอร์:
 *  - ทำ height map จาก alpha ที่เบลอ → normal map (แสงในฉากตกกระทบเป็นสันนูนจริง)
 *  - อบเงาแสงคงที่ (ไฮไลต์ซ้ายบน เงาขวาล่าง) ลงในสีทอง ให้อ่านเป็นนูนแม้แสงน้อย
 *  - เงาตกกระทบบนผนังเป็นแผ่นแยกด้านหลังเล็กน้อย
 */
export const SIGNATURE_URL = withBase('/models/statue/signature.png');

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = url;
  });
}

function blurAlpha(src: HTMLImageElement, w: number, h: number, blur: number): Float32Array {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.filter = blur > 0 ? `blur(${blur}px)` : 'none';
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = d[i * 4 + 3] / 255;
  return out;
}

interface Built {
  color: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  shadow: THREE.CanvasTexture;
  aspect: number;
}

async function buildTextures(): Promise<Built> {
  const img = await loadImage(SIGNATURE_URL);
  const W = 1024;
  const H = Math.round((W * img.height) / img.width);
  const sharp = blurAlpha(img, W, H, 0);
  const hgt = blurAlpha(img, W, H, 3.2); // ความโค้งมนของสันนูน

  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  };
  const colorC = mk();
  const normalC = mk();
  const cctx = colorC.getContext('2d')!;
  const nctx = normalC.getContext('2d')!;
  const col = cctx.createImageData(W, H);
  const nor = nctx.createImageData(W, H);

  // แสงอบคงที่: มาจากซ้ายบน-หน้า
  const L = new THREE.Vector3(-0.55, 0.6, 0.6).normalize();
  const n = new THREE.Vector3();
  const strength = 5.5;
  const at = (x: number, y: number) => hgt[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      n.set(-dx, dy, 1).normalize(); // y ของภาพชี้ลง → กลับทิศ
      const p = i * 4;
      nor.data[p] = (n.x * 0.5 + 0.5) * 255;
      nor.data[p + 1] = (n.y * 0.5 + 0.5) * 255;
      nor.data[p + 2] = (n.z * 0.5 + 0.5) * 255;
      nor.data[p + 3] = 255;

      const diff = Math.max(0, n.dot(L));
      const spec = Math.pow(Math.max(0, n.z * 0.35 + diff * 0.65), 18);
      // ทองไล่เฉด: เงาทองแดงเข้ม → ทอง → ไฮไลต์ครีม
      const t = Math.min(1, 0.32 + diff * 0.78);
      const r = 120 + 128 * t + 40 * spec;
      const g = 78 + 118 * t + 50 * spec;
      const b = 22 + 52 * t + 70 * spec;
      col.data[p] = Math.min(255, r);
      col.data[p + 1] = Math.min(255, g);
      col.data[p + 2] = Math.min(255, b);
      col.data[p + 3] = Math.min(255, sharp[i] * 255 * 1.15);
    }
  }
  cctx.putImageData(col, 0, 0);
  nctx.putImageData(nor, 0, 0);

  // เงาตกบนผนัง (alpha เบลอ เลื่อนลงขวา)
  const shadowC = mk();
  const sctx = shadowC.getContext('2d')!;
  sctx.filter = 'blur(6px)';
  sctx.globalAlpha = 0.75;
  sctx.drawImage(img, 9, 12, W, H);

  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { color: tex(colorC, true), normal: tex(normalC, false), shadow: tex(shadowC, false), aspect: W / H };
}

let cache: Promise<Built> | null = null;

/**
 * กลุ่มลายพระหัตถ์ทองนูน กว้าง `width` ม. วางที่จุดศูนย์กลาง (0,0,0) หันหน้า +z
 * — สร้างแผ่นทันที แล้วใส่ texture เมื่อโหลดเสร็จ
 */
export function buildSignatureRelief(width: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'royal-signature';
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1a0d14, transparent: true, opacity: 0, depthWrite: false });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.35,
    transparent: true,
    alphaTest: 0.08,
    opacity: 0,
    emissive: 0xffffff,
    emissiveIntensity: 0.38,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
  const gold = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), goldMat);
  shadow.position.z = 0.002;
  gold.position.z = 0.012;
  shadow.raycast = () => {};
  gold.raycast = () => {};
  g.add(shadow, gold);

  cache ??= buildTextures();
  cache
    .then((b) => {
      const h = width / b.aspect;
      shadow.scale.set(width, h, 1);
      gold.scale.set(width, h, 1);
      shadowMat.alphaMap = null;
      shadowMat.map = b.shadow;
      shadowMat.opacity = 1;
      goldMat.map = b.color;
      goldMat.emissiveMap = b.color;
      goldMat.normalMap = b.normal;
      goldMat.normalScale.set(1.2, 1.2);
      goldMat.opacity = 1;
      shadowMat.needsUpdate = true;
      goldMat.needsUpdate = true;
    })
    .catch(() => g.removeFromParent());
  return g;
}
