import * as THREE from 'three';
import type { Room } from '@/types';
import { withBase } from '@/utils/base';
import { sceneLang, tx } from './sceneText';

/**
 * ตกแต่งภายในห้องนิทรรศการโซน 1 / 2 ให้สวยและ "มองเห็นจากห้องหลักผ่านซุ้มประตู":
 *  · ผนังไกลสุด (ตรงข้ามประตู): ภาพพระฉายาลักษณ์ในกรอบทองกลางผนัง + ชื่อนิทรรศการ + ภาพประกอบสองข้าง
 *  · ป้ายผ้าแขวน (บอร์ดนิทรรศการ) ขนาบข้าง · ผนังด้านข้างมีแถวกรอบภาพ
 *  · พรมทางเดินจากประตูสู่ผนังไกล · แจกันดอกไม้บนแท่น · แสงนวลหลังภาพ
 * ทั้งหมดอยู่ชิดผนัง/พื้น ไม่ขวางทางเดิน
 */

interface Theme {
  side: 1 | -1; // ผนังไกลสุดจากห้องหลัก: -1 = ตะวันตก (โซน 1) · +1 = ตะวันออก (โซน 2)
  title: Record<'th' | 'en' | 'zh', string>;
  sub: Record<'th' | 'en' | 'zh', string>;
  hero: string;
  pair: [string, string];
  boards: [number, number];
  walls: string[]; // 6 ภาพ: ผนังเหนือ 3 · ผนังใต้ 3
  petals: number[];
}

const THEMES: Array<[RegExp, Theme]> = [
  [
    /zone-1/,
    {
      side: -1,
      title: { th: '100 ปี สถาปนาบรมราชินี', en: '100th Anniversary of the Investiture', zh: '册封王后100周年' },
      sub: { th: 'สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี', en: 'Her Majesty Queen Rambhai Barni', zh: '兰派帕妮王后' },
      hero: 'p1-23',
      pair: ['p1-01', 'p1-13'],
      boards: [1, 2],
      walls: ['p1-04', 'p1-09', 'p1-14', 'p1-19', 'p1-31', 'p1-38'],
      petals: [0xf29ab8, 0xf7c1d4, 0xffffff, 0xd9558a],
    },
  ],
  [
    /zone-2/,
    {
      side: 1,
      title: { th: '100 ปี พระราชกรณียกิจ', en: '100 Years of Royal Contributions', zh: '王室事业100年' },
      sub: { th: 'การศึกษา · การพัฒนาสังคม · ความเสมอภาคทางเพศ', en: 'Education · Social Development · Gender Equality', zh: '教育 · 社会发展 · 性别平等' },
      hero: 'p2-56',
      pair: ['p2-50', 'p2-46'],
      boards: [5, 6],
      walls: ['p2-47', 'p2-49', 'p2-51', 'p2-53', 'p2-55', 'p2-57'],
      petals: [0x9b7bd4, 0xc9b2ee, 0xffffff, 0xe27aa8],
    },
  ],
];

const FONT = '"KPL Serif", "Noto Serif Thai", "Bai Jamjuree", "Noto Sans Thai", "Microsoft YaHei", serif';

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const paint = () => draw(c.getContext('2d')!, w, h);
  paint();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  // ฟอนต์เว็บโหลดเสร็จทีหลัง → วาดใหม่
  void document.fonts?.ready.then(() => {
    c.getContext('2d')!.clearRect(0, 0, w, h);
    paint();
    t.needsUpdate = true;
  });
  return t;
}

