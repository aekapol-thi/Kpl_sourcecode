import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import type { Room } from '@/types';

interface Props {
  onTeleport: (room: Room) => void;
  /** เปิดผังอาคารเต็มจอ */
  onOpenPlan?: () => void;
  /** ปิดแผงผังชั้น (กดกากบาท) */
  onClose: () => void;
  cameraPosition?: { x: number; z: number; yaw: number };
}

const BIG_W = 232;
const BIG_H = 150;
const THUMB_W = 72;
const THUMB_H = 52;

interface Props2 {
  rooms: Room[];
  w: number;
  h: number;
  pad: number;
  currentRoomId: string | null;
  player?: { x: number; z: number; yaw: number } | null;
  numberOf: (r: Room) => number;
  onPick?: (r: Room) => void;
  labels: boolean;
}

/** ผังห้องของชั้นหนึ่ง (SVG) — ย่อให้พอดีกรอบ คงสัดส่วน */
function FloorSvg({ rooms, w, h, pad, currentRoomId, player, numberOf, onPick, labels }: Props2) {
  const tf = useMemo(() => {
    if (!rooms.length) return null;
    const xs = rooms.flatMap((r) => [r.position_x - r.size_width / 2, r.position_x + r.size_width / 2]);
    const zs = rooms.flatMap((r) => [r.position_z - r.size_height / 2, r.position_z + r.size_height / 2]);
    const minX = Math.min(...xs);
    const minZ = Math.min(...zs);
    const spanX = Math.max(Math.max(...xs) - minX, 1);
    const spanZ = Math.max(Math.max(...zs) - minZ, 1);
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const offX = (w - spanX * scale) / 2;
    const offY = (h - spanZ * scale) / 2;
    return { toX: (x: number) => offX + (x - minX) * scale, toY: (z: number) => offY + (z - minZ) * scale, scale };
  }, [rooms, w, h, pad]);
  if (!tf) return <svg width={w} height={h} />;
  return (
    <svg className="fp-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img">
      <defs>
        {/* ไล่สีห้องแบบฟองสบู่: ครีมทองนวล · ห้องปัจจุบันชมพู-ม่วง */}
        <linearGradient id="fpRoomFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#f1e2c4" />
        </linearGradient>
        <linearGradient id="fpRoomHover" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff1e0" />
          <stop offset="1" stopColor="#f6c9a0" />
        </linearGradient>
        <linearGradient id="fpRoomCur" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7a8cf" />
          <stop offset="1" stopColor="#a35bd6" />
        </linearGradient>
      </defs>
      {rooms.map((room) => {
        // เว้นช่องไฟระหว่างห้องเล็กน้อย ให้แต่ละห้องเป็นก้อนโค้งมนแยกกัน
        const gap = labels ? 2.5 : 1;
        const rw = room.size_width * tf.scale - gap * 2;
        const rh = room.size_height * tf.scale - gap * 2;
        const cx = tf.toX(room.position_x);
        const cy = tf.toY(room.position_z);
        const cur = room.id === currentRoomId;
        return (
          <g
            key={room.id}
            className={cur ? 'fp-room is-current' : 'fp-room'}
            onClick={onPick ? () => onPick(room) : undefined}
            style={onPick ? { cursor: 'pointer' } : undefined}
          >
            <title>{room.name}</title>
            <rect x={cx - rw / 2} y={cy - rh / 2} width={rw} height={rh} rx={labels ? 12 : 4} />
            {labels && (
              <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central">
                {numberOf(room)}
              </text>
            )}
          </g>
        );
      })}
      {player && (
        <g
          className="fp-player"
          transform={`translate(${tf.toX(player.x)}, ${tf.toY(player.z)}) rotate(${(-player.yaw * 180) / Math.PI})`}
        >
          {labels && <circle className="fp-pulse" r={9} />}
          <circle r={labels ? 7 : 5} />
          <polygon points={labels ? '0,-11 4.5,-3 -4.5,-3' : '0,-8 3.5,-2 -3.5,-2'} />
        </g>
      )}
    </svg>
  );
}

/**
 * ฟองกลมแผนผังชั้น (ตอนหุบ): ไอคอนแผนที่ + ป้ายเลขโซน/ชั้นปัจจุบัน — คลิกเพื่อกางแผนผังเต็ม
 */
