import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  adminApi,
  type AdminExhibition,
  type ExhibitDraft,
  type L3,
  type LayoutExhibit,
  type LayoutRoom,
} from '@/services/adminApi';
import type { DoorDef, Exhibit, Room } from '@/types';
import { blockedWalls, heightOf, nicheSides, styleOf, wallOpenings, type Opening } from '@/scenes/interiors';
import { ImgSize } from '@/components/ImageInfo';
import { showsIn3D } from '@/store/exhibitionSlice';
import { computeRoomLayout, resolveDoors, PANEL_MAX_WIDTH, WALL_DEFAULT_Y, WALL_PANEL_HEIGHT, wallBasis, wallPoint } from '@/scenes/standeeLayout';

const CATEGORIES: [string, string][] = [
  ['history', 'ประวัติศาสตร์'],
  ['photo', 'ภาพถ่าย'],
  ['document', 'เอกสาร'],
  ['artifact', 'โบราณวัตถุ'],
  ['art', 'ศิลปะ'],
  ['multimedia', 'สื่อผสม'],
  ['other', 'อื่น ๆ'],
];
const LANGS: ['th' | 'en' | 'zh', string][] = [
  ['th', 'ไทย'],
  ['en', 'English'],
  ['zh', '中文'],
];
const COLORS = ['#e18ca5', '#e1e6cb', '#e1e6cb', '#e2e9c9', '#e983a2', '#e1e6cb', '#efa5bc', '#e2e9c9'];

const emptyL3 = (): L3 => ({ th: '', en: '', zh: '' });
const toRoom = (r: LayoutRoom, exhibitionId: string): Room => ({
  id: r.id,
  exhibition_id: exhibitionId,
  slug: r.slug,
  name: r.name,
  description: null,
  floor_level: r.floor_level,
  position_x: r.position_x,
  position_y: 0,
  position_z: r.position_z,
  size_width: r.size_width,
  size_height: r.size_height,
  thumbnail_url: null,
  display_order: r.display_order,
  room_style: r.room_style,
  is_custom: r.is_custom,
  doors: r.doors,
});
const toExhibit = (e: LayoutExhibit | ExhibitDraft & { id: string; display_order: number }): Exhibit =>
  ({
    id: e.id,
    room_id: e.room_id,
    slug: '',
    title: '',
    description: null,
    category: e.category,
    image_urls: e.image_urls,
    model_3d_url: null,
    audio_url: null,
    video_url: null,
    position_x: 0,
    position_y: 0,
    position_z: 0,
    display_order: e.display_order,
    layout_wall: e.layout_wall,
    layout_offset: e.layout_offset,
    layout_width: e.layout_width,
    layout_mount: e.layout_mount,
    layout_height: e.layout_height,
  }) as Exhibit;

const NEW = '__new__';

