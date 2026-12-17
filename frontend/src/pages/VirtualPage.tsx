import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { api } from '@/services/api';
import { HOME_UI } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';
import { zoneTag, zoneTitleOf } from '@/utils/zoneCode';
import type { ExhibitionSummary, Room } from '@/types';

/** หน้านิทรรศการเสมือน: นิทรรศการเดียวที่รวมทุกโซน — แสดงรายการโซนทั้งหมดพร้อมปุ่มเข้าชม 3 มิติ */
export function VirtualPage() {
  const { ui } = useLang();
  const [list, setList] = useState<ExhibitionSummary[] | null>(null);
  const [roomsBySlug, setRoomsBySlug] = useState<Record<string, Room[]>>({});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // โฮสต์ร่วมอาจใช้เวลาเริ่มระบบใหม่ — ลองซ้ำก่อนแจ้งว่าเชื่อมต่อไม่ได้
    const load = (n: number) => {
      api
        .listExhibitions()
        .then((l) => {
          if (!cancelled) setList(l);
        })
        .catch(() => {
          if (cancelled) return;
          if (n < 4) timer = setTimeout(() => load(n + 1), 3000);
          else setFailed(true);
        });
    };
    load(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  // ห้อง (โซน) ของแต่ละนิทรรศการ — โหลดใหม่เมื่อเปลี่ยนภาษา เพื่อให้ชื่อโซนตรงภาษา
  const { lang } = useLang();
  useEffect(() => {
    if (!list || list.length === 0) return;
    let cancelled = false;
    Promise.all(
      list.map((ex) =>
        api
          .getExhibition(ex.slug)
          .then((full) => [ex.slug, [...(full.rooms ?? [])].sort((a, b) => a.display_order - b.display_order)] as const)
          .catch(() => [ex.slug, [] as Room[]] as const)
      )
    ).then((pairs) => {
      if (!cancelled) setRoomsBySlug(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [list, lang]);

  return (
    <main className="home hm sp-page">
      <SiteHeader />
      <section className="sp-wrap">
        <div className="tp-section-head">
          <span className="tp-kicker">{ui(HOME_UI.virtual.kicker)}</span>
          <h1 className="sp-h1">{ui(HOME_UI.virtual.title)}</h1>
          <p>{ui(HOME_UI.virtual.desc)}</p>
        </div>
        {failed && <p className="home-error">{ui(HOME_UI.virtual.error)}</p>}
        {!failed && !list && <p className="hm-loading">…</p>}
        {list?.length === 0 && <p>{ui(HOME_UI.virtual.empty)}</p>}

        {list?.map((ex) => {
          const rooms = roomsBySlug[ex.slug] ?? [];
          return (
            <div className="sp-exhibition" key={ex.id}>
              <article className="tp-panel sp-hero">
                <h2>{ex.title}</h2>
                {ex.description && <p>{ex.description}</p>}
                <p className="sp-meta">
                  {ex.room_count} {ui(HOME_UI.virtual.rooms)} · {ex.exhibit_count} {ui(HOME_UI.halls.boards)}
                </p>
                <Link to={`/exhibition/${ex.slug}`} className="tp-game-btn">🌐 {ui(HOME_UI.halls.enter)}</Link>
              </article>

              {rooms.length > 0 && (
                <div className="tp-rooms">
                  {rooms.map((room, i) => (
                    <article className="tp-room" key={room.id}>
                      <div className="tp-room-img">
                        {room.thumbnail_url && (
                          <img
                            src={room.thumbnail_url}
                            alt=""
                            loading="lazy"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        )}
                        <span className="tp-zone-tag">{zoneTag(room.name, i, room.slug) ? `${ui(HOME_UI.halls.zone)} ${zoneTag(room.name, i, room.slug)}` : '◈'}</span>
                      </div>
                      <div className="tp-room-body">
                        {typeof room.exhibit_count === 'number' && (
                          <span className="tp-room-meta">◈ {room.exhibit_count} {ui(HOME_UI.halls.boards)}</span>
                        )}
                        {room.description && <small className="tp-room-group">{room.description}</small>}
                      <h4>{zoneTitleOf(room.name)}</h4>
                        <Link to={`/exhibition/${ex.slug}`} className="tp-room-btn">{ui(HOME_UI.halls.enter)}</Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
      <SiteFooter />
    </main>
  );
}
