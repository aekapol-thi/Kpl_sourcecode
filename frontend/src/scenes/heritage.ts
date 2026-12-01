import * as THREE from 'three';
import type { Room } from '@/types';
import { clockFaceTexture, friezeTexture, plaqueTexture } from './thaiDecor';
import type { RoomStyle } from './interiors';
import type { Slot } from './wallSlots';

/**
 * องค์ประกอบทางประวัติศาสตร์ในห้องสไตล์ arched / timber / staircase — ใช้เฉพาะข้อเท็จจริงจากบทนิทรรศการ
 * (dist/src/content/rambhai.data.json และเส้นเวลาหน้าแรก): พระราชสมภพ 2447 · อภิเษกสมรส 2461 · สถาปนาพระบรมราชินี 2468
 * · เสด็จฯ เยือนยุโรป 2476–2477 · เสด็จนิวัติประเทศไทย 2492 · เสด็จสวรรคต 2527 · ยูเนสโกประกาศยกย่อง 2568
 * แผ่นจารึกทองเหลืองสองภาษา, ฟรีซเส้นเวลาปิดทอง, นาฬิกาแขวนผนังโบราณ, พัดลมเพดานไม้
 * ส่งฟังก์ชัน tick ผ่าน group.userData.tick(dt) ให้ SceneManager เรียกทุกเฟรม (พัดลมหมุน / เข็มนาฬิกาเดินตามเวลาจริง)
 */

const FACE = 0.1;

type Tick = (dt: number) => void;

// ---------------------------------------------------------------------------
// ข้อความจารึก (พ.ศ. ตรงตามบทนิทรรศการ)

const TIMELINE: [string, string][] = [
  ['พ.ศ. 2447', 'พระราชสมภพ 20 ธันวาคม'],
  ['พ.ศ. 2461', 'อภิเษกสมรส'],
  ['พ.ศ. 2468', 'สถาปนาพระบรมราชินี'],
  ['พ.ศ. 2476', 'เสด็จฯ เยือนยุโรป'],
  ['พ.ศ. 2492', 'เสด็จนิวัติประเทศไทย'],
  ['พ.ศ. 2527', 'เสด็จสวรรคต 22 พฤษภาคม'],
  ['พ.ศ. 2568', 'ยูเนสโกประกาศยกย่อง'],
];

const FOOTER = 'เทิดพระเกียรติ · สมเด็จพระนางเจ้ารำไพพรรณี';

interface PlaqueDef {
  th: string;
  en: string;
  lines: string[];
  footer: string;
}

// เฉพาะห้องสไตล์ arched / staircase / timber (Admin เลือกได้ในหน้า "ห้องและประตู") — แกลเลอรีสมัยใหม่ไม่ใช้องค์ประกอบนี้
const PLAQUES: Record<Exclude<RoomStyle, 'gallery'>, [PlaqueDef, PlaqueDef]> = {
  arched: [
    {
      th: 'พระราชสมภพ',
      en: 'Royal Birth',
      lines: ['20 ธันวาคม พ.ศ. 2447', 'หม่อมเจ้าหญิงรำไพพรรณี', 'ครบ 120 ปี พระราชสมภพ', '20 ธันวาคม 2567'],
      footer: FOOTER,
    },
    {
      th: 'สถาปนาพระบรมราชินี',
      en: 'Investiture as Queen',
      lines: ['25 กุมภาพันธ์ พ.ศ. 2468', 'ในพระราชพิธีบรมราชาภิเษก', 'ครบ 100 ปี', '25 กุมภาพันธ์ 2569'],
      footer: FOOTER,
    },
  ],
  staircase: [
    {
      th: 'อภิเษกสมรส',
      en: 'Royal Wedding',
      lines: ['26 สิงหาคม พ.ศ. 2461', 'ณ พระราชวังบางปะอิน', 'กับเจ้าฟ้าประชาธิปกศักดิเดชน์'],
      footer: FOOTER,
    },
    {
      th: 'เสด็จฯ เยือนยุโรป',
      en: 'Royal Visit to Europe',
      lines: ['12 มกราคม พ.ศ. 2476', 'ถึง 27 สิงหาคม พ.ศ. 2477'],
      footer: FOOTER,
    },
  ],
  timber: [
    {
      th: 'สวนบ้านแก้ว',
      en: 'Suan Ban Kaeo',
      lines: ['จังหวัดจันทบุรี', 'แหล่งเกษตรกรรมและหัตถกรรม', '“เสื่อสมเด็จ”'],
      footer: FOOTER,
    },
    {
      th: 'ยูเนสโกยกย่อง',
      en: 'UNESCO Recognition',
      lines: ['13 พฤศจิกายน พ.ศ. 2568', 'ร่วมเฉลิมฉลอง', 'พ.ศ. 2569 – 2570'],
      footer: FOOTER,
    },
  ],
};

