import { useCallback, useEffect, useMemo, useState } from 'react';
import { HOME_UI } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';
import { zoneTag, zoneTitleOf } from '@/utils/zoneCode';
import type { Exhibit, Room } from '@/types';

interface Props {
  rooms: Room[];
  exhibits: Exhibit[];
}

const PAGE = 16;

/**
 * แกลเลอรีภาพนิทรรศการ (หน้าแรก): ช่องภาพขนาดเท่ากันทุกช่อง · กรองตามโซน · ไม่มีลิงก์ —
 * คลิกภาพเพื่อเปิดดูภาพขนาดใหญ่พร้อมคำบรรยาย (ก่อนหน้า/ถัดไป และปุ่ม Esc/ลูกศรบนคีย์บอร์ด)
 */
export function ExhibitGallery({ rooms, exhibits }: Props) {
  const { ui } = useLang();
  const [zone, setZone] = useState<string>('all');
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);

  const roomIndex = useMemo(() => new Map(rooms.map((r, i) => [r.id, { room: r, i }])), [rooms]);
  const items = useMemo(
    () =>
      exhibits
        // ไม่แสดงบอร์ดนิทรรศการแนวตั้ง (โปสเตอร์ข้อความยาว 10 แผ่น) ในแกลเลอรี — แสดงเฉพาะภาพถ่ายและภาพประกอบ
        .filter((e) => e.image_urls?.length && roomIndex.has(e.room_id) && !/^board-\d+/.test(e.slug))
        .sort((a, b) => (roomIndex.get(a.room_id)!.i - roomIndex.get(b.room_id)!.i) || a.display_order - b.display_order),
    [exhibits, roomIndex]
  );
  const list = useMemo(() => (zone === 'all' ? items : items.filter((e) => e.room_id === zone)), [items, zone]);
  const visible = list.slice(0, shown);

  useEffect(() => setShown(PAGE), [zone]);

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + list.length) % list.length)), [list.length]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close, step]);

  const cur = open !== null ? list[open] : null;
  const curRoom = cur ? roomIndex.get(cur.room_id) : null;

  return (
    <>
      <div className="xg-chips" role="tablist">
        <button type="button" role="tab" aria-selected={zone === 'all'} className={zone === 'all' ? 'is-on' : ''} onClick={() => setZone('all')}>
          {ui(HOME_UI.halls.all)} <b>{items.length}</b>
        </button>
        {rooms.map((r, i) => {
          const n = items.filter((e) => e.room_id === r.id).length;
          if (!n) return null;
          return (
            <button key={r.id} type="button" role="tab" aria-selected={zone === r.id} className={zone === r.id ? 'is-on' : ''} onClick={() => setZone(r.id)} title={zoneTitleOf(r.name)}>
              {zoneTag(r.name, i)} <b>{n}</b>
            </button>
          );
        })}
      </div>

      <div className="xg-grid">
        {visible.map((e, k) => (
          <button type="button" className="xg-tile" key={e.id} onClick={() => setOpen(k)} aria-label={e.title}>
            <img src={e.image_urls[0]} alt="" loading="lazy" decoding="async" />
            <span className="xg-shade" aria-hidden="true" />
            <span className="xg-tag">{zoneTag(roomIndex.get(e.room_id)!.room.name, roomIndex.get(e.room_id)!.i)}</span>
            <span className="xg-cap">{e.title}</span>
          </button>
        ))}
      </div>

      {shown < list.length && (
        <div className="xg-more">
          <button type="button" onClick={() => setShown((n) => n + PAGE)}>
            {ui(HOME_UI.halls.more)} ({list.length - shown})
          </button>
        </div>
      )}

      {cur && curRoom && (
        <div className="xg-lightbox" role="dialog" aria-modal="true" aria-label={cur.title} onClick={close}>
          <button type="button" className="xg-x" onClick={close} aria-label={ui(HOME_UI.halls.close)}>✕</button>
          <button type="button" className="xg-nav xg-prev" onClick={(ev) => { ev.stopPropagation(); step(-1); }} aria-label="‹">‹</button>
          <button type="button" className="xg-nav xg-next" onClick={(ev) => { ev.stopPropagation(); step(1); }} aria-label="›">›</button>
          <figure className="xg-fig" onClick={(ev) => ev.stopPropagation()}>
            <img src={cur.image_urls[0]} alt={cur.title} />
            <figcaption>
              <small>
                {ui(HOME_UI.halls.zone)} {zoneTag(curRoom.room.name, curRoom.i)} · {zoneTitleOf(curRoom.room.name)} · {(open ?? 0) + 1}/{list.length}
              </small>
              <strong>{cur.title}</strong>
              {cur.description && <p>{cur.description}</p>}
            </figcaption>
          </figure>
        </div>
      )}
    </>
  );
}
