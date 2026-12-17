import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import { BuildingPlan } from './BuildingPlan';
import { FLOORS, type L3 } from '@/data/buildingPlan';
import { planFromRooms } from '@/data/planFromRooms';
import type { Room } from '@/types';

interface Props {
  camera?: { x: number; z: number; yaw: number };
  onClose: () => void;
  onGoToRoom: (room: Room) => void;
  onOpenExhibit: (exhibitId: string) => void;
}

const pick = (l: L3, code: string) => (l as Record<string, string>)[code.split('-')[0]] ?? l.th;

/** หน้าต่างผังอาคารเต็มจอ: แท็บชั้น + ผัง + รายชื่อโซน + คำอธิบายสัญลักษณ์ */
export function FloorPlanModal({ camera, onClose, onGoToRoom, onOpenExhibit }: Props) {
  const { t, i18n } = useTranslation();
  const { exhibition, exhibits, currentRoomId, currentFloor } = useAppSelector((s) => s.exhibition);
  const rooms = exhibition?.rooms ?? [];
  // ผังสร้างจากห้องจริงของนิทรรศการ (ถ้ายังไม่มีห้อง ใช้ผังตัวอย่าง)
  const floors = useMemo(() => (rooms.length ? planFromRooms(rooms) : FLOORS), [rooms]);
  const [floor, setFloor] = useState(floors.some((f) => f.level === currentFloor) ? currentFloor : floors[0].level);

  // ปิดด้วยปุ่ม Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const plan = floors.find((f) => f.level === floor) ?? floors[0];
  const roomBySlug = useMemo(() => new Map(rooms.map((r) => [r.slug, r])), [rooms]);
  const zones = plan.spaces.filter((s) => s.zone).map((s) => ({ space: s, room: roomBySlug.get(s.zone!) }));
  const soon = zones.filter((z) => !z.room);

  return (
    <div className="plan-modal" role="dialog" aria-modal="true" aria-label={t('plan.title')} onClick={onClose}>
      <div className="plan-card" onClick={(e) => e.stopPropagation()}>
        <header className="plan-head">
          <div>
            <h2>🗺 {t('plan.title')}</h2>
            <p>{t('plan.subtitle')}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('buttons.close')}>
            ✕
          </button>
        </header>

        <div className="plan-tabs" role="tablist" aria-label={t('zone.floor', { floor: '' })}>
          {floors.map((f) => (
            <button
              key={f.level}
              type="button"
              role="tab"
              aria-selected={f.level === floor}
              className={f.level === floor ? 'is-active' : ''}
              onClick={() => setFloor(f.level)}
            >
              {pick(f.name, i18n.language)}
            </button>
          ))}
        </div>

        <div className="plan-body">
          <div className="plan-figure">
            <BuildingPlan
              floor={floor}
              floors={floors}
              rooms={rooms}
              exhibits={exhibits}
              currentRoomId={currentRoomId}
              camera={camera}
              onSelectRoom={(r) => {
                onGoToRoom(r);
                onClose();
              }}
              onSelectExhibit={(id) => {
                onOpenExhibit(id);
                onClose();
              }}
            />
          </div>

          <aside className="plan-side">
            <h3>{t('plan.zones')}</h3>
            <ul className="plan-zones">
              {zones.map(({ space, room }) =>
                room ? (
                  <li key={space.id}>
                    <button
                      type="button"
                      className={room.id === currentRoomId ? 'plan-zone is-current' : 'plan-zone'}
                      onClick={() => {
                        onGoToRoom(room);
                        onClose();
                      }}
                    >
                      <span className="plan-zone-num">{rooms.indexOf(room) + 1}</span>
                      <span className="plan-zone-text">
                        <strong>{room.name.split(/\s+[—–·-]\s+/)[0]}</strong>
                        <small>{room.name.split(/\s+[—–·-]\s+/).slice(1).join(' · ')}</small>
                      </span>
                      {room.id === currentRoomId ? <em>{t('zone.current')}</em> : <span aria-hidden="true">→</span>}
                    </button>
                  </li>
                ) : null
              )}
              {zones.every((z) => !z.room) && <li className="plan-empty">{t('plan.noZones')}</li>}
              {soon.map(({ space }) => (
                <li key={space.id} className="plan-soon">
                  {pick(space.label, i18n.language)} · {t('plan.soon')}
                </li>
              ))}
            </ul>

            <h3>{t('plan.legend')}</h3>
            <ul className="plan-legend">
              <li>
                <span className="lg lg-me" /> {t('plan.legendYou')}
              </li>
              <li>
                <span className="lg lg-zone" /> {t('plan.legendZone')}
              </li>
              <li>
                <span className="lg lg-pin">1</span> {t('plan.legendPin')}
              </li>
              <li>
                <span className="lg lg-stair" /> {t('plan.legendStairs')}
              </li>
              <li>
                <span className="lg lg-door" /> {t('plan.legendDoor')}
              </li>
            </ul>
            <p className="plan-disclaimer">ℹ️ {t('plan.disclaimer')}</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