// ---------------------------------------------------------------------------

/** แผ่นจารึกไม้สัก+ทองเหลืองบนผนัง (ในพิกัดผนัง: x = แนวยาว, +z = ด้านใน) */
function plaqueMesh(def: PlaqueDef): THREE.Mesh {
  const tex = plaqueTexture(def.th, def.en, def.lines, def.footer);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.125), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.15 }));
  mesh.position.z = FACE + 0.02;
  return mesh;
}

function ceilingFan(H: number, drop: number): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0x8a6b2f, metalness: 0.7, roughness: 0.4 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.6 });
  // ก้านพัดลม (ต้องตั้ง y ที่ตัว mesh — g.add() คืนค่าเป็นกลุ่ม ไม่ใช่ mesh)
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, drop, 6), brass);
  rod.position.y = H - drop / 2;
  g.add(rod);
  const hub = new THREE.Group();
  hub.position.y = H - drop;
  hub.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 14), brass));
  const blades = new THREE.Group();
  blades.position.y = -0.09;
  const bladeGeo = new THREE.BoxGeometry(0.62, 0.014, 0.13);
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(bladeGeo, wood);
    const a = (k / 4) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
    b.rotation.y = -a;
    b.rotation.z = 0.06; // ปลายใบเอียงเล็กน้อยแบบพัดลมโบราณ
    blades.add(b);
  }
  hub.add(blades);
  g.add(hub);
  g.userData.blades = blades;
  return g;
}

function wallClock(R: number): { group: THREE.Group; tick: Tick } {
  const group = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshStandardMaterial({ map: clockFaceTexture(), roughness: 0.5 }));
  face.position.z = FACE + 0.06;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(R, 0.035, 10, 40),
    new THREE.MeshStandardMaterial({ color: 0x6b4a22, roughness: 0.5, metalness: 0.3 })
  );
  rim.position.z = FACE + 0.06;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.07, 40), new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.7 }));
  back.rotation.x = Math.PI / 2;
  back.position.z = FACE + 0.03;
  const handMat = new THREE.MeshStandardMaterial({ color: 0x1c140a, roughness: 0.4 });
  const mk = (len: number, w: number) => {
    const pivot = new THREE.Group();
    const geo = new THREE.BoxGeometry(w, len, 0.006);
    geo.translate(0, len / 2 - 0.03, 0);
    pivot.add(new THREE.Mesh(geo, handMat));
    pivot.position.z = FACE + 0.075;
    return pivot;
  };
  const hour = mk(R * 0.5, 0.025);
  const minute = mk(R * 0.76, 0.017);
  group.add(back, face, rim, hour, minute);
  const tick: Tick = () => {
    const now = new Date();
    const m = now.getMinutes() + now.getSeconds() / 60;
    minute.rotation.z = -(m / 60) * Math.PI * 2;
    hour.rotation.z = -(((now.getHours() % 12) + m / 60) / 12) * Math.PI * 2;
  };
  tick(0);
  return { group, tick };
}

interface WallPlacement {
  x: number;
  z: number;
  len: number;
  rot: number;
}

/**
 * ประกอบองค์ประกอบประวัติศาสตร์ของห้อง
 * walls: ตำแหน่งผนังแต่ละด้านในลำดับ [เหนือ, ใต้, ตะวันตก, ตะวันออก] (ใช้ร่วมกับ interiors.ts)
 */
export type SlotFor = (wall: 'north' | 'south' | 'west' | 'east', center: number, want: number, yMin: number, yMax: number, min?: number) => Slot | null;

