import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FLOORS, OUTLINE, type L3, type PlanDoor, type PlanFloor, type PlanSpace } from '@/data/buildingPlan';
import type { Exhibit, Room } from '@/types';

interface Props {
  floor: number;
  /** ผังของแต่ละชั้น (ไม่ระบุ = ผังตัวอย่างในไฟล์ buildingPlan.ts) */
  floors?: PlanFloor[];
  rooms: Room[];
  exhibits: Exhibit[];
  currentRoomId: string | null;
  camera?: { x: number; z: number; yaw: number };
  /** กดโซนจัดแสดง */
  onSelectRoom: (room: Room) => void;
  /** กดหมุดบอร์ด */
  onSelectExhibit?: (exhibitId: string) => void;
}

const lang = (l: L3, code: string) => (l as Record<string, string>)[code.split('-')[0]] ?? l.th;

/** เส้นโค้งการเปิดบานประตู + ช่องเปิดผนัง */
function doorGeometry(d: PlanDoor) {
  const side = d.side ?? 1;
  const hinge = d.hinge ?? 'start';
  const gap = d.o === 'h' ? { x1: d.x, y1: d.y, x2: d.x + d.w, y2: d.y } : { x1: d.x, y1: d.y, x2: d.x, y2: d.y + d.w };
  if (d.open) return { gap, leaf: null as null | { line: string; arc: string } };

  let line = '';
  let arc = '';
  const w = d.w;
  if (d.o === 'h') {
    if (hinge === 'start') {
      line = `M${d.x} ${d.y} L${d.x} ${d.y + side * w}`;
      arc = `M${d.x + w} ${d.y} A${w} ${w} 0 0 ${side === 1 ? 1 : 0} ${d.x} ${d.y + side * w}`;
    } else {
      line = `M${d.x + w} ${d.y} L${d.x + w} ${d.y + side * w}`;
      arc = `M${d.x} ${d.y} A${w} ${w} 0 0 ${side === 1 ? 0 : 1} ${d.x + w} ${d.y + side * w}`;
    }
  } else if (hinge === 'start') {
    line = `M${d.x} ${d.y} L${d.x + side * w} ${d.y}`;
    arc = `M${d.x} ${d.y + w} A${w} ${w} 0 0 ${side === 1 ? 0 : 1} ${d.x + side * w} ${d.y}`;
  } else {
    line = `M${d.x} ${d.y + w} L${d.x + side * w} ${d.y + w}`;
    arc = `M${d.x} ${d.y} A${w} ${w} 0 0 ${side === 1 ? 1 : 0} ${d.x + side * w} ${d.y + w}`;
  }
  return { gap, leaf: { line, arc } };
}

const KIND_CLASS: Record<PlanSpace['kind'], string> = {
  hall: 'bp-space bp-hall',
  office: 'bp-space bp-office',
  veranda: 'bp-space bp-veranda',
  porch: 'bp-space bp-porch',
  timber: 'bp-space bp-timber',
  service: 'bp-space bp-service',
  stair: 'bp-space bp-office',
};

/**
 * ผังภายในอาคารแบบ 2 มิติ (SVG) แยกชั้น — โซนจัดแสดงกดเดินไปได้ มีตำแหน่งผู้ชมพร้อมทิศที่หัน และหมุดบอร์ดทุกชิ้น
 * โซนในผังผูกกับห้องในระบบด้วย slug ดู data/buildingPlan.ts
 */