export function buildZoneDecor(room: Room, H: number): THREE.Group | null {
  const theme = THEMES.find(([re]) => re.test(room.slug))?.[1];
  if (!theme) return null;
  const root = new THREE.Group();
  root.name = 'zone-decor';
  const { position_x: cx, position_z: cz, size_width: w, size_height: d } = room;
  const loader = new THREE.TextureLoader();
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4a850, roughness: 0.32, metalness: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: 0xfdf8f2, roughness: 0.8 });

  /** กรอบภาพ: ขอบทอง + กระดาษขาว + ภาพ (ย่อให้พอดีกรอบตามสัดส่วนจริง) */
  const framed = (file: string, maxW: number, maxH: number) => {
    const g = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.05), gold);
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), white);
    mat.position.z = 0.027;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xe9ded2, toneMapped: false }));
    pic.position.z = 0.03;
    g.add(back, mat, pic);
    const size = (pw: number, ph: number) => {
      pic.scale.set(pw, ph, 1);
      mat.scale.set(pw + 0.1, ph + 0.1, 1);
      back.scale.set(pw + 0.18, ph + 0.18, 1);
    };
    size(maxW * 0.75, maxH);
    loader.load(withBase(`/images/slides/${file}.webp`), (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      const a = t.image.width / t.image.height;
      size(Math.min(maxW, maxH * a), Math.min(maxH, maxW / a));
      const m = pic.material as THREE.MeshBasicMaterial;
      m.map = t;
      m.color.set(0xffffff);
      m.needsUpdate = true;
    });
    return g;
  };

  // ---------- ผนังไกลสุด (ฉากเด่นที่เห็นจากห้องหลัก) ----------
  const feature = new THREE.Group();
  feature.position.set(cx + theme.side * (w / 2 - 0.16), 0, cz);
  feature.rotation.y = theme.side === -1 ? Math.PI / 2 : -Math.PI / 2;
  root.add(feature);

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(Math.min(12.5, d - 2), H - 1.35),
    new THREE.MeshBasicMaterial({
      toneMapped: false,
      map: canvasTex(2048, 512, (ctx, W, Hh) => {
        const bg = ctx.createLinearGradient(0, 0, 0, Hh);
        bg.addColorStop(0, '#fdeef3');
        bg.addColorStop(1, '#f2bfd2');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, Hh);
        const glow = ctx.createRadialGradient(W / 2, Hh * 0.45, 20, W / 2, Hh * 0.45, 520);
        glow.addColorStop(0, 'rgba(255,255,255,0.95)');
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, W, Hh);
        // ดอกไม้โปรยสองข้าง
        for (let i = 0; i < 150; i++) {
          const left = i % 2 === 0;
          const x = (left ? 0 : W) + (left ? 1 : -1) * Math.pow((i * 0.618) % 1, 1.6) * W * 0.3;
          const y = ((i * 0.377) % 1) * Hh;
          const r = 10 + ((i * 7) % 22);
          ctx.fillStyle = `rgba(214,85,138,${0.08 + ((i * 3) % 10) / 70})`;
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2 + i;
            ctx.beginPath();
            ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.28, a, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.strokeStyle = '#c9a050';
        ctx.lineWidth = 8;
        ctx.strokeRect(14, 14, W - 28, Hh - 28);
      }),
    })
  );
  backdrop.position.set(0, 1.25 + (H - 1.35) / 2, 0);
  feature.add(backdrop);

  const hero = framed(theme.hero, 2.5, 1.75);
  hero.position.set(0, 2.35, 0.06);
  feature.add(hero);
  theme.pair.forEach((file, i) => {
    const f = framed(file, 1.5, 1.35);
    f.position.set(i === 0 ? -2.35 : 2.35, 2.22, 0.06);
    f.rotation.z = i === 0 ? 0.05 : -0.05;
    feature.add(f);
  });

  const titleTex = canvasTex(1536, 220, (ctx, W) => {
    ctx.textAlign = 'center';
    const fit = (text: string, size: number, weight: number) => {
      do {
        ctx.font = `${weight} ${size}px ${FONT}`;
        size -= 3;
      } while (ctx.measureText(text).width > W - 60 && size > 24);
    };
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#7d1d49';
    fit(tx(theme.title), 104, 800);
    ctx.fillText(tx(theme.title), W / 2, 112);
    ctx.fillStyle = '#9c3a68';
    fit(tx(theme.sub), 54, 700);
    ctx.fillText(tx(theme.sub), W / 2, 190);
  });
  const title = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.77), new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthWrite: false, toneMapped: false }));
  title.position.set(0, Math.min(H - 0.45, 3.72), 0.1);
  feature.add(title);

  // ป้ายผ้าแขวน = บอร์ดนิทรรศการ (ตามภาษา)
  const lang = sceneLang() === 'th' ? 'th' : 'en';
  theme.boards.forEach((n, i) => {
    const b = framed(`board-${lang}-${String(n).padStart(2, '0')}`, 1.6, 2.3);
    b.position.set(i === 0 ? -4.55 : 4.55, 2.45, 0.08);
    feature.add(b);
  });

  // ---------- ผนังด้านข้าง: แถวกรอบภาพ ----------
  theme.walls.forEach((file, i) => {
    const north = i < 3;
    const f = framed(file, 1.7, 1.3);
    f.position.set(cx + ((i % 3) - 1) * (w * 0.29), 2.25, cz + (north ? -1 : 1) * (d / 2 - 0.16));
    f.rotation.y = north ? 0 : Math.PI;
    root.add(f);
  });

  // ---------- พรมทางเดินจากประตูสู่ผนังไกล ----------
  const runnerTex = canvasTex(1024, 256, (ctx, W, Hh) => {
    ctx.fillStyle = '#8a2250';
    ctx.fillRect(0, 0, W, Hh);
    ctx.strokeStyle = '#f0cf85';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, W - 28, Hh - 28);
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, W - 64, Hh - 64);
    ctx.fillStyle = 'rgba(240,207,133,0.55)';
    for (let x = 90; x < W - 60; x += 105) {
      ctx.save();
      ctx.translate(x, Hh / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-19, -19, 38, 38);
      ctx.restore();
    }
  });
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.4, 2.2), new THREE.MeshStandardMaterial({ map: runnerTex, roughness: 0.95 }));
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(cx, 0.018, cz);
  root.add(runner);

  // ---------- แจกันดอกไม้บนแท่น สองข้างฉากเด่น ----------
  const bloomGeo = new THREE.IcosahedronGeometry(0.07, 0);
  [-1, 1].forEach((s) => {
    const urn = new THREE.Group();
    urn.position.set(cx + theme.side * (w / 2 - 0.85), 0, cz + s * 2.0);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.8, 0.55), white);
    plinth.position.y = 0.4;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.62), gold);
    trim.position.y = 0.82;
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.11, 0.34, 20), gold);
    vase.position.y = 1.02;
    urn.add(plinth, trim, vase);
    const count = 110;
    const blooms = new THREE.InstancedMesh(bloomGeo, new THREE.MeshStandardMaterial({ roughness: 0.7 }), count);
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const a = i * 2.399963;
      const k = (i + 0.5) / count;
      const phi = Math.acos(1 - k * 1.25);
      const r = 0.36 + ((i * 13) % 10) / 100;
      m.makeScale(1, 0.75, 1);
      m.setPosition(Math.cos(a) * Math.sin(phi) * r, 1.3 + Math.cos(phi) * r * 0.85, Math.sin(a) * Math.sin(phi) * r);
      blooms.setMatrixAt(i, m);
      blooms.setColorAt(i, color.setHex(theme.petals[i % theme.petals.length]));
    }
    urn.add(blooms);
    root.add(urn);
  });

  // แสงอุ่นหน้าฉากเด่น
  const lamp = new THREE.PointLight(0xffe2ec, 9, 9, 2);
  lamp.position.set(cx + theme.side * (w / 2 - 2), H - 0.8, cz);
  root.add(lamp);

  return root;
}