/** จัดวางภาพ: เลือกห้อง → ลากกรอบภาพบนแผนผังห้องเพื่อกำหนดตำแหน่ง → แก้ภาพ/ข้อความ/ขนาด */
export function LayoutPanel() {
  const [exhibitions, setExhibitions] = useState<AdminExhibition[]>([]);
  const [exId, setExId] = useState('');
  const [rooms, setRooms] = useState<LayoutRoom[]>([]);
  const [exhibits, setExhibits] = useState<LayoutExhibit[]>([]);
  const [roomId, setRoomId] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<ExhibitDraft | null>(null);
  const [lang, setLang] = useState<'th' | 'en' | 'zh'>('en');
  const [view, setView] = useState<'top' | 'front'>('top');
  const [translating, setTranslating] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [viewWall, setViewWall] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  // ภาพที่แก้ไขค้างไว้แต่ยังไม่บันทึก (เก็บไว้เมื่อสลับไปแก้ภาพอื่น จะไม่หายและไม่ต้องกดยืนยัน)
  const [pending, setPending] = useState<Record<string, ExhibitDraft>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  /** ภาษาของบอร์ดที่กำลังนำเข้า: ไทย / อังกฤษ / จีน */
  const [imgLang, setImgLang] = useState<'th' | 'en' | 'zh'>('th');
  const imgKey = imgLang === 'th' ? 'image_urls' : imgLang === 'en' ? 'image_urls_en' : 'image_urls_zh';

  useEffect(() => {
    adminApi
      .listExhibitions()
      .then((list) => {
        setExhibitions(list);
        if (list[0]) setExId(list[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const load = useCallback(
    (keepRoom?: string) => {
      if (!exId) return;
      adminApi
        .getLayout(exId)
        .then((d) => {
          setRooms(d.rooms);
          setExhibits(d.exhibits);
          setRoomId((cur) => keepRoom ?? (d.rooms.some((r) => r.id === cur) ? cur : (d.rooms[0]?.id ?? '')));
        })
        .catch((e: Error) => setError(e.message));
    },
    [exId]
  );
  useEffect(() => load(), [load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  const room = rooms.find((r) => r.id === roomId);
  const roomExhibits = useMemo(() => exhibits.filter((e) => e.room_id === roomId).sort((a, b) => a.display_order - b.display_order), [exhibits, roomId]);
  /** ภาพที่ห้องนี้ไม่แสดงในฉาก 3 มิติ (ห้องแสดงหลักไม่มีบอร์ด · ห้องเกมมีเฉพาะเกม) — ข้อมูลยังอยู่แต่ผู้ชมไม่เห็น */
  const off3d = (e: LayoutExhibit) => !showsIn3D(room?.slug, e.slug);
  const colorOf = (id: string) => COLORS[Math.max(0, roomExhibits.findIndex((e) => e.id === id)) % COLORS.length];

  const fromExhibit = (e: LayoutExhibit): ExhibitDraft => ({
    room_id: e.room_id,
    title: { ...e.title },
    description: { ...e.description },
    category: e.category,
    image_urls: [...e.image_urls],
    image_urls_en: [...(e.image_urls_en ?? [])],
    image_urls_zh: [...(e.image_urls_zh ?? [])],
    layout_wall: e.layout_wall,
    layout_offset: e.layout_offset,
    layout_width: e.layout_width,
    layout_mount: e.layout_mount,
    layout_height: e.layout_height,
    hidden_in_room: e.hidden_in_room,
  });
  const blankDraft = (): ExhibitDraft => ({ room_id: roomId, title: emptyL3(), description: emptyL3(), category: 'history', image_urls: [], image_urls_en: [], image_urls_zh: [], layout_wall: null, layout_offset: null, layout_width: null, layout_mount: 'standee', layout_height: null, hidden_in_room: false });

  /** เปลี่ยนภาพที่กำลังแก้ — การแก้ไขที่ยังไม่บันทึกจะถูกเก็บไว้ (ไม่ถามยืนยัน ไม่ทิ้ง) */
  const select = (id: string | null) => {
    if (id !== null && id === selected) return;
    setError(null);
    const stash = { ...pending };
    if (selected && draft && dirty) stash[selected] = draft;
    const restored = id ? stash[id] : undefined;
    if (id) delete stash[id];
    setPending(stash);
    setSelected(id);
    if (!id) {
      setDraft(null);
      setDirty(false);
    } else if (restored) {
      setDraft(restored);
      setDirty(true);
    } else {
      setDraft(id === NEW ? blankDraft() : fromExhibit(exhibits.find((x) => x.id === id)!));
      setDirty(false);
    }
  };

  /** ยกเลิกการแก้ไขของภาพที่เปิดอยู่ กลับเป็นค่าที่บันทึกไว้ */
  const discard = () => {
    if (!selected) return;
    if (selected === NEW) return select(null);
    setDraft(fromExhibit(exhibits.find((x) => x.id === selected)!));
    setDirty(false);
  };

  const patch = (p: Partial<ExhibitDraft>) => {
    setDraft((d) => (d ? { ...d, ...p } : d));
    setDirty(true);
  };

  // ตำแหน่งที่ใช้แสดงบนแผนผัง: รายการที่เลือกใช้ค่าจาก draft
  const layout = useMemo(() => {
    if (!room) return null;
    const r = toRoom(room, exId);
    const list = roomExhibits.filter((e) => !(selected === e.id && draft ? draft.hidden_in_room : (pending[e.id] ?? e).hidden_in_room)).map((e) =>
      toExhibit(selected === e.id && draft ? { ...draft, id: e.id, display_order: e.display_order } : pending[e.id] ? { ...pending[e.id], id: e.id, display_order: e.display_order } : e)
    );
    if (selected === NEW && draft && !draft.hidden_in_room) list.push(toExhibit({ ...draft, id: NEW, display_order: 9999 }));
    else if (pending[NEW] && pending[NEW].room_id === roomId) list.push(toExhibit({ ...pending[NEW], id: NEW, display_order: 9999 }));
    // ประตูผนังหน้า (ไปห้องก่อนหน้า/ถัดไป) และซุ้มโค้งกลางผนังซ้าย-ขวา — ในห้องจริงมีสิ่งเหล่านี้อยู่ จึงแสดงให้เห็นบนแผนผังด้วย
    const doors = resolveDoors(rooms.map((x) => toRoom(x, exId)), r);
    return { r, map: computeRoomLayout(r, list, doors), blocked: blockedWalls(styleOf(r)), doors, niche: nicheSides(styleOf(r)).length > 0 && r.show_niches !== false, openings: wallOpenings(r).openings };
  }, [room, rooms, roomExhibits, selected, draft, exId, pending, roomId]);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const body = { ...draft, room_id: roomId };
      if (selected === NEW) {
        const { id } = await adminApi.createExhibit(body);
        setNotice('เพิ่มภาพใหม่แล้ว — ผู้ชมจะเห็นเมื่อรีเฟรชหน้าเว็บ');
        setSelected(id);
      } else {
        await adminApi.updateExhibit(selected!, body);
        setNotice('บันทึกแล้ว — ผู้ชมจะเห็นเมื่อรีเฟรชหน้าเว็บ');
      }
      setDirty(false);
      load(roomId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /** เอาภาพออกจากห้อง (ซ่อน) แล้วบันทึกทันที — ข้อมูลยังอยู่ในระบบ */
  const hideNow = async () => {
    if (!draft || !selected || selected === NEW) return;
    setBusy(true);
    setError(null);
    try {
      await adminApi.updateExhibit(selected, { ...draft, room_id: roomId, hidden_in_room: true });
      setNotice('เอาภาพออกจากห้องแล้ว (ข้อมูลยังอยู่ในระบบ เปิดกลับมาแสดงได้)');
      setSelected(null);
      setDraft(null);
      setDirty(false);
      load(roomId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  /** แปลชื่อ+เนื้อหาภาษาไทยเป็นอังกฤษและจีนด้วย AI (ใส่ในช่องให้ตรวจก่อนบันทึก) */
  const translate = async () => {
    if (!draft) return;
    const hasOld = draft.title.en || draft.title.zh || draft.description.en || draft.description.zh;
    if (hasOld && !window.confirm('มีคำแปลอังกฤษ/จีนอยู่แล้ว ต้องการแปลใหม่และทับของเดิมใช่หรือไม่?')) return;
    const texts: Record<string, string> = {};
    if (draft.title.th.trim()) texts.title = draft.title.th;
    if (draft.description.th.trim()) texts.description = draft.description.th;
    if (!Object.keys(texts).length) return setError('กรุณากรอกชื่อหรือเนื้อหาภาษาไทยก่อน');
    setTranslating(true);
    setError(null);
    try {
      const r = await adminApi.translate(texts, ['en', 'zh']);
      patch({
        title: { ...draft.title, en: r.title?.en ?? draft.title.en, zh: r.title?.zh ?? draft.title.zh },
        description: { ...draft.description, en: r.description?.en ?? draft.description.en, zh: r.description?.zh ?? draft.description.zh },
      });
      setLangOpen(true);
      setNotice('แปลเสร็จแล้ว — ตรวจทานคำแปลด้านล่างก่อนกดบันทึก');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTranslating(false);
    }
  };

  const remove = async () => {
    if (!selected || selected === NEW) return;
    if (!window.confirm('ลบภาพนี้ออกจากระบบถาวร (ข้อมูลและคำแปลทั้งหมด) ใช่หรือไม่?\n\nถ้าเพียงไม่ต้องการให้แสดงในห้อง ให้กด “ซ่อนจากห้องนี้” แทน')) return;
    setBusy(true);
    try {
      await adminApi.deleteExhibit(selected);
      setNotice('ลบแล้ว');
      setSelected(null);
      setDraft(null);
      setDirty(false);
      load(roomId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length || !draft) return;
    setBusy(true);
    setError(null);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) urls.push((await adminApi.uploadImage(f)).url);
      patch({ [imgKey]: [...draft[imgKey], ...urls] } as Partial<ExhibitDraft>);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const slot = layout && selected ? layout.map.get(selected) : undefined;
  const slotWall = slot?.wall;
  useEffect(() => {
    if (slotWall !== undefined) setViewWall(slotWall);
  }, [selected, slotWall]);
  /** ตำแหน่งบนผนังที่ 0 = ต้น (ซ้าย/บน) 1 = กลาง 2 = ปลาย (ขวา/ล่าง) ตามที่เห็นบนแผนผัง */
  const endOffset = (wall: number, which: number) => {
    if (!layout) return 0;
    const half = wallBasis(layout.r)[wall].length / 2 - 1.6;
    const factor = [1, -1, 1, -1][wall];
    return Math.round(factor * (which - 1) * half * 10) / 10;
  };

  const autoWidth = slot ? Math.min(PANEL_MAX_WIDTH, slot.maxWidth) : 2.4;
  const sizeNow = draft?.layout_width ?? null;
  const thumbOf = (e: LayoutExhibit) => e.image_urls[0];
  const wallLabel = (i: number) => ['ผนังหลัง', 'ผนังซ้าย', 'ผนังขวา', 'ผนังหน้า'][i];

  return (
    <>
      <div className="admin-section-head">
        <div>
          <h2>จัดวางภาพในห้องจัดแสดง</h2>
          <p>เพิ่ม ย้าย และแก้ไขภาพบนผนังได้เอง ทำตาม 3 ขั้นตอนด้านล่างได้เลย</p>
        </div>
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">✓ {notice}</div>}

      <ol className="lay-steps">
        <li className={!draft ? 'is-now' : ''}><b>1</b> เลือกห้อง</li>
        <li className={!draft ? 'is-now' : ''}><b>2</b> กดภาพ หรือ “เพิ่มภาพใหม่”</li>
        <li className={draft ? 'is-now' : ''}><b>3</b> แก้ไข แล้วกด “บันทึก”</li>
      </ol>

      {exhibitions.length > 1 && (
        <label className="admin-field lay-ex-pick">
          นิทรรศการ
          <select className="admin-select" value={exId} onChange={(e) => { setSelected(null); setDraft(null); setDirty(false); setPending({}); setExId(e.target.value); }}>
            {exhibitions.map((x) => (
              <option key={x.id} value={x.id}>{x.title}</option>
            ))}
          </select>
        </label>
      )}

      <div className="lay-rooms" role="tablist" aria-label="เลือกห้อง">
        {rooms.map((r) => {
          const n = exhibits.filter((e) => e.room_id === r.id).length;
          return (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={r.id === roomId}
              className={r.id === roomId ? 'lay-room is-on' : 'lay-room'}
              onClick={() => { if (r.id !== roomId) { select(null); setRoomId(r.id); } }}
            >
              <small>ชั้น {r.floor_level}</small>
              <strong>{r.name.split(/\s+[—–-]\s+/)[0]}</strong>
              <em>{n} ภาพ</em>
            </button>
          );
        })}
      </div>

      {exhibitions.find((x) => x.id === exId) && (
        <p className="lay-preview">
          <a className="admin-btn admin-btn-ghost" href={`/exhibition/${exhibitions.find((x) => x.id === exId)!.slug}`} target="_blank" rel="noreferrer">
            👁 ดูในห้องจริง (เปิดแท็บใหม่)
          </a>
          <small>บันทึกแล้วกดรีเฟรชแท็บนั้น (Ctrl+Shift+R) เพื่อดูตำแหน่งล่าสุด · เส้นประสีฟ้าบนแผนผัง = ประตู/ซุ้มโค้งที่มีอยู่จริงในห้อง</small>
        </p>
      )}

      {room && layout && (
        <div className="lay-grid">
          <section className="admin-card lay-plan-card">
            <div className="lay-viewhead">
              <h3>ห้องนี้</h3>
              <div className="lay-viewtoggle" role="tablist" aria-label="มุมมอง">
                <button type="button" role="tab" aria-selected={view === 'top'} className={view === 'top' ? 'is-on' : ''} onClick={() => setView('top')}>
                  🗺 แผนผังห้อง
                </button>
                <button type="button" role="tab" aria-selected={view === 'front'} className={view === 'front' ? 'is-on' : ''} onClick={() => setView('front')}>
                  🖼 ดูทีละผนัง
                </button>
              </div>
            </div>
            {view === 'top' ? (
              <>
                <p className="lay-tip">👆 <b>กดที่กรอบภาพ</b> เพื่อแก้ไข · <b>ลากกรอบ</b> ไปวางที่ผนังอื่นได้เลย</p>
                <RoomPlan
                  room={room}
                  layout={layout}
                  items={roomExhibits}
                  selected={selected}
                  draft={draft}
                  colorOf={colorOf}
                  onSelect={select}
                  onMove={(wall, offset) => patch({ layout_wall: wall, layout_offset: offset })}
                />
              </>
            ) : (
              <>
                <div className="lay-wallnav" role="tablist" aria-label="เลือกผนัง">
                  {[0, 1, 2, 3].map((i) => (
                    <button
                      key={i}
                      type="button"
                      role="tab"
                      aria-selected={viewWall === i}
                      disabled={layout.blocked.has(i)}
                      className={viewWall === i ? 'is-on' : ''}
                      onClick={() => setViewWall(i)}
                    >
                      {['⬆', '⬅', '➡', '⬇'][i]} {wallLabel(i)}
                      <small>{[...layout.map.values()].filter((v) => v.wall === i).length} ภาพ</small>
                    </button>
                  ))}
                </div>
                <p className="lay-tip">🧍 ยืนหน้าผนังแล้วมองตรงๆ ตามขนาดจริง · <b>ลากกรอบไปซ้าย-ขวา</b> เพื่อเลื่อนตำแหน่ง</p>
                <RoomElevation
                  room={room}
                  layout={layout}
                  items={roomExhibits}
                  selected={selected}
                  draft={draft}
                  wall={viewWall}
                  colorOf={colorOf}
                  onSelect={select}
                  onMove={(offset, height) => patch({ layout_wall: viewWall, layout_offset: offset, ...(height !== undefined ? { layout_height: height } : {}) })}
                />
              </>
            )}
            <div className="lay-legend">
              <span><i className="lg-solid" /> ตำแหน่งที่คุณกำหนดเอง</span>
              <span><i className="lg-dash" /> ระบบจัดให้อัตโนมัติ</span>
              <span><i className="lg-hatch" /> วางภาพไม่ได้ (บันได)</span>
            </div>

            <h3 className="lay-gal-title">ภาพในห้องนี้ ({roomExhibits.length})</h3>
            <div className="lay-gallery">
              {roomExhibits.map((e, i) => (
                <button key={e.id} type="button" className={`${selected === e.id ? 'lay-card is-on' : 'lay-card'}${(selected === e.id && draft ? draft.hidden_in_room : (pending[e.id] ?? e).hidden_in_room) ? ' is-hidden' : ''}`} onClick={() => select(e.id)}>
                  <span className="lay-card-img">
                    {thumbOf(e) ? <img src={thumbOf(e)} alt="" loading="lazy" /> : <em>ไม่มีภาพ</em>}
                    <b style={{ background: colorOf(e.id) }}>{i + 1}</b>
                    {(selected === e.id && draft ? draft.hidden_in_room : (pending[e.id] ?? e).hidden_in_room) && <u className="lay-hidden-tag">ซ่อนอยู่</u>}
                    {!(selected === e.id && draft ? draft.hidden_in_room : (pending[e.id] ?? e).hidden_in_room) && off3d(e) && <u className="lay-hidden-tag" title="ห้องนี้ไม่แสดงบอร์ดนี้ในฉาก 3 มิติ">ไม่แสดงใน 3D</u>}
                  </span>
                  <span className="lay-card-name">{(pending[e.id] || (selected === e.id && dirty)) && <i className="lay-edited" title="แก้ไขแล้ว ยังไม่ได้บันทึก">●</i>}{e.title.th || '(ยังไม่มีชื่อ)'}</span>
                </button>
              ))}
              <button type="button" className={selected === NEW ? 'lay-card lay-card-add is-on' : 'lay-card lay-card-add'} onClick={() => select(NEW)}>
                <span className="lay-card-img"><b className="lay-plus">＋</b></span>
                <span className="lay-card-name">เพิ่มภาพใหม่</span>
              </button>
            </div>
          </section>

          <section className="admin-card lay-form">
            {!draft ? (
              <div className="lay-empty">
                <div className="lay-empty-ico" aria-hidden="true">🖼</div>
                <h3>เริ่มต้นตรงนี้</h3>
                <p>
                  กด <b>รูปภาพ</b> ในแผนผังหรือในรายการด้านซ้าย เพื่อแก้ไขภาพนั้น
                  <br />
                  หรือกด <b>“＋ เพิ่มภาพใหม่”</b> เพื่อเพิ่มภาพเข้าห้องนี้
                </p>
                <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" onClick={() => select(NEW)}>
                  ＋ เพิ่มภาพใหม่
                </button>
              </div>
            ) : (
              <>
                <div className="lay-form-head">
                  <h3>{selected === NEW ? '➕ เพิ่มภาพใหม่' : '✏️ แก้ไขภาพนี้'}</h3>
                  <button type="button" className="lay-close" onClick={() => select(null)} aria-label="ปิด">✕</button>
                </div>

                {!draft.hidden_in_room && selected && selected !== NEW && exhibits.some((x) => x.id === selected && off3d(x)) && (
                  <div className="lay-visibility is-hidden">
                    <div>
                      <b>🙈 ห้องนี้ไม่แสดงบอร์ดนี้ในฉาก 3 มิติ</b>
                      <small>ห้องแสดงหลักไม่มีบอร์ด และห้องเกมมีเฉพาะเกม — ข้อมูลยังอยู่ในระบบ ใช้กับหน้าเว็บอื่นได้ แต่ผู้ชมจะไม่เห็นในห้อง</small>
                    </div>
                  </div>
                )}

                {draft.hidden_in_room && (
                  <div className="lay-visibility is-hidden">
                    <div>
                      <b>🙈 ภาพนี้ถูกซ่อนจากห้อง</b>
                      <small>ผู้ชมไม่เห็นภาพนี้ แต่ข้อมูลยังอยู่ในระบบ</small>
                    </div>
                    <button type="button" className="admin-btn admin-btn-primary" onClick={() => patch({ hidden_in_room: false })}>
                      แสดงในห้องอีกครั้ง
                    </button>
                  </div>
                )}

                {/* ① รูป */}
                <div className="lay-block">
                  <h4><b>①</b> รูปภาพ / บอร์ด</h4>
                  <div className="lay-langtabs" role="tablist" aria-label="ภาษาของบอร์ด">
                    {([['th', 'ไทย'], ['en', 'English'], ['zh', '中文']] as const).map(([k, label]) => (
                      <button key={k} type="button" role="tab" aria-selected={imgLang === k} className={imgLang === k ? 'is-on' : ''} onClick={() => setImgLang(k)}>
                        {label} {(k === 'th' ? draft.image_urls : k === 'en' ? draft.image_urls_en : draft.image_urls_zh).length > 0 ? '✓' : ''}
                      </button>
                    ))}
                  </div>
                  {imgLang !== 'th' && draft[imgKey].length === 0 && (
                    <p className="lay-hint">ยังไม่มีบอร์ดภาษานี้ — ผู้ชมที่เลือกภาษานี้จะเห็นบอร์ดภาษาไทยแทน นำเข้าไฟล์เพื่อเปลี่ยน</p>
                  )}
                  <div className="lay-thumbs">
                    {draft[imgKey].map((u, i) => (
                      <div key={u + i} className={i === 0 ? 'lay-thumb is-main' : 'lay-thumb'}>
                        <img src={u} alt="" />
                        <ImgSize url={u} />
                        {i === 0 && <em>รูปหลัก</em>}
                        <span>
                          {i > 0 && (
                            <button type="button" onClick={() => patch({ [imgKey]: [u, ...draft[imgKey].filter((_, k) => k !== i)] } as Partial<ExhibitDraft>)}>ตั้งเป็นรูปหลัก</button>
                          )}
                          <button type="button" className="is-del" onClick={() => patch({ [imgKey]: draft[imgKey].filter((_, k) => k !== i) } as Partial<ExhibitDraft>)}>ลบ</button>
                        </span>
                      </div>
                    ))}
                  </div>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
                  <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" disabled={busy} onClick={() => fileRef.current?.click()}>
                    {busy ? 'กำลังอัปโหลด…' : draft[imgKey].length ? '📁 เปลี่ยน / เพิ่มรูป' : imgLang === 'th' ? '📁 นำเข้าบอร์ดภาษาไทย' : imgLang === 'en' ? '📁 Import English board' : '📁 导入中文展板'}
                  </button>
                  <p className="lay-hint rm-sizehint">
                    📐 ขนาดที่แนะนำ: ด้านยาวของภาพ <b>ประมาณ 1600–2400 พิกเซล</b> (บอร์ดสูงสุดราว 2.3 เมตร) · อัตราส่วนตามภาพต้นฉบับได้เลย ระบบปรับขนาดกรอบให้พอดี · JPG, PNG, WebP ไม่เกิน 8 MB
                  </p>
                </div>

                {/* ② ข้อความ */}
                <div className="lay-block">
                  <h4><b>②</b> ชื่อและเนื้อหา</h4>
                  <label className="admin-field">
                    ชื่อภาพ
                    <input type="text" value={draft.title.th} maxLength={200} placeholder="เช่น พระราชประวัติราชตระกูล" onChange={(e) => patch({ title: { ...draft.title, th: e.target.value } })} />
                  </label>
                  <label className="admin-field">
                    เนื้อหา / คำอธิบาย
                    <textarea rows={5} value={draft.description.th} placeholder="เล่าเรื่องราวของภาพนี้ให้ผู้ชมอ่าน" onChange={(e) => patch({ description: { ...draft.description, th: e.target.value } })} />
                  </label>
                  <button type="button" className="admin-btn admin-btn-ghost rm-translate" disabled={busy || translating || (!draft.title.th.trim() && !draft.description.th.trim())} onClick={translate}>
                    {translating ? '⏳ กำลังแปลด้วย AI…' : '✨ แปลเป็นอังกฤษ + จีนด้วย AI'}
                  </button>
                  <details className="lay-more" open={langOpen} onToggle={(e) => setLangOpen((e.currentTarget as HTMLDetailsElement).open)}>
                    <summary>🌐 ภาษาอังกฤษ / จีน (แก้ไขคำแปลเองได้)</summary>
                    <div className="lay-langs" role="tablist">
                      {LANGS.filter(([k]) => k !== 'th').map(([k, label]) => (
                        <button key={k} type="button" role="tab" aria-selected={lang === k} className={lang === k ? 'is-active' : ''} onClick={() => setLang(k)}>
                          {label}
                          {!draft.title[k] && <i title="ยังไม่ได้กรอก" />}
                        </button>
                      ))}
                    </div>
                    <label className="admin-field">
                      ชื่อภาพ ({lang === 'zh' ? '中文' : 'English'})
                      <input type="text" value={draft.title[lang === 'th' ? 'en' : lang]} maxLength={200} onChange={(e) => patch({ title: { ...draft.title, [lang === 'th' ? 'en' : lang]: e.target.value } })} />
                    </label>
                    <label className="admin-field">
                      เนื้อหา ({lang === 'zh' ? '中文' : 'English'})
                      <textarea rows={4} value={draft.description[lang === 'th' ? 'en' : lang]} onChange={(e) => patch({ description: { ...draft.description, [lang === 'th' ? 'en' : lang]: e.target.value } })} />
                    </label>
                    <p className="admin-muted">ถ้าเว้นว่าง ผู้ชมที่ใช้ภาษานั้นจะเห็นข้อความภาษาไทยแทน</p>
                  </details>
                </div>

                {/* ③ ตำแหน่ง */}
                <div className="lay-block">
                  <h4><b>③</b> วางไว้ที่ไหน?</h4>

                  <div className="lay-compass" aria-label="เลือกผนัง">
                    {[
                      { i: 0, cls: 'n', label: '⬆ ผนังหลัง' },
                      { i: 1, cls: 'w', label: '⬅ ซ้าย' },
                      { i: 2, cls: 'e', label: 'ขวา ➡' },
                      { i: 3, cls: 's', label: '⬇ ผนังหน้า (ทางเข้า)' },
                    ].map(({ i, cls, label }) => (
                      <button
                        key={i}
                        type="button"
                        className={`lay-wall ${cls}${draft.layout_wall === i ? ' is-on' : ''}`}
                        disabled={layout.blocked.has(i)}
                        title={layout.blocked.has(i) ? 'วางภาพไม่ได้ (บันได)' : undefined}
                        onClick={() => patch({ layout_wall: i, layout_offset: draft.layout_wall === i ? (draft.layout_offset ?? 0) : 0 })}
                      >
                        {label}
                      </button>
                    ))}
                    <button type="button" className={`lay-wall c${draft.layout_wall == null ? ' is-on' : ''}`} onClick={() => patch({ layout_wall: null, layout_offset: null })}>
                      ✨ ให้ระบบ
                      <br />
                      จัดให้
                    </button>
                  </div>

                  {draft.layout_wall != null && (
                    <div className="lay-along">
                      <span>ตำแหน่งบนผนัง</span>
                      {[
                        [0, draft.layout_wall === 1 || draft.layout_wall === 2 ? 'ด้านบน' : 'ด้านซ้าย'],
                        [1, 'กึ่งกลาง'],
                        [2, draft.layout_wall === 1 || draft.layout_wall === 2 ? 'ด้านล่าง' : 'ด้านขวา'],
                      ].map(([which, label]) => (
                        <button key={String(label)} type="button" className={Math.abs((draft.layout_offset ?? 0) - endOffset(draft.layout_wall as number, which as number)) < 0.35 ? 'is-on' : ''} onClick={() => patch({ layout_offset: endOffset(draft.layout_wall as number, which as number) })}>
                          {label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="lay-mountpick">
                    <button type="button" className={draft.layout_mount === 'standee' ? 'is-on' : ''} onClick={() => patch({ layout_mount: 'standee' })}>
                      <b>🧍 ตั้งบนขาตั้ง</b>
                      <small>บอร์ดตั้งพื้น</small>
                    </button>
                  </div>

                  <div className="lay-sizepick">
                    <span>ขนาดภาพ</span>
                    {[
                      [null, 'อัตโนมัติ'],
                      [1.4, 'เล็ก'],
                      [2.2, 'กลาง'],
                      [3.2, 'ใหญ่'],
                    ].map(([v, label]) => (
                      <button key={String(label)} type="button" className={sizeNow === v ? 'is-on' : ''} onClick={() => patch({ layout_width: v as number | null })}>
                        {label}
                      </button>
                    ))}
                  </div>

                  <details className="lay-more">
                    <summary>⚙ ตั้งค่าละเอียด (ไม่จำเป็นต้องใช้)</summary>
                    <div className="lay-adv">
                      {draft.layout_wall != null && (
                        <label className="admin-field lay-fine">
                          เลื่อนตามผนัง: {(draft.layout_offset ?? 0).toFixed(1)} ม. จากกึ่งกลาง
                          <input type="range" min={-(wallBasis(layout.r)[draft.layout_wall].length / 2 - 0.7)} max={wallBasis(layout.r)[draft.layout_wall].length / 2 - 0.7} step={0.1} value={draft.layout_offset ?? 0} onChange={(e) => patch({ layout_offset: Number(e.target.value) })} />
                        </label>
                      )}
                      <label className="admin-field lay-fine">
                        ความกว้างภาพ: {sizeNow ? `${sizeNow.toFixed(1)} เมตร` : `อัตโนมัติ (≈ ${autoWidth.toFixed(1)} เมตร)`}
                        <input type="range" min={0.8} max={4.5} step={0.1} value={sizeNow ?? autoWidth} onChange={(e) => patch({ layout_width: Number(e.target.value) })} />
                      </label>
                      {draft.layout_mount === 'wall' && (
                        <label className="admin-field lay-fine">
                          ความสูงจากพื้นถึงกลางภาพ: {(draft.layout_height ?? WALL_DEFAULT_Y).toFixed(1)} เมตร
                          <input type="range" min={0.9} max={3.4} step={0.1} value={draft.layout_height ?? WALL_DEFAULT_Y} onChange={(e) => patch({ layout_height: Number(e.target.value) })} />
                        </label>
                      )}
                      <label className="admin-field">
                        หมวดหมู่
                        <select className="admin-select" value={draft.category} onChange={(e) => patch({ category: e.target.value })}>
                          {CATEGORIES.map(([v, l]) => (
                            <option key={v} value={v}>{l}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </details>
                </div>

                <div className="lay-savebar">
                  <div className="lay-savebar-top">
                    <span className={dirty ? 'lay-dirty is-on' : 'lay-dirty'}>{dirty ? '● ยังไม่ได้บันทึก' : 'ยังไม่มีการแก้ไข'}{Object.keys(pending).length > 0 && ` · ภาพอื่นค้างอยู่ ${Object.keys(pending).length}`}</span>
                    <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" disabled={busy || (!dirty && selected !== NEW)} onClick={save}>
                      {busy ? 'กำลังบันทึก…' : '💾 บันทึก'}
                    </button>
                  </div>
                  <div className="lay-links">
                    {dirty && <button type="button" disabled={busy} onClick={discard}>↩ ยกเลิกการแก้ไข</button>}
                    {selected !== NEW && !draft.hidden_in_room && <button type="button" disabled={busy} onClick={hideNow}>🙈 เอาออกจากห้อง</button>}
                    {selected !== NEW && <button type="button" className="is-danger" disabled={busy} onClick={remove}>🗑 ลบถาวร</button>}
                    <button type="button" disabled={busy} onClick={() => select(null)}>ปิด</button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}

interface PlanProps {
  room: LayoutRoom;
  layout: { r: Room; map: ReturnType<typeof computeRoomLayout>; blocked: Set<number>; doors: DoorDef[]; niche: boolean; openings: Opening[][] };
  items: LayoutExhibit[];
  selected: string | null;
  draft: ExhibitDraft | null;
  colorOf: (id: string) => string;
  onSelect: (id: string) => void;
  onMove: (wall: number, offset: number) => void;
}

function RoomPlan({ room, layout, items, selected, draft, colorOf, onSelect, onMove }: PlanProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<string | null>(null);
  const M = 1.9; // ขอบรอบห้องสำหรับป้ายชื่อผนัง
  const w = room.size_width;
  const d = room.size_height;
  const x0 = room.position_x - w / 2;
  const z0 = room.position_z - d / 2;
  const walls = wallBasis(layout.r);

  const toWorld = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return [p.x, p.y];
  };

  const move = (clientX: number, clientY: number) => {
    const [px, pz] = toWorld(clientX, clientY);
    let best = -1;
    let bestD = Infinity;
    walls.forEach((b, i) => {
      if (layout.blocked.has(i)) return;
      const dist = Math.abs((px - b.cx) * b.nx + (pz - b.cz) * b.nz);
      if (dist < bestD) {
        bestD = dist;
        best = i;
      }
    });
    if (best < 0) return;
    const b = walls[best];
    const half = b.length / 2 - 0.7;
    const t = (px - b.cx) * b.ax + (pz - b.cz) * b.az;
    onMove(best, Math.round(Math.max(-half, Math.min(half, t)) * 10) / 10);
  };

  const list = [
    ...items.map((e, i) => ({ id: e.id, n: i + 1, img: e.image_urls[0] as string | undefined })),
    ...(selected === NEW && draft ? [{ id: NEW, n: items.length + 1, img: draft.image_urls[0] }] : []),
  ];
  // แสดงภาพที่เลือกไว้เป็นชั้นบนสุด
  list.sort((a, b) => Number(a.id === selected) - Number(b.id === selected));
  const THICK = 0.9; // ความหนากรอบบนแผนผัง (ขยายให้เห็นภาพชัด)

  return (
    <svg
      ref={svgRef}
      className="lay-plan"
      viewBox={`${x0 - M} ${z0 - M} ${w + M * 2} ${d + M * 2}`}
      onPointerMove={(e) => dragging.current && move(e.clientX, e.clientY)}
      onPointerUp={() => (dragging.current = null)}
      onPointerLeave={() => (dragging.current = null)}
    >
      <defs>
        <pattern id="lay-hatch" width="0.5" height="0.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="0.5" height="0.5" fill="#782f4d" />
          <line x1="0" y1="0" x2="0" y2="0.5" stroke="#9e5a76" strokeWidth="0.2" />
        </pattern>
        <pattern id="lay-floor" width="1" height="1" patternUnits="userSpaceOnUse">
          <rect width="1" height="1" fill="#693047" />
          <path d="M1 0H0V1" fill="none" stroke="#7c3955" strokeWidth="0.04" />
        </pattern>
      </defs>
      <rect x={x0} y={z0} width={w} height={d} fill="url(#lay-floor)" stroke="#e18ca5" strokeWidth={0.16} />
      {walls.map((b, i) =>
        layout.blocked.has(i) ? (
          <rect
            key={i}
            x={b.nx !== 0 ? (b.nx > 0 ? x0 : x0 + w - 1.6) : x0}
            y={b.nz !== 0 ? (b.nz > 0 ? z0 : z0 + d - 1.6) : z0}
            width={b.nx !== 0 ? 1.6 : w}
            height={b.nz !== 0 ? 1.6 : d}
            fill="url(#lay-hatch)"
            opacity={0.85}
          />
        ) : null
      )}

      {/* ลายน้ำ: หน้าต่างบนผนังจริง */}
      {layout.openings.map((list, wi) =>
        list
          .filter((o) => o.kind === 'window')
          .map((o, k) => {
            const b = walls[wi];
            const [wx, wz] = wallPoint(b, o.u, 0.02);
            const horizontal = b.ax !== 0;
            return <rect key={`win${wi}-${k}`} className="lay-ghost-win" x={wx - (horizontal ? o.w / 2 : 0.1)} y={wz - (horizontal ? 0.1 : o.w / 2)} width={horizontal ? o.w : 0.2} height={horizontal ? 0.2 : o.w} rx={0.05} />;
          })
      )}
      {/* ประตูทางไปห้องอื่น (ผนังหน้า) และซุ้มโค้ง (ผนังซ้าย-ขวา) */}
      {layout.doors.map((dr, i) => {
        const b = walls[dr.wall];
        const [dx, dz] = wallPoint(b, dr.offset, 0.22);
        const horizontal = b.ax !== 0;
        return (
          <g key={`door${i}`} className="lay-fixture">
            <rect x={dx - (horizontal ? 0.75 : 0.22)} y={dz - (horizontal ? 0.22 : 0.75)} width={horizontal ? 1.5 : 0.45} height={horizontal ? 0.45 : 1.5} rx={0.06} />
            <text x={dx} y={dz + 0.1} textAnchor="middle">ประตู</text>
          </g>
        );
      })}
      {layout.niche &&
        [x0, x0 + w - 0.45].map((xx, i) => (
          <g key={`niche${i}`} className="lay-fixture">
            <rect x={xx} y={room.position_z - 1.4} width={0.45} height={2.8} rx={0.06} />
            <text x={xx + 0.22} y={room.position_z} textAnchor="middle" transform={`rotate(${i === 0 ? -90 : 90} ${xx + 0.22} ${room.position_z})`}>ซุ้มโค้ง</text>
          </g>
        ))}
      {/* ป้ายชื่อผนัง */}
      <text x={x0 + w / 2} y={z0 - 0.75} textAnchor="middle" className="lay-wall-label">⬆ ผนังหลัง</text>
      <text x={x0 + w / 2} y={z0 + d + 1.45} textAnchor="middle" className="lay-wall-label">⬇ ผนังหน้า (ทางเข้า)</text>
      <text x={x0 - 0.8} y={z0 + d / 2} textAnchor="middle" className="lay-wall-label" transform={`rotate(-90 ${x0 - 0.8} ${z0 + d / 2})`}>⬅ ผนังซ้าย</text>
      <text x={x0 + w + 1.3} y={z0 + d / 2} textAnchor="middle" className="lay-wall-label" transform={`rotate(90 ${x0 + w + 1.3} ${z0 + d / 2})`}>ผนังขวา ➡</text>
      <text x={x0 + w / 2} y={z0 + d / 2} textAnchor="middle" className="lay-center-label">กลางห้อง</text>

      {list.map((it) => {
        const s = layout.map.get(it.id);
        if (!s) return null;
        const b = walls[s.wall];
        const width = Math.min(s.fixedWidth ?? Math.min(PANEL_MAX_WIDTH, s.maxWidth), 4.5);
        const thick = s.mount === 'wall' ? 0.3 : THICK;
        const [cx, cz] = wallPoint(b, s.t, s.mount === 'wall' ? 0.2 : 0.2 + THICK / 2);
        const horizontal = b.ax !== 0;
        const rw = horizontal ? width : thick;
        const rh = horizontal ? thick : width;
        const x = cx - rw / 2;
        const y = cz - rh / 2;
        const color = it.id === NEW ? '#ffffff' : colorOf(it.id);
        const on = selected === it.id;
        const clipId = `lay-clip-${it.id}`;
        return (
          <g
            key={it.id}
            className="lay-item"
            onPointerDown={(e) => {
              e.preventDefault();
              (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture?.(e.pointerId);
              onSelect(it.id);
              dragging.current = it.id;
            }}
          >
            <clipPath id={clipId}>
              <rect x={x} y={y} width={rw} height={rh} rx={0.1} />
            </clipPath>
            <rect x={x} y={y} width={rw} height={rh} rx={0.1} fill="#541f35" />
            {it.img && <image href={it.img} x={x} y={y} width={rw} height={rh} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clipId})`} />}
            <rect
              x={x}
              y={y}
              width={rw}
              height={rh}
              rx={0.1}
              fill="none"
              stroke={on ? '#ffffff' : color}
              strokeWidth={on ? 0.2 : 0.1}
              strokeDasharray={s.manual ? undefined : '0.3 0.2'}
            />
            {on && <rect x={x - 0.18} y={y - 0.18} width={rw + 0.36} height={rh + 0.36} rx={0.2} fill="none" stroke="#e18ca5" strokeWidth={0.1} className="lay-glow" />}
            <circle cx={x + 0.32} cy={y + 0.32} r={0.34} fill={color} stroke="#59243b" strokeWidth={0.06} />
            <text x={x + 0.32} y={y + 0.32 + 0.17} textAnchor="middle" className="lay-num">
              {it.n}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const PANEL_HEIGHT = 2.3;
const PANEL_BASE = 0.2;
const PANEL_MAX_HEIGHT = 3.0;

/** อัตราส่วนภาพจริง (กว้าง/สูง) ของแต่ละ URL — โหลดครั้งเดียวแล้วจำไว้ */
function useAspects(urls: string[]) {
  const [map, setMap] = useState<Record<string, number>>({});
  const key = urls.join('|');
  useEffect(() => {
    let live = true;
    for (const u of urls) {
      if (!u || map[u]) continue;
      const img = new Image();
      img.onload = () => live && img.naturalHeight && setMap((m) => ({ ...m, [u]: img.naturalWidth / img.naturalHeight }));
      img.src = u;
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}

interface ElevProps {
  room: LayoutRoom;
  layout: { r: Room; map: ReturnType<typeof computeRoomLayout>; blocked: Set<number>; doors: DoorDef[]; niche: boolean; openings: Opening[][] };
  items: LayoutExhibit[];
  selected: string | null;
  draft: ExhibitDraft | null;
  wall: number;
  colorOf: (id: string) => string;
  onSelect: (id: string) => void;
  onMove: (offset: number, height?: number) => void;
}

/** มองผนังตรงๆ จากในห้อง (ขนาดจริงเป็นเมตร): ซ้าย-ขวาตรงกับที่ผู้ชมเห็นเมื่อยืนหันหน้าเข้าผนัง */
function RoomElevation({ layout, items, selected, draft, wall, colorOf, onSelect, onMove }: ElevProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<'wall' | 'standee' | null>(null);
  const b = wallBasis(layout.r)[wall];
  const L = b.length;
  const H = heightOf(styleOf(layout.r));
  const PAD = 0.9;
  const list = [
    ...items.map((e, i) => ({ id: e.id, n: i + 1, img: e.image_urls[0] as string | undefined })),
    ...(selected === NEW && draft ? [{ id: NEW, n: items.length + 1, img: draft.image_urls[0] }] : []),
  ].filter((it) => layout.map.get(it.id)?.wall === wall);
  list.sort((a, c) => Number(a.id === selected) - Number(c.id === selected));
  const aspects = useAspects(list.map((i) => i.img ?? ''));

  if (layout.blocked.has(wall)) {
    return <div className="lay-blocked">ผนังนี้เป็นบันได/สิ่งก่อสร้าง วางภาพไม่ได้ — เลือกผนังอื่นด้านบน</div>;
  }

  const move = (clientX: number, clientY: number) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    const half = L / 2 - 0.7;
    const offset = Math.round(Math.max(-half, Math.min(half, p.x)) * 10) / 10;
    // ภาพติดผนังลากขึ้น-ลงได้ด้วย
    if (dragging.current === 'wall') onMove(offset, Math.round(Math.max(0.9, Math.min(H - 0.6, -p.y)) * 10) / 10);
    else onMove(offset);
  };

  return (
    <svg
      ref={svgRef}
      className="lay-elev"
      viewBox={`${-L / 2 - PAD} ${-H - 0.5} ${L + PAD * 2} ${H + 1.4}`}
      onPointerMove={(e) => dragging.current && move(e.clientX, e.clientY)}
      onPointerUp={() => (dragging.current = null)}
      onPointerLeave={() => (dragging.current = null)}
    >
      <defs>
        <pattern id="lay-wallpat" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
          <rect width="0.5" height="0.5" fill="#823f5a" />
          <path d="M0.5 0V0.5" stroke="#914263" strokeWidth="0.03" />
        </pattern>
      </defs>
      {/* ผนัง พื้น */}
      <rect x={-L / 2} y={-H} width={L} height={H} fill="url(#lay-wallpat)" stroke="#e18ca5" strokeWidth={0.05} />
      <rect x={-L / 2} y={-0.12} width={L} height={0.12} fill="#8c4a65" />
      <rect x={-L / 2} y={0} width={L} height={0.35} fill="#6c354c" />
      {/* สเกลความสูง */}
      {Array.from({ length: Math.floor(H) + 1 }, (_, k) => (
        <g key={k}>
          <line x1={-L / 2 - 0.15} x2={-L / 2} y1={-k} y2={-k} stroke="#e1bbd1" strokeWidth={0.04} />
          <text x={-L / 2 - 0.22} y={-k + 0.1} textAnchor="end" className="lay-elev-tick">{k} ม.</text>
        </g>
      ))}
      {/* คนยืนเทียบสัดส่วน (สูง 1.7 ม.) */}
      <g opacity={0.35} transform={`translate(${L / 2 - 0.9} 0)`}>
        <circle cx={0} cy={-1.57} r={0.13} fill="#e1bbd1" />
        <rect x={-0.2} y={-1.42} width={0.4} height={0.75} rx={0.12} fill="#e1bbd1" />
        <rect x={-0.17} y={-0.7} width={0.14} height={0.7} fill="#e1bbd1" />
        <rect x={0.03} y={-0.7} width={0.14} height={0.7} fill="#e1bbd1" />
        <text x={0} y={0.62} textAnchor="middle" className="lay-elev-tick">คน 1.7 ม.</text>
      </g>
      {/* ลายน้ำ: โครงผนังจริง — ราวผนัง หน้าต่าง ประตู ซุ้มโค้ง */}
      <rect x={-L / 2} y={-1.1} width={L} height={1.1} className="lay-ghost-wainscot" />
      <line x1={-L / 2} x2={L / 2} y1={-1.1} y2={-1.1} className="lay-ghost-line" />
      {layout.openings[wall].map((o, k) => {
        const r = o.w / 2;
        const spring = o.y1 - r;
        const d =
          o.kind === 'door'
            ? `M${o.u - r} ${-o.y0} V${-o.y1} H${o.u + r} V${-o.y0} Z`
            : `M${o.u - r} ${-o.y0} V${-spring} A${r} ${r} 0 0 1 ${o.u + r} ${-spring} V${-o.y0} Z`;
        return (
          <g key={`op${k}`} className="lay-ghost">
            <path d={d} />
            <text x={o.u} y={-(o.y0 + o.y1) / 2} textAnchor="middle">{o.kind === 'window' ? 'หน้าต่าง' : o.kind === 'door' ? 'ประตู' : 'ซุ้มโค้ง'}</text>
          </g>
        );
      })}
      {layout.doors
        .filter((dr) => dr.wall === wall)
        .map((dr, i) => (
          <g key={`door${i}`} className="lay-ghost">
            <path d={`M${dr.offset - 0.75} 0 V-2.7 H${dr.offset + 0.75} V0 Z`} />
            <text x={dr.offset} y={-1.3} textAnchor="middle">ประตูไปห้องอื่น</text>
          </g>
        ))}
      {wall === 0 && <rect x={-1.65} y={-3.17 - 0.32} width={3.3} height={0.64} rx={0.06} fill="#954366" stroke="#e18ca5" strokeWidth={0.03} strokeDasharray="0.12 0.08" opacity={0.7} />}
      {wall === 0 && <text x={0} y={-3.17 + 0.07} textAnchor="middle" className="lay-elev-tick">ป้ายชื่อห้อง</text>}

      {list.map((it) => {
        const s = layout.map.get(it.id)!;
        const asp = (it.img && aspects[it.img]) || 0.75;
        let h = PANEL_HEIGHT;
        let w = h * asp;
        if (s.fixedWidth) {
          w = s.fixedWidth;
          h = w / asp;
          if (h > PANEL_MAX_HEIGHT) {
            h = PANEL_MAX_HEIGHT;
            w = h * asp;
          }
        } else if (w > s.maxWidth) {
          w = s.maxWidth;
          h = w / asp;
        }
        const onWall = s.mount === 'wall';
        if (onWall && !s.fixedWidth) {
          h = WALL_PANEL_HEIGHT;
          w = Math.min(h * asp, s.maxWidth);
          h = w / asp;
        }
        const x = s.t - w / 2;
        const cyWall = Math.min(Math.max(s.centerY ?? WALL_DEFAULT_Y, h / 2 + 0.3), 3.9 - h / 2);
        const y = onWall ? -(cyWall + h / 2) : -(PANEL_BASE + h);
        const color = it.id === NEW ? '#ffffff' : colorOf(it.id);
        const on = selected === it.id;
        return (
          <g
            key={it.id}
            className="lay-item"
            onPointerDown={(e) => {
              e.preventDefault();
              (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture?.(e.pointerId);
              onSelect(it.id);
              dragging.current = onWall ? 'wall' : 'standee';
            }}
          >
            {/* ขาตั้ง */}
            {!onWall && <path d={`M${s.t - w / 2 + 0.15} ${-PANEL_BASE} l-0.12 ${PANEL_BASE} h0.5 l-0.12 ${-PANEL_BASE} z M${s.t + w / 2 - 0.15} ${-PANEL_BASE} l0.12 ${PANEL_BASE} h-0.5 l0.12 ${-PANEL_BASE} z`} fill="#d8d2c4" />}
            <rect x={x - 0.05} y={y - 0.05} width={w + 0.1} height={h + 0.1} fill={onWall ? '#803454' : '#f6f1f4'} />
            {it.img ? (
              <image href={it.img} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
            ) : (
              <rect x={x} y={y} width={w} height={h} fill="#59243b" />
            )}
            <rect x={x - 0.05} y={y - 0.05} width={w + 0.1} height={h + 0.1} fill="none" stroke={on ? '#ffffff' : color} strokeWidth={on ? 0.1 : 0.05} strokeDasharray={s.manual ? undefined : '0.2 0.12'} />
            {on && <rect x={x - 0.18} y={y - 0.18} width={w + 0.36} height={h + 0.36} rx={0.1} fill="none" stroke="#e18ca5" strokeWidth={0.07} className="lay-glow" />}
            <circle cx={x + 0.25} cy={y + 0.25} r={0.26} fill={color} stroke="#59243b" strokeWidth={0.04} />
            <text x={x + 0.25} y={y + 0.25 + 0.13} textAnchor="middle" className="lay-elev-num">{it.n}</text>
            <text x={s.t} y={onWall ? y + h + 0.5 : -PANEL_BASE + 0.62} textAnchor="middle" className="lay-elev-tick">{onWall ? 'ติดผนัง · ' : ''}กว้าง {w.toFixed(1)} × สูง {h.toFixed(1)} ม.</text>
          </g>
        );
      })}
      {list.length === 0 && <text x={0} y={-H / 2} textAnchor="middle" className="lay-elev-empty">ผนังนี้ยังไม่มีภาพ — เพิ่มภาพใหม่แล้วเลือกผนังนี้</text>}
    </svg>
  );
}