export function BuildingPlan({ floor, floors, rooms, exhibits, currentRoomId, camera, onSelectRoom, onSelectExhibit }: Props) {
  const { i18n, t } = useTranslation();
  const [hover, setHover] = useState<string | null>(null);
  const all = floors ?? FLOORS;
  const plan = all.find((f) => f.level === floor) ?? all[0];
  const L = (l: L3) => lang(l, i18n.language ?? 'th');

  const roomBySlug = useMemo(() => new Map(rooms.map((r) => [r.slug, r])), [rooms]);
  const zoneOf = (s: PlanSpace) => (s.zone ? roomBySlug.get(s.zone) : undefined);
  const exhibitsByRoom = useMemo(() => {
    const m = new Map<string, Exhibit[]>();
    for (const e of exhibits) m.set(e.room_id, [...(m.get(e.room_id) ?? []), e]);
    return m;
  }, [exhibits]);

  /** พิกัดโลก 3D ของห้อง → พิกัดบนผัง (ยืด/ย่อให้พอดีกรอบโซน) */
  const toPlan = (space: PlanSpace, room: Room, x: number, z: number) => ({
    x: space.x + ((x - (room.position_x - room.size_width / 2)) / room.size_width) * space.w,
    y: space.y + ((z - (room.position_z - room.size_height / 2)) / room.size_height) * space.h,
  });

  const interactive = plan.spaces.filter((s) => zoneOf(s));
  const current = interactive.find((s) => zoneOf(s)?.id === currentRoomId);
  const player =
    camera && current ? { ...toPlan(current, zoneOf(current)!, camera.x, camera.z), yaw: camera.yaw } : null;
  const hoverSpace = hover ? plan.spaces.find((s) => s.id === hover) : null;

  return (
    <svg className="bp" viewBox="0 0 100 56" role="img" aria-label={t('plan.title')}>
      <defs>
        <pattern id="bp-tile" width="2.4" height="2.4" patternUnits="userSpaceOnUse">
          <rect width="2.4" height="2.4" fill="#f1e7ed" />
          <path d="M0 0H2.4V2.4" fill="none" stroke="#ddd5c3" strokeWidth="0.12" />
        </pattern>
        <pattern id="bp-wood" width="4" height="1.5" patternUnits="userSpaceOnUse">
          <rect width="4" height="1.5" fill="#ebc4d0" />
          <path d="M0 1.5H4" stroke="#cb6483" strokeWidth="0.14" />
          <path d="M1.3 0V1.5" stroke="#db94a9" strokeWidth="0.1" />
        </pattern>
        <pattern id="bp-hatch" width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.2" height="1.2" fill="#e4d5de" />
          <path d="M0 0V1.2" stroke="#c9bfa8" strokeWidth="0.18" />
        </pattern>
        <radialGradient id="bp-glow">
          <stop offset="0" stopColor="#f1b5c7" stopOpacity="0.9" />
          <stop offset="1" stopColor="#f1b5c7" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* พื้นที่ว่างรอบอาคาร */}
      <rect x="1" y="1" width="98" height="54" rx="1.5" className="bp-paper" />
      <path d="M0 12H100M0 24H100M0 36H100M0 48H100M12 0V56M24 0V56M36 0V56M48 0V56M60 0V56M72 0V56M84 0V56" className="bp-grid" />

      {/* พื้นห้อง */}
      {plan.spaces.map((s) => (
        <rect key={`f-${s.id}`} x={s.x} y={s.y} width={s.w} height={s.h} className={KIND_CLASS[s.kind]} />
      ))}

      {/* โครงไม้หลังคา */}
      {plan.trusses?.map((tr, i) => (
        <line key={`tr-${i}`} x1={tr[0]} y1={tr[1]} x2={tr[2]} y2={tr[3]} className="bp-truss" />
      ))}

      {/* ผนังภายใน */}
      {plan.spaces
        .filter((s) => s.kind !== 'veranda' && s.kind !== 'porch')
        .map((s) => (
          <rect key={`w-${s.id}`} x={s.x} y={s.y} width={s.w} height={s.h} className="bp-wall" />
        ))}
      {plan.spaces
        .filter((s) => s.kind === 'veranda')
        .map((s) => (
          <line key={`vw-${s.id}`} x1={s.x} y1={s.y} x2={s.x + s.w} y2={s.y} className="bp-wall" />
        ))}

      {/* ผนังภายนอก */}
      <polygon points={(plan.outline ?? OUTLINE).map((p) => p.join(',')).join(' ')} className="bp-outline" />

      {/* ช่องเปิดและประตู */}
      {plan.doors.map((d, i) => {
        const g = doorGeometry(d);
        return (
          <g key={`d-${i}`}>
            <line x1={g.gap.x1} y1={g.gap.y1} x2={g.gap.x2} y2={g.gap.y2} className="bp-door-gap" />
            {g.leaf && (
              <>
                <path d={g.leaf.line} className="bp-door-leaf" />
                <path d={g.leaf.arc} className="bp-door-arc" />
              </>
            )}
          </g>
        );
      })}

      {/* หน้าต่าง */}
      {plan.windows.map((w, i) => (
        <g key={`wi-${i}`}>
          <line x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} className="bp-window" />
          <line x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} className="bp-window-in" />
        </g>
      ))}

      {/* เสาซุ้มโค้ง */}
      {plan.columns.map((c, i) => (
        <circle key={`c-${i}`} cx={c[0]} cy={c[1]} r="0.75" className="bp-column" />
      ))}

      {/* บันได */}
      {plan.stairs.map((st, i) => {
        const treads = 9;
        return (
          <g key={`st-${i}`} className="bp-stairs">
            {st.landing && (
              <>
                <rect x={st.landing.x} y={st.landing.y} width={st.landing.w} height={st.landing.h} className="bp-landing" />
                <line x1={st.landing.x} y1={st.landing.y} x2={st.landing.x} y2={st.landing.y + st.landing.h} className="bp-rail" />
              </>
            )}
            <rect x={st.x} y={st.y} width={st.w} height={st.h} />
            <line x1={st.x} y1={st.y} x2={st.x} y2={st.y + st.h} className="bp-rail" />
            {Array.from({ length: treads }, (_, k) => {
              const y = st.y + ((k + 1) * st.h) / (treads + 1);
              return <line key={k} x1={st.x} y1={y} x2={st.x + st.w} y2={y} />;
            })}
            <path
              d={`M${st.x + st.w / 2} ${st.dir === 'up' ? st.y + st.h - 1 : st.y + 1} V${st.dir === 'up' ? st.y + 1.6 : st.y + st.h - 1.6}`}
              className="bp-stair-arrow"
            />
            <path
              d={
                st.dir === 'up'
                  ? `M${st.x + st.w / 2 - 1.2} ${st.y + 3} L${st.x + st.w / 2} ${st.y + 1.2} L${st.x + st.w / 2 + 1.2} ${st.y + 3}`
                  : `M${st.x + st.w / 2 - 1.2} ${st.y + st.h - 3} L${st.x + st.w / 2} ${st.y + st.h - 1.2} L${st.x + st.w / 2 + 1.2} ${st.y + st.h - 3}`
              }
              className="bp-stair-arrow"
            />
            <text
              x={st.labelLeft ? st.x - 1.2 : st.x + st.w + 1.2}
              y={st.y + st.h / 2}
              textAnchor={st.labelLeft ? 'end' : 'start'}
              className="bp-note"
            >
              {L(st.label)}
            </text>
          </g>
        );
      })}

      {/* ชื่อพื้นที่ */}
      {plan.spaces.map((s) => {
        const zone = zoneOf(s);
        const size = s.fontSize ?? 1.9;
        const cx = s.x + s.w / 2;
        const cy = s.labelY ?? (s.kind === 'hall' && zone ? s.y + 3.6 : s.y + s.h / 2);
        return (
          <text
            key={`t-${s.id}`}
            x={cx}
            y={cy}
            textAnchor="middle"
            dominantBaseline="central"
            className={zone ? 'bp-label is-zone' : 'bp-label'}
            style={{ fontSize: size }}
          >
            {L(s.label)}
          </text>
        );
      })}

      {/* โซนจัดแสดงที่กดได้ */}
      {interactive.map((s) => {
        const room = zoneOf(s)!;
        const isCurrent = room.id === currentRoomId;
        return (
          <g
            key={`z-${s.id}`}
            className={isCurrent ? 'bp-zone is-current' : 'bp-zone'}
            role="button"
            tabIndex={0}
            aria-label={room.name}
            onClick={() => onSelectRoom(room)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelectRoom(room)}
            onMouseEnter={() => setHover(s.id)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(s.id)}
            onBlur={() => setHover(null)}
          >
            <rect x={s.x + 0.3} y={s.y + 0.3} width={s.w - 0.6} height={s.h - 0.6} rx="0.6" />
            <title>{room.name}</title>
          </g>
        );
      })}

      {/* หมุดบอร์ดนิทรรศการ */}
      {interactive.map((s) => {
        const room = zoneOf(s)!;
        return (exhibitsByRoom.get(room.id) ?? [])
          .slice()
          .sort((a, b) => a.display_order - b.display_order)
          .map((e, i) => {
            const p = toPlan(s, room, e.position_x, e.position_z);
            return (
              <g
                key={`p-${e.id}`}
                className="bp-pin"
                role="button"
                tabIndex={0}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onSelectExhibit?.(e.id);
                }}
                onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && onSelectExhibit?.(e.id)}
              >
                <circle cx={p.x} cy={p.y} r="1.05" />
                <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central">
                  {i + 1}
                </text>
                <title>{e.title}</title>
              </g>
            );
          });
      })}

      {/* ตำแหน่งผู้ชม */}
      {player && (
        <g transform={`translate(${player.x}, ${player.y})`} className="bp-player">
          <circle r="4.2" fill="url(#bp-glow)" />
          <g transform={`rotate(${(-player.yaw * 180) / Math.PI})`}>
            <path d="M0 0 L-3 -5.2 A6 6 0 0 1 3 -5.2 Z" className="bp-cone" />
            <circle r="1.25" className="bp-dot" />
          </g>
        </g>
      )}

      {/* ป้ายชื่อโซนเมื่อชี้ */}
      {hoverSpace && zoneOf(hoverSpace) && (
        <g className="bp-tip" pointerEvents="none">
          <rect x={hoverSpace.x + hoverSpace.w / 2 - 12} y={hoverSpace.y - 4.2} width="24" height="3.4" rx="1" />
          <text x={hoverSpace.x + hoverSpace.w / 2} y={hoverSpace.y - 2.5} textAnchor="middle" dominantBaseline="central">
            {t('plan.goTo')}: {L(hoverSpace.label)}
          </text>
        </g>
      )}

      {/* ทิศเหนือ + ทางเข้า */}
      <g transform="translate(91 50)" className="bp-compass">
        <circle r="3.6" />
        <path d="M0 -2.8 L1.3 1.4 L0 0.6 L-1.3 1.4 Z" />
        <text y="-4.6" textAnchor="middle">N</text>
      </g>
      {!plan.outline && (
        <text x="50" y="52.6" textAnchor="middle" className="bp-note">
          ▼ {t('plan.entrance')}
        </text>
      )}
    </svg>
  );
}
