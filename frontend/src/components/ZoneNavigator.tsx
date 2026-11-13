import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import type { Room } from '@/types';

interface Props {
  onGoToRoom: (room: Room) => void;
}

/**
 * แถบนำทางโซนด้านบนกลางจอ: ◀ โซนก่อนหน้า | ชั้น · ชื่อโซน (1/2) ▾ | โซนถัดไป ▶
 * กดชื่อโซนเพื่อเปิดรายการทุกโซนแยกตามชั้น
 */
export function ZoneNavigator({ onGoToRoom }: Props) {
  const { t } = useTranslation();
  const { exhibition, currentRoomId } = useAppSelector((s) => s.exhibition);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const rooms = exhibition?.rooms ?? [];
  const index = Math.max(0, rooms.findIndex((r) => r.id === currentRoomId));
  const current = rooms[index];
  const prev = rooms[index - 1];
  const next = rooms[index + 1];

  const byFloor = useMemo(() => {
    const map = new Map<number, Room[]>();
    rooms.forEach((r) => map.set(r.floor_level, [...(map.get(r.floor_level) ?? []), r]));
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [rooms]);

  // คลิกนอกกล่องเพื่อปิดรายการ
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  if (!current || rooms.length < 2) return null;

  const go = (room: Room) => {
    setOpen(false);
    if (room.id !== current.id) onGoToRoom(room);
  };

  return (
    <div className="zone-nav" ref={boxRef}>
      <button
        type="button"
        className="zone-nav-arrow"
        disabled={!prev}
        onClick={() => prev && go(prev)}
        title={prev ? `${t('zone.prev')}: ${prev.name}` : undefined}
        aria-label={t('zone.prev')}
      >
        ◀
      </button>

      <button
        type="button"
        className="zone-nav-current"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="zone-nav-floor">{t('zone.floor', { floor: current.floor_level })}</span>
        <span className="zone-nav-name">{current.name}</span>
        <span className="zone-nav-count">
          {index + 1}/{rooms.length} ▾
        </span>
      </button>

      <button
        type="button"
        className="zone-nav-arrow"
        disabled={!next}
        onClick={() => next && go(next)}
        title={next ? `${t('zone.next')}: ${next.name}` : undefined}
        aria-label={t('zone.next')}
      >
        ▶
      </button>

      {open && (
        <div className="zone-nav-menu" role="listbox" aria-label={t('zone.all')}>
          {byFloor.map(([floor, floorRooms]) => (
            <div key={floor} className="zone-nav-group">
              <div className="zone-nav-group-title">{t('zone.floor', { floor })}</div>
              {floorRooms.map((room) => {
                const n = rooms.indexOf(room) + 1;
                const isCurrent = room.id === current.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    className={isCurrent ? 'zone-nav-item is-current' : 'zone-nav-item'}
                    onClick={() => go(room)}
                  >
                    <span className="zone-nav-num">{n}</span>
                    <span>{room.name}</span>
                    {isCurrent && <span className="zone-nav-here">{t('zone.current')}</span>}
                  </button>
                );
              })}
            </div>
          ))}
          <p className="zone-nav-hint">🚪 {t('zone.doorHint')}</p>
        </div>
      )}
    </div>
  );
}

/** ป้ายใหญ่กลางจอชั่วคราวทุกครั้งที่เข้าโซนใหม่ — บอกชั้นและชื่อโซนให้ชัด */
export function ZoneBanner() {
  const { t } = useTranslation();
  const { exhibition, currentRoomId } = useAppSelector((s) => s.exhibition);
  const [visibleId, setVisibleId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentRoomId) return;
    setVisibleId(currentRoomId);
    const id = setTimeout(() => setVisibleId(null), 2800);
    return () => clearTimeout(id);
  }, [currentRoomId]);

  const rooms = exhibition?.rooms ?? [];
  const room = rooms.find((r) => r.id === visibleId);
  if (!room) return null;

  return (
    <div className="zone-banner" key={room.id} aria-live="polite">
      <span className="zone-banner-kicker">
        {t('zone.entered')} · {t('zone.floor', { floor: room.floor_level })}
      </span>
      <strong>{room.name}</strong>
      {rooms.length > 1 && (
        <span className="zone-banner-pos">
          {t('zone.position', { index: rooms.indexOf(room) + 1, total: rooms.length })}
        </span>
      )}
    </div>
  );
}
