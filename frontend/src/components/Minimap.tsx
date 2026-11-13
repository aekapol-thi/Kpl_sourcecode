import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import type { Room } from '@/types';

interface Props {
  onTeleport: (room: Room) => void;
  /** เปิดผังอาคารเต็มจอ */
  onOpenPlan?: () => void;
  cameraPosition?: { x: number; z: number; yaw: number };
}

const PLAN_W = 238;
const PLAN_H = 96;
const PADDING = 8;

/** "โถง 1 · ซุ้มโค้ง — ประวัติศาสตร์เมืองเชียงราย" → ["โถง 1 · ซุ้มโค้ง", "ประวัติศาสตร์เมืองเชียงราย"] */
function splitName(name: string): [string, string | null] {
  const [head, ...rest] = name.split(/\s+[—–-]\s+/);
  return [head, rest.length ? rest.join(' — ') : null];
}

/**
 * แผนผังนิทรรศการ (มุมขวาล่าง): ผังห้องของชั้นที่เลือก + รายชื่อโซนเป็นปุ่มใหญ่กดง่าย
 * กดผังหรือชื่อโซนเพื่อเดินทางไปโซนนั้น
 */
export function Minimap({ onTeleport, cameraPosition, onOpenPlan }: Props) {
  const { t } = useTranslation();
  const { exhibition, currentFloor, currentRoomId } = useAppSelector((s) => s.exhibition);
  const [viewFloor, setViewFloor] = useState(currentFloor);
  const [collapsed, setCollapsed] = useState(false);

  // ย้ายชั้นจริงเมื่อไหร่ ผังก็ตามไปชั้นนั้น
  useEffect(() => setViewFloor(currentFloor), [currentFloor]);

  const allRooms = exhibition?.rooms ?? [];
  const floors = exhibition?.floors ?? [];
  const rooms = useMemo(() => allRooms.filter((r) => r.floor_level === viewFloor), [allRooms, viewFloor]);

  // แปลงพิกัดโลก 3D → พิกัดบนผัง (ย่อให้พอดีกรอบ คงสัดส่วน)
  const transform = useMemo(() => {
    if (!rooms.length) return null;
    const xs = rooms.flatMap((r) => [r.position_x - r.size_width / 2, r.position_x + r.size_width / 2]);
    const zs = rooms.flatMap((r) => [r.position_z - r.size_height / 2, r.position_z + r.size_height / 2]);
    const minX = Math.min(...xs);
    const minZ = Math.min(...zs);
    const spanX = Math.max(Math.max(...xs) - minX, 1);
    const spanZ = Math.max(Math.max(...zs) - minZ, 1);
    const scale = Math.min((PLAN_W - PADDING * 2) / spanX, (PLAN_H - PADDING * 2) / spanZ);
    const offX = (PLAN_W - spanX * scale) / 2;
    const offY = (PLAN_H - spanZ * scale) / 2;
    return {
      toX: (x: number) => offX + (x - minX) * scale,
      toY: (z: number) => offY + (z - minZ) * scale,
      scale,
    };
  }, [rooms]);

  if (!exhibition || !allRooms.length) return null;

  const numberOf = (room: Room) => allRooms.indexOf(room) + 1;
  const playerVisible = cameraPosition && rooms.some((r) => r.id === currentRoomId);

  return (
    <section className={collapsed ? 'site-map is-collapsed' : 'site-map'} aria-label={t('nav.map')}>
      <header className="site-map-head">
        <span className="site-map-title">
          <span aria-hidden="true">🗺</span> {t('nav.map')}
        </span>
        <button
          type="button"
          className="site-map-toggle"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t('nav.mapShow') : t('nav.mapHide')}
          title={collapsed ? t('nav.mapShow') : t('nav.mapHide')}
        >
          {collapsed ? '▴' : '▾'}
        </button>
      </header>

      {!collapsed && (
        <>
          {onOpenPlan && (
            <button type="button" className="site-map-plan-btn" onClick={onOpenPlan}>
              🏛 {t('plan.open')} <kbd>M</kbd>
            </button>
          )}
          {floors.length > 1 && (
            <div className="site-map-floors" role="tablist">
              {floors.map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={f === viewFloor}
                  className={f === viewFloor ? 'is-active' : ''}
                  onClick={() => setViewFloor(f)}
                >
                  {t('zone.floor', { floor: f })}
                </button>
              ))}
            </div>
          )}

          {transform && (
            <svg
              className="site-map-plan"
              width={PLAN_W}
              height={PLAN_H}
              viewBox={`0 0 ${PLAN_W} ${PLAN_H}`}
              role="img"
              aria-label={t('zone.floor', { floor: viewFloor })}
            >
              {rooms.map((room) => {
                const w = room.size_width * transform.scale;
                const h = room.size_height * transform.scale;
                const cx = transform.toX(room.position_x);
                const cy = transform.toY(room.position_z);
                const isCurrent = room.id === currentRoomId;
                return (
                  <g
                    key={room.id}
                    className={isCurrent ? 'site-map-room is-current' : 'site-map-room'}
                    onClick={() => !isCurrent && onTeleport(room)}
                    role="button"
                    tabIndex={0}
                    aria-label={room.name}
                    onKeyDown={(e) => e.key === 'Enter' && !isCurrent && onTeleport(room)}
                  >
                    <title>{room.name}</title>
                    <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx="6" />
                    <circle cx={cx} cy={cy} r="12" />
                    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central">
                      {numberOf(room)}
                    </text>
                  </g>
                );
              })}

              {playerVisible && (
                <g
                  transform={`translate(${transform.toX(cameraPosition!.x)}, ${transform.toY(
                    cameraPosition!.z
                  )}) rotate(${(-cameraPosition!.yaw * 180) / Math.PI})`}
                  className="site-map-player"
                >
                  <circle r="9" />
                  <polygon points="0,-7 5,5 0,2.5 -5,5" />
                </g>
              )}
            </svg>
          )}

          <ul className="site-map-zones">
            {rooms.map((room) => {
              const [title, subtitle] = splitName(room.name);
              const isCurrent = room.id === currentRoomId;
              return (
                <li key={room.id}>
                  <button
                    type="button"
                    className={isCurrent ? 'site-map-zone is-current' : 'site-map-zone'}
                    onClick={() => !isCurrent && onTeleport(room)}
                    aria-current={isCurrent ? 'location' : undefined}
                  >
                    <span className="site-map-zone-num">{numberOf(room)}</span>
                    <span className="site-map-zone-text">
                      <strong>{title}</strong>
                      {subtitle && <small>{subtitle}</small>}
                    </span>
                    {isCurrent ? (
                      <span className="site-map-here">{t('zone.current')}</span>
                    ) : (
                      <span className="site-map-go" aria-hidden="true">
                        →
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