export function MapBubble({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const { exhibition, currentRoomId, currentFloor } = useAppSelector((s) => s.exhibition);
  const rooms = exhibition?.rooms ?? [];
  if (!rooms.length) return null;
  const idx = rooms.findIndex((r) => r.id === currentRoomId);
  return (
    <button type="button" className="fp-bubble" onClick={onOpen} aria-label={t('nav.floorPlan')} title={t('nav.floorPlan')}>
      <span className="fp-bubble-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9 4v13.5M15 6.5V20" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </span>
      <span className="fp-bubble-text">
        <b>{t('nav.floorPlan')}</b>
        <small>
          {t('zone.floor', { floor: currentFloor })}
          {idx >= 0 && ` · ${idx + 1}/${rooms.length}`}
        </small>
      </span>
    </button>
  );
}

/**
 * แผนผังชั้น (มุมขวาล่าง) แบบเดียวกับเว็บ KPI Virtual Museum:
 * หัวข้อ "แผนผังชั้น : ชั้น n" + ปุ่มปิด, ผังชั้นที่เลือก, แถบภาพย่อของทุกชั้นพร้อมจุดตำแหน่งปัจจุบัน
 */
export function Minimap({ onTeleport, cameraPosition, onOpenPlan, onClose }: Props) {
  const { t } = useTranslation();
  const { exhibition, currentFloor, currentRoomId } = useAppSelector((s) => s.exhibition);
  const [viewFloor, setViewFloor] = useState(currentFloor);
  useEffect(() => setViewFloor(currentFloor), [currentFloor]);

  // เอาเมาส์ออกจากแผนผัง → หุบกลับเป็นฟองหลังหน่วงเล็กน้อย (เลื่อนเมาส์กลับเข้ามาทันก็ไม่หุบ)
  const leaveTimer = useRef<number | null>(null);
  const cancelLeave = () => {
    if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
    leaveTimer.current = null;
  };
  useEffect(() => cancelLeave, []);

  const allRooms = exhibition?.rooms ?? [];
  const floors = exhibition?.floors ?? [];
  if (!exhibition || !allRooms.length) return null;

  const roomsOf = (f: number) => allRooms.filter((r) => r.floor_level === f);
  const numberOf = (room: Room) => allRooms.indexOf(room) + 1;
  const currentRoom = allRooms.find((r) => r.id === currentRoomId);
  const playerOn = (f: number) => (cameraPosition && currentRoom?.floor_level === f ? cameraPosition : null);

  return (
    <section
      className="fp"
      aria-label={t('nav.map')}
      onMouseEnter={cancelLeave}
      onMouseLeave={(e) => {
        if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === 'touch') return;
        cancelLeave();
        leaveTimer.current = window.setTimeout(onClose, 700);
      }}
    >
      <header className="fp-head">
        <span>
          {t('nav.floorPlan')} : {t('zone.floor', { floor: viewFloor })}
        </span>
        <span className="fp-head-btns">
          {onOpenPlan && (
            <button type="button" onClick={onOpenPlan} title={`${t('plan.open')} (M)`} aria-label={t('plan.open')}>
              ⤢
            </button>
          )}
          <button type="button" onClick={onClose} aria-label={t('buttons.close')}>
            ✕
          </button>
        </span>
      </header>

      <div className="fp-big">
        <FloorSvg
          rooms={roomsOf(viewFloor)}
          w={BIG_W}
          h={BIG_H}
          pad={10}
          currentRoomId={currentRoomId}
          player={playerOn(viewFloor)}
          numberOf={numberOf}
          onPick={(r) => r.id !== currentRoomId && onTeleport(r)}
          labels
        />
        <span className="fp-north" aria-hidden="true">
          N<i>↑</i>
        </span>
      </div>

      {floors.length > 1 && (
        <div className="fp-thumbs" role="tablist">
          {floors.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={f === viewFloor}
              className={f === viewFloor ? 'fp-thumb is-active' : 'fp-thumb'}
              onClick={() => setViewFloor(f)}
              title={t('zone.floor', { floor: f })}
            >
              <FloorSvg
                rooms={roomsOf(f)}
                w={THUMB_W}
                h={THUMB_H}
                pad={4}
                currentRoomId={currentRoomId}
                player={playerOn(f)}
                numberOf={numberOf}
                labels={false}
              />
              <small>{t('zone.floor', { floor: f })}</small>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