export function buildHeritage(room: Room, style: RoomStyle, H: number, walls: WallPlacement[], slotFor?: SlotFor): THREE.Group {
  const root = new THREE.Group();
  root.name = 'heritage';
  const ticks: Tick[] = [];
  const [north, south, , east] = walls;
  const s16 = room.size_width / 16;

  const place = (obj: THREE.Object3D, w: WallPlacement, u: number, y: number) => {
    const holder = new THREE.Group();
    holder.position.set(w.x, 0, w.z);
    holder.rotation.y = w.rot;
    obj.position.x = u;
    obj.position.y = y;
    holder.add(obj);
    root.add(holder);
  };

  // แผ่นจารึกทองเหลือง 2 แผ่นบนผนังหน้า (ด้านหลังผู้ชมตอนเข้าห้อง) ระหว่างหน้าต่าง
  const [pa, pb] = PLAQUES[style === 'gallery' ? 'arched' : style];
  const uPlaque = style === 'staircase' ? 4.0 * s16 : 5.05 * s16;
  // วางเฉพาะที่ว่างที่ไม่ชนหน้าต่าง/ประตู (ถ้าที่ว่างตรงตำแหน่งนั้นไม่พอ จะเลื่อนไปที่ว่างใกล้ที่สุด หรือไม่วาง)
  for (const [def, c] of [[pa, -uPlaque], [pb, uPlaque]] as const) {
    const slot = slotFor ? slotFor('south', c, 0.9, 2.05 - 0.57, 2.05 + 0.57) : { u: c, w: 0.9 };
    if (slot) place(plaqueMesh(def), south, slot.u, 2.05);
  }

  if (style === 'staircase') {
    // ฟรีซเส้นเวลาปิดทอง: ผนังหลังได้ 4 หมุดแรก (หยุดก่อนถึงประตูชานพักด้านตะวันออก)
    // ผนังตะวันออก (เหนือบันได) ได้ 3 หมุดหลัง
    const bandH = 0.5;
    const bandY = H - 0.65; // ใต้บัวฝ้า เหนือป้ายชื่อห้องและนาฬิกา
    const mkBand = (len: number, items: [string, string][]) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(len, bandH),
        new THREE.MeshStandardMaterial({ map: friezeTexture(len, items, bandH), roughness: 0.55, metalness: 0.1 })
      );
      mesh.position.z = FACE + 0.015;
      return mesh;
    };
    const northW = 12.6 * s16;
    place(mkBand(northW, TIMELINE.slice(0, 4)), north, -north.len / 2 + 0.3 + northW / 2, bandY);
    place(mkBand(east.len - 0.6, TIMELINE.slice(4)), east, 0, bandY);

    // นาฬิกาแขวนผนังโบราณ กลางผนังหลัง เหนือป้ายชื่อห้อง (ปลายบนป้าย ≈ 3.5 ม.)
    const R = 0.36;
    const clock = wallClock(R);
    const clockSlot = slotFor ? slotFor('north', 0, R * 2 + 0.2, 3.5, 3.5 + R * 2 + 0.2) : { u: 0, w: R * 2 };
    if (clockSlot) {
      place(clock.group, north, clockSlot.u, 3.5 + 0.06 + R);
      ticks.push(clock.tick);
    }
  }

  // พัดลมเพดานไม้แบบเก่า หมุนช้า ๆ
  const drop = H > 4.5 ? 1.15 : 0.55;
  const fanSpots: [number, number][] = style === 'staircase' ? [[-0.0, 0.5]] : style === 'arched' ? [[0, 2.8], [0, -2.8]] : [[0, 0]];
  const blades: THREE.Object3D[] = [];
  fanSpots.forEach(([ox, oz], i) => {
    const fan = ceilingFan(H, drop);
    fan.position.set(room.position_x + ox * s16, 0, room.position_z + oz);
    fan.userData.speed = i % 2 ? 1.25 : 1.6;
    root.add(fan);
    blades.push(fan.userData.blades);
  });
  ticks.push((dt) => blades.forEach((b, i) => (b.rotation.y += dt * (i % 2 ? 1.25 : 1.6))));

  root.userData.tick = (dt: number) => ticks.forEach((t) => t(dt));
  return root;
}
