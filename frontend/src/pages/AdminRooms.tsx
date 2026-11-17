import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adminApi, type AdminExhibition, type LayoutRoom, type L3 } from '@/services/adminApi';
import { fmtMB, readFileSize, useImageSize } from '@/components/ImageInfo';
import type { DoorDef, Room, WindowDef } from '@/types';
import { heightOf, styleOf, wallOpenings } from '@/scenes/interiors';
import { resolveDoors, wallBasis, wallPoint } from '@/scenes/standeeLayout';

const SIZES = [
  { key: 'small', label: 'เล็ก', w: 10, d: 8, hint: 'จัดแสดงได้ราว 4–6 ภาพ' },
  { key: 'medium', label: 'กลาง', w: 14, d: 10, hint: 'จัดแสดงได้ราว 6–9 ภาพ' },
  { key: 'large', label: 'ใหญ่', w: 18, d: 12, hint: 'จัดแสดงได้ราว 9–14 ภาพ' },
] as const;
const STYLES = [
  { key: 'arched', label: '🏛 โถงซุ้มโค้ง', hint: 'หน้าต่างโค้ง พื้นไม้กระดานทาสีขาว ซุ้มทางเดินกลางผนังซ้าย-ขวา' },
  { key: 'timber', label: '🪵 ห้องไม้', hint: 'พื้นและเพดานไม้ หลังคาโครงไม้ บรรยากาศบ้านไม้เก่า' },
] as const;
const WALL_LABEL = ['⬆ ผนังหลัง', '⬅ ผนังซ้าย', 'ผนังขวา ➡', '⬇ ผนังหน้า'];
const NEW = '__new__';

const sizeKeyOf = (r: { size_width: number; size_height: number }) => SIZES.find((s) => s.w === r.size_width && s.d === r.size_height)?.key ?? null;
const toRoom = (r: LayoutRoom, exId: string): Room => ({
  id: r.id,
  exhibition_id: exId,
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
  show_niches: r.show_niches,
  show_windows: r.show_windows,
  doors: r.doors,
  windows: r.windows,
  wall_images: r.wall_images,
});
const shortName = (n: string) => n.split(/\s+[—–-]\s+/)[0];

/** หน้าต่างตามแบบห้อง (จุดเริ่มต้นของการแก้ไข) */
const defaultWindows = (room: Room): WindowDef[] =>
  wallOpenings({ ...room, windows: null }).openings.flatMap((list, wall) => list.filter((o) => o.kind === 'window').map((o) => ({ wall, offset: o.u, width: o.w })));

interface RoomForm {
  name: L3;
  floor: number;
  size: 'small' | 'medium' | 'large';
  style: 'arched' | 'timber';
}
const blankForm = (): RoomForm => ({ name: { th: '', en: '', zh: '' }, floor: 1, size: 'medium', style: 'timber' });

/** แท็บ "ห้องจัดแสดง": สร้างห้องใหม่ และกำหนดประตูเชื่อมระหว่างห้องเอง */
export function RoomsPanel() {
  const [exhibitions, setExhibitions] = useState<AdminExhibition[]>([]);
  const [exId, setExId] = useState('');
  const [rooms, setRooms] = useState<(LayoutRoom & { name_i18n?: L3 })[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const [form, setForm] = useState<RoomForm>(blankForm());
  const [doors, setDoors] = useState<DoorDef[]>([]);
  const [doorSel, setDoorSel] = useState<number | null>(null);
  const [windows, setWindows] = useState<WindowDef[]>([]);
  const [winSel, setWinSel] = useState<number | null>(null);
  const [dirtyWin, setDirtyWin] = useState(false);
  const [dirtyDoors, setDirtyDoors] = useState(false);
  const [dirtyForm, setDirtyForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .listExhibitions()
      .then((l) => {
        setExhibitions(l);
        if (l[0]) setExId(l[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const load = useCallback(
    (focus?: string) => {
      if (!exId) return;
      adminApi
        .getLayout(exId)
        .then((d) => {
          setRooms(d.rooms as (LayoutRoom & { name_i18n?: L3 })[]);
          if (focus) pick(focus, d.rooms as (LayoutRoom & { name_i18n?: L3 })[]);
        })
        .catch((e: Error) => setError(e.message));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exId]
  );
  useEffect(() => load(), [load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  const allRooms = useMemo(() => rooms.map((r) => toRoom(r, exId)), [rooms, exId]);
  const sel = rooms.find((r) => r.id === selId) ?? null;
  const selRoom = sel ? toRoom(sel, exId) : null;
  const creating = selId === NEW;

  const pick = (id: string | null, list = rooms) => {
    setError(null);
    setSelId(id);
    setDirtyDoors(false);
    setDirtyForm(false);
    setDoorSel(null);
    setWinSel(null);
    setDirtyWin(false);
    if (id === NEW) {
      setForm(blankForm());
      setDoors([]);
      setWindows([]);
      return;
    }
    const r = list.find((x) => x.id === id);
    if (!r) return;
    const room = toRoom(r, exId);
    setWindows(Array.isArray(r.windows) ? r.windows.map((x) => ({ ...x })) : defaultWindows(room));
    setDoors(resolveDoors(list.map((x) => toRoom(x, exId)), room).map((d) => ({ ...d })));
    setForm({
      name: r.name_i18n ?? { th: r.name, en: '', zh: '' },
      floor: r.floor_level,
      size: (sizeKeyOf(r) ?? 'medium') as RoomForm['size'],
      style: r.room_style === 'arched' ? 'arched' : 'timber',
    });
  };

  const autoDoors = sel ? sel.doors === null : false;

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setNotice(ok);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const translateName = async () => {
    const th = form.name.th.trim();
    if (!th) return;
    if ((form.name.en || form.name.zh) && !window.confirm('มีชื่ออังกฤษ/จีนอยู่แล้ว ต้องการแปลใหม่และทับของเดิมใช่หรือไม่?')) return;
    setTranslating(true);
    setError(null);
    try {
      const r = await adminApi.translate({ name: th }, ['en', 'zh']);
      setForm((f) => ({ ...f, name: { ...f.name, en: r.name?.en ?? f.name.en, zh: r.name?.zh ?? f.name.zh } }));
      setDirtyForm(true);
      setLangOpen(true);
      setNotice('แปลชื่อห้องเสร็จแล้ว — ตรวจทานก่อนกดบันทึก');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTranslating(false);
    }
  };

  const createRoom = () =>
    run(async () => {
      const { id } = await adminApi.createRoom({ exhibition_id: exId, name: form.name, floor_level: form.floor, size: form.size, room_style: form.style });
      setDirtyForm(false);
      load(id);
    }, 'สร้างห้องใหม่แล้ว — เพิ่มประตูเพื่อให้ผู้ชมเดินเข้าห้องนี้ได้');

  const saveForm = () =>
    run(async () => {
      await adminApi.updateRoom(selId!, { name: form.name, floor_level: form.floor, size: form.size, room_style: form.style });
      setDirtyForm(false);
      load(selId!);
    }, 'บันทึกรายละเอียดห้องแล้ว');

  const saveDoors = () =>
    run(async () => {
      await adminApi.updateRoom(selId!, { doors: doors.map(({ wall, offset, to_room_id }) => ({ wall, offset, to_room_id })) });
      setDirtyDoors(false);
      load(selId!);
    }, 'บันทึกประตูแล้ว — ผู้ชมเห็นเมื่อรีเฟรชหน้าเว็บ');

  const backToAuto = () =>
    run(async () => {
      if (!window.confirm('กลับไปใช้ประตูอัตโนมัติ (ไปห้องก่อนหน้า/ถัดไป) ใช่หรือไม่?\n\nประตูที่กำหนดเองของห้องนี้จะถูกลบ')) return;
      await adminApi.updateRoom(selId!, { doors: null });
      load(selId!);
    }, 'กลับไปใช้ประตูอัตโนมัติแล้ว');

  const patchWindow = (i: number, p: Partial<WindowDef>) => {
    setWindows((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
    setDirtyWin(true);
  };
  /** เรียงหน้าต่างบนผนังให้เท่ากันและสมดุล */
  const evenOffsets = (len: number, n: number) => {
    const step = n > 0 ? Math.min((len - 3.2) / n, 3.6) : 0;
    return Array.from({ length: n }, (_, k) => Math.round((k - (n - 1) / 2) * step * 10) / 10);
  };
  const setWallCount = (wall: number, n: number) => {
    if (!selRoom) return;
    const len = wallBasis(selRoom)[wall].length;
    const width = windows.find((x) => x.wall === wall)?.width ?? 1.3;
    const others = windows.filter((x) => x.wall !== wall);
    if (others.length + n > 16) return setError('หน้าต่างรวมได้ไม่เกิน 16 บานต่อห้อง');
    setWindows([...others, ...evenOffsets(len, n).map((offset) => ({ wall, offset, width }))]);
    setWinSel(null);
    setDirtyWin(true);
  };
  const setWallSize = (wall: number, width: number) => {
    setWindows((l) => l.map((x) => (x.wall === wall ? { ...x, width } : x)));
    setDirtyWin(true);
  };
  const removeWindow = (i: number) => {
    setWindows((l) => l.filter((_, k) => k !== i));
    setWinSel(null);
    setDirtyWin(true);
  };
  const saveWindows = () =>
    run(async () => {
      await adminApi.updateRoom(selId!, { windows: windows.map(({ wall, offset, width }) => ({ wall, offset, width })) });
      setDirtyWin(false);
      load(selId!);
    }, 'บันทึกหน้าต่างแล้ว — ผู้ชมเห็นเมื่อรีเฟรชหน้าเว็บ');
  const windowsAuto = () =>
    run(async () => {
      if (!window.confirm('กลับไปใช้หน้าต่างตามแบบห้อง ใช่หรือไม่?\n\nหน้าต่างที่วางเองของห้องนี้จะถูกลบ')) return;
      await adminApi.updateRoom(selId!, { windows: null });
      load(selId!);
    }, 'กลับไปใช้หน้าต่างตามแบบห้องแล้ว');

  const uploadWallImage = async (wall: number, file: File) => {
    setBusy(true);
    setError(null);
    try {
      const dim = await readFileSize(file);
      const { url } = await adminApi.uploadImage(file);
      await adminApi.updateRoom(selId!, { wall_images: { [String(wall)]: url } });
      setNotice(`ตั้งภาพพื้นหลังผนังแล้ว — ขนาดภาพ ${dim.w}×${dim.h} พิกเซล (${fmtMB(file.size)}) · ผู้ชมเห็นเมื่อรีเฟรชหน้าเว็บ`);
      load(selId!);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const clearWallImage = (wall: number) =>
    run(async () => {
      await adminApi.updateRoom(selId!, { wall_images: { [String(wall)]: null } });
      load(selId!);
    }, 'ลบภาพพื้นหลังผนังแล้ว (กลับเป็นผนังปกติ)');

  const setWalls = (patch: { show_niches?: boolean; show_windows?: boolean }) =>
    run(async () => {
      await adminApi.updateRoom(selId!, patch);
      load(selId!);
    }, 'บันทึกลักษณะผนังแล้ว — ผู้ชมเห็นเมื่อรีเฟรชหน้าเว็บ');

  const removeRoom = () =>
    run(async () => {
      if (!window.confirm(`ลบห้อง “${shortName(sel!.name)}” ถาวรใช่หรือไม่?\n\nภาพ/ชิ้นงานทั้งหมดในห้องนี้และประตูที่เชื่อมมาห้องนี้จะถูกลบด้วย`)) return;
      await adminApi.deleteRoom(selId!);
      setSelId(null);
      load();
    }, 'ลบห้องแล้ว');

  const patchDoor = (i: number, p: Partial<DoorDef>) => {
    setDoors((l) => l.map((d, k) => (k === i ? { ...d, ...p } : d)));
    setDirtyDoors(true);
  };
  const others = rooms.filter((r) => r.id !== selId);
  const addDoor = () => {
    if (!others.length) return setError('ต้องมีห้องอื่นอย่างน้อย 1 ห้อง จึงจะเชื่อมประตูได้');
    // วางที่ผนังที่ยังไม่มีประตู
    const wall = [3, 0, 1, 2].find((w) => !doors.some((d) => d.wall === w)) ?? 3;
    setDoors((l) => [...l, { wall, offset: 0, to_room_id: others[0].id }]);
    setDoorSel(doors.length);
    setDirtyDoors(true);
  };
  const removeDoor = (i: number) => {
    setDoors((l) => l.filter((_, k) => k !== i));
    setDoorSel(null);
    setDirtyDoors(true);
  };

  // ห้องที่ไม่มีประตูจากห้องอื่นมาถึงเลย (ผู้ชมเดินเข้าไม่ได้)
  const unreachable = (id: string) => {
    const idx = allRooms.findIndex((r) => r.id === id);
    if (idx <= 0) return false;
    return !allRooms.some((r) => r.id !== id && resolveDoors(allRooms, r).some((d) => d.to_room_id === id));
  };

  const doorCount = (r: LayoutRoom) => resolveDoors(allRooms, toRoom(r, exId)).length;

  return (
    <>
      <div className="admin-section-head">
        <div>
          <h2>ห้องจัดแสดงและประตู</h2>
          <p>สร้างห้องจัดแสดงเพิ่ม เลือกขนาดและรูปแบบ แล้วกำหนดเองว่าประตูอยู่ตรงไหนและพาไปห้องไหน</p>
        </div>
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">✓ {notice}</div>}

      {exhibitions.length > 1 && (
        <label className="admin-field lay-ex-pick">
          นิทรรศการ
          <select className="admin-select" value={exId} onChange={(e) => { setSelId(null); setExId(e.target.value); }}>
            {exhibitions.map((x) => (
              <option key={x.id} value={x.id}>{x.title}</option>
            ))}
          </select>
        </label>
      )}

      <div className="rm-grid">
        <section className="admin-card rm-list">
          <h3>ห้องทั้งหมด ({rooms.length})</h3>
          <div className="rm-cards">
            {rooms.map((r) => (
              <button key={r.id} type="button" className={r.id === selId ? 'rm-card is-on' : 'rm-card'} onClick={() => pick(r.id)}>
                <small>ชั้น {r.floor_level} · {r.is_custom ? 'สร้างเอง' : 'ห้องตัวอย่าง'}</small>
                <strong>{shortName(r.name)}</strong>
                <em>
                  {r.size_width}×{r.size_height} ม. · ประตู {doorCount(r)} บาน{r.doors === null ? ' (อัตโนมัติ)' : ''}
                </em>
                {unreachable(r.id) && <b className="rm-warn">⚠ ยังไม่มีประตูจากห้องอื่นมาห้องนี้</b>}
              </button>
            ))}
            <button type="button" className={creating ? 'rm-card rm-card-add is-on' : 'rm-card rm-card-add'} onClick={() => pick(NEW)}>
              <strong>＋ สร้างห้องใหม่</strong>
              <em>เลือกขนาดและรูปแบบ แล้วกำหนดประตูเอง</em>
            </button>
          </div>
        </section>

        <section className="admin-card rm-edit">
          {!selId && (
            <div className="lay-empty">
              <div className="lay-empty-ico" aria-hidden="true">🏛</div>
              <h3>เลือกห้อง หรือสร้างห้องใหม่</h3>
              <p>กดห้องทางซ้ายเพื่อแก้ไขประตู หรือกด “＋ สร้างห้องใหม่”</p>
              <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" onClick={() => pick(NEW)}>＋ สร้างห้องใหม่</button>
            </div>
          )}

          {selId && (creating || sel?.is_custom) && (
            <div className="lay-block rm-first">
              <h4><b>①</b> {creating ? 'รายละเอียดห้องใหม่' : 'รายละเอียดห้อง'}</h4>
              <label className="admin-field">
                ชื่อห้อง (ภาษาไทย)
                <input type="text" value={form.name.th} maxLength={200} placeholder="เช่น ห้องจัดแสดงพระราชพิธี" onChange={(e) => { setForm({ ...form, name: { ...form.name, th: e.target.value } }); setDirtyForm(true); }} />
              </label>
              <button type="button" className="admin-btn admin-btn-ghost rm-translate" disabled={busy || translating || !form.name.th.trim()} onClick={translateName}>
                {translating ? '⏳ กำลังแปลด้วย AI…' : '✨ แปลชื่อเป็นอังกฤษ + จีนด้วย AI'}
              </button>
              <details className="lay-more" open={langOpen} onToggle={(e) => setLangOpen((e.currentTarget as HTMLDetailsElement).open)}>
                <summary>🌐 ชื่อภาษาอังกฤษ / จีน (แก้ไขเองได้)</summary>
                <label className="admin-field">
                  English
                  <input type="text" value={form.name.en} onChange={(e) => { setForm({ ...form, name: { ...form.name, en: e.target.value } }); setDirtyForm(true); }} />
                </label>
                <label className="admin-field">
                  中文
                  <input type="text" value={form.name.zh} onChange={(e) => { setForm({ ...form, name: { ...form.name, zh: e.target.value } }); setDirtyForm(true); }} />
                </label>
              </details>

              <div className="rm-pick">
                <span>ชั้น</span>
                {[1, 2, 3].map((f) => (
                  <button key={f} type="button" className={form.floor === f ? 'is-on' : ''} onClick={() => { setForm({ ...form, floor: f }); setDirtyForm(true); }}>ชั้น {f}</button>
                ))}
              </div>

              <div className="rm-choices">
                {SIZES.map((s) => (
                  <button key={s.key} type="button" className={form.size === s.key ? 'is-on' : ''} onClick={() => { setForm({ ...form, size: s.key }); setDirtyForm(true); }}>
                    <b>ห้อง{s.label}</b>
                    <small>{s.w} × {s.d} เมตร</small>
                    <small>{s.hint}</small>
                  </button>
                ))}
              </div>
              <div className="rm-choices two">
                {STYLES.map((s) => (
                  <button key={s.key} type="button" className={form.style === s.key ? 'is-on' : ''} onClick={() => { setForm({ ...form, style: s.key }); setDirtyForm(true); }}>
                    <b>{s.label}</b>
                    <small>{s.hint}</small>
                  </button>
                ))}
              </div>

              <div className="lay-actions">
                {creating ? (
                  <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" disabled={busy || !form.name.th.trim()} onClick={createRoom}>
                    {busy ? 'กำลังสร้าง…' : '✔ สร้างห้อง'}
                  </button>
                ) : (
                  <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" disabled={busy || !dirtyForm || !form.name.th.trim()} onClick={saveForm}>
                    💾 บันทึกรายละเอียดห้อง
                  </button>
                )}
              </div>
            </div>
          )}

          {sel && selRoom && (
            <DoorEditor
              key={sel.id}
              room={selRoom}
              allRooms={allRooms}
              doors={doors}
              doorSel={doorSel}
              setDoorSel={setDoorSel}
              patchDoor={patchDoor}
              addDoor={addDoor}
              removeDoor={removeDoor}
              dirty={dirtyDoors}
              busy={busy}
              auto={autoDoors}
              onSave={saveDoors}
              onAuto={backToAuto}
              onDelete={sel.is_custom ? removeRoom : undefined}
              onWalls={setWalls}
              wallImagesEditor={<WallImagesEditor room={selRoom} busy={busy} onUpload={uploadWallImage} onClear={clearWallImage} num={sel.is_custom ? '④' : '③'} />}
              windowsEditor={
                <WindowEditor
                  room={selRoom}
                  doors={doors}
                  windows={windows}
                  sel={winSel}
                  setSel={setWinSel}
                  patch={patchWindow}
                  setCount={setWallCount}
                  setSize={setWallSize}
                  remove={removeWindow}
                  dirty={dirtyWin}
                  busy={busy}
                  custom={Array.isArray(sel.windows)}
                  onSave={saveWindows}
                  onAuto={windowsAuto}
                  num={sel.is_custom ? '③' : '②'}
                />
              }
              unreachable={unreachable(sel.id)}
            />
          )}
        </section>
      </div>
    </>
  );
}

interface DoorEditorProps {
  room: Room;
  allRooms: Room[];
  doors: DoorDef[];
  doorSel: number | null;
  setDoorSel: (i: number | null) => void;
  patchDoor: (i: number, p: Partial<DoorDef>) => void;
  addDoor: () => void;
  removeDoor: (i: number) => void;
  dirty: boolean;
  busy: boolean;
  auto: boolean;
  onSave: () => void;
  onAuto: () => void;
  onDelete?: () => void;
  onWalls: (patch: { show_niches?: boolean; show_windows?: boolean }) => void;
  windowsEditor: React.ReactNode;
  wallImagesEditor: React.ReactNode;
  unreachable: boolean;
}

function DoorEditor({ room, allRooms, doors, doorSel, setDoorSel, patchDoor, addDoor, removeDoor, dirty, busy, auto, onSave, onAuto, onDelete, onWalls, windowsEditor, wallImagesEditor, unreachable }: DoorEditorProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);
  const [view, setView] = useState<'top' | 'front'>('top');
  const [viewWall, setViewWall] = useState(3);
  const selWall = doorSel !== null ? doors[doorSel]?.wall : undefined;
  useEffect(() => {
    if (selWall !== undefined) setViewWall(selWall);
  }, [doorSel, selWall]);
  const walls = wallBasis(room);
  const openings = wallOpenings(room).openings;
  const M = 1.9;
  const w = room.size_width;
  const d = room.size_height;
  const x0 = room.position_x - w / 2;
  const z0 = room.position_z - d / 2;
  const others = allRooms.filter((r) => r.id !== room.id);
  const styleName = styleOf(room) === 'gallery' ? 'แกลเลอรีสมัยใหม่' : styleOf(room) === 'arched' ? 'โถงซุ้มโค้ง' : styleOf(room) === 'staircase' ? 'โถงบันได' : 'ห้องไม้';

  const move = (cx: number, cy: number) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = cx;
    pt.y = cy;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    if (view === 'front') {
      const half = walls[viewWall].length / 2 - 1.1;
      patchDoor(dragging.current!, { offset: Math.round(Math.max(-half, Math.min(half, p.x)) * 10) / 10 });
      return;
    }
    let best = 0;
    let bestD = Infinity;
    walls.forEach((b, i) => {
      const dist = Math.abs((p.x - b.cx) * b.nx + (p.y - b.cz) * b.nz);
      if (dist < bestD) {
        bestD = dist;
        best = i;
      }
    });
    const b = walls[best];
    const half = b.length / 2 - 1.1;
    const t = (p.x - b.cx) * b.ax + (p.y - b.cz) * b.az;
    patchDoor(dragging.current!, { wall: best, offset: Math.round(Math.max(-half, Math.min(half, t)) * 10) / 10 });
  };

  const along = (wall: number) => (wall === 1 || wall === 2 ? ['ด้านบน', 'กึ่งกลาง', 'ด้านล่าง'] : ['ด้านซ้าย', 'กึ่งกลาง', 'ด้านขวา']);
  // ปลายผนังตามที่เห็นบนแผนผัง (ตรงกับหน้าจัดวางภาพ)
  const endOffset = (wall: number, which: number) => {
    const half = walls[wall].length / 2 - 2;
    return Math.round([1, -1, 1, -1][wall] * (which - 1) * half * 10) / 10;
  };

  const nicheCapable = styleOf(room) === 'arched';
  const hasNiches = nicheCapable && room.show_niches !== false;

  return (
    <>
      <div className={room.is_custom ? 'lay-block' : 'lay-block rm-first'}>
        <h4><b>{room.is_custom ? '②' : '①'}</b> ซุ้มโค้งของห้องนี้</h4>
        <div className="rm-feature">
          <div>
            <b>🏛 ซุ้มโค้งกลางผนังซ้าย-ขวา</b>
            <small>{!nicheCapable ? 'ห้องแบบนี้ไม่มีซุ้มโค้งอยู่แล้ว' : hasNiches ? 'มีซุ้มทางเดินโค้ง (ของตกแต่ง ไม่ใช่ประตู)' : 'ผนังเรียบ ไม่มีซุ้มโค้ง'}</small>
          </div>
          <div className="rm-pick">
            <button type="button" className={hasNiches ? 'is-on' : ''} disabled={busy || !nicheCapable} onClick={() => onWalls({ show_niches: true })}>มี</button>
            <button type="button" className={!hasNiches ? 'is-on' : ''} disabled={busy || !nicheCapable} onClick={() => onWalls({ show_niches: false })}>ไม่มี</button>
          </div>
        </div>
      </div>

      {windowsEditor}

      {wallImagesEditor}

      <div className="lay-block">
        <h4><b>{room.is_custom ? '⑤' : '④'}</b> ประตูของห้องนี้ <small className="admin-muted">({styleName} {room.size_width}×{room.size_height} ม.)</small></h4>
        {unreachable && <div className="admin-alert admin-alert-error">⚠ ยังไม่มีประตูจากห้องอื่นมาห้องนี้ ผู้ชมจะเดินเข้ามาไม่ได้ — เปิดห้องอื่นแล้วเพิ่มประตูที่พามาห้องนี้</div>}
        {auto && (
          <p className="lay-hint">
            ห้องนี้ใช้ <b>ประตูอัตโนมัติ</b> (ไปห้องก่อนหน้า/ถัดไป) ถ้าต้องการกำหนดเอง แก้ไขรายการด้านล่างแล้วกดบันทึก ระบบจะเปลี่ยนเป็นแบบกำหนดเอง
          </p>
        )}
        <div className="lay-viewtoggle rm-viewtoggle" role="tablist" aria-label="มุมมอง">
          <button type="button" role="tab" aria-selected={view === 'top'} className={view === 'top' ? 'is-on' : ''} onClick={() => setView('top')}>🗺 แผนผังห้อง</button>
          <button type="button" role="tab" aria-selected={view === 'front'} className={view === 'front' ? 'is-on' : ''} onClick={() => setView('front')}>🖼 ดูทีละผนัง (มองจากด้านหน้า)</button>
        </div>
        {view === 'front' ? (
          <>
            <div className="lay-wallnav" role="tablist" aria-label="เลือกผนัง">
              {[0, 1, 2, 3].map((wi) => (
                <button key={wi} type="button" role="tab" aria-selected={viewWall === wi} className={viewWall === wi ? 'is-on' : ''} onClick={() => setViewWall(wi)}>
                  {WALL_LABEL[wi]}
                  <small>{doors.filter((d) => d.wall === wi).length} ประตู</small>
                </button>
              ))}
            </div>
            <p className="lay-tip">🧍 ยืนหน้าผนังแล้วมองตรง ๆ ตามขนาดจริง · <b>ลากประตูไปซ้าย-ขวา</b> เพื่อเลื่อนตำแหน่ง · แถบฟ้า = หน้าต่างบนผนังจริง</p>
            <FrontView
              svgRef={svgRef}
              room={room}
              wall={viewWall}
              doors={doors}
              doorSel={doorSel}
              allRooms={allRooms}
              onPick={(i) => { setDoorSel(i); dragging.current = i; }}
              onMove={move}
              onUp={() => (dragging.current = null)}
            />
          </>
        ) : (
          <>
        <p className="lay-tip">👆 <b>ลากประตู</b> (สี่เหลี่ยมทอง) ไปวางบนผนังที่ต้องการ · กดเพื่อเลือก · แถบฟ้า = หน้าต่างบนผนังจริง</p>
  
          <svg
            ref={svgRef}
            className="lay-plan"
            viewBox={`${x0 - M} ${z0 - M} ${w + M * 2} ${d + M * 2}`}
            onPointerMove={(e) => dragging.current !== null && move(e.clientX, e.clientY)}
            onPointerUp={() => (dragging.current = null)}
            onPointerLeave={() => (dragging.current = null)}
          >
            <rect x={x0} y={z0} width={w} height={d} fill="#693047" stroke="#e18ca5" strokeWidth={0.16} />
            {openings.map((list, wi) =>
              list
                .filter((o) => o.kind === 'window')
                .map((o, k) => {
                  const b = walls[wi];
                  const [wx, wz] = wallPoint(b, o.u, 0.02);
                  const h = b.ax !== 0;
                  return <rect key={`w${wi}-${k}`} className="lay-ghost-win" x={wx - (h ? o.w / 2 : 0.1)} y={wz - (h ? 0.1 : o.w / 2)} width={h ? o.w : 0.2} height={h ? 0.2 : o.w} rx={0.05} />;
                })
            )}
            <text x={x0 + w / 2} y={z0 - 0.75} textAnchor="middle" className="lay-wall-label">⬆ ผนังหลัง</text>
            <text x={x0 + w / 2} y={z0 + d + 1.45} textAnchor="middle" className="lay-wall-label">⬇ ผนังหน้า</text>
            <text x={x0 - 0.8} y={z0 + d / 2} textAnchor="middle" className="lay-wall-label" transform={`rotate(-90 ${x0 - 0.8} ${z0 + d / 2})`}>⬅ ผนังซ้าย</text>
            <text x={x0 + w + 1.3} y={z0 + d / 2} textAnchor="middle" className="lay-wall-label" transform={`rotate(90 ${x0 + w + 1.3} ${z0 + d / 2})`}>ผนังขวา ➡</text>
            <text x={x0 + w / 2} y={z0 + d / 2} textAnchor="middle" className="lay-center-label">{shortName(room.name).slice(0, 18)}</text>
            {doors.map((dr, i) => {
              const b = walls[dr.wall];
              const [dx, dz] = wallPoint(b, dr.offset, 0.3);
              const h = b.ax !== 0;
              const on = doorSel === i;
              const to = allRooms.find((r) => r.id === dr.to_room_id);
              return (
                <g
                  key={i}
                  className="lay-item"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture?.(e.pointerId);
                    setDoorSel(i);
                    dragging.current = i;
                  }}
                >
                  <rect x={dx - (h ? 0.85 : 0.35)} y={dz - (h ? 0.35 : 0.85)} width={h ? 1.7 : 0.7} height={h ? 0.7 : 1.7} rx={0.1} fill={on ? '#f1b5c7' : '#e18ca5'} stroke={on ? '#ffffff' : '#803454'} strokeWidth={on ? 0.12 : 0.06} />
                  <text x={dx + b.nx * 1.0} y={dz + b.nz * 1.0 + 0.12} textAnchor="middle" className="rm-door-label">{i + 1}{to ? ` → ${shortName(to.name).slice(0, 10)}` : ''}</text>
                </g>
              );
            })}
          </svg>
          </>
        )}

        <div className="rm-doors">
          {doors.length === 0 && <p className="lay-hint">ห้องนี้ยังไม่มีประตู (ผู้ชมจะออกจากห้องนี้ไม่ได้) กด “＋ เพิ่มประตู” เพื่อสร้างประตูบานแรก</p>}
          {doors.map((dr, i) => (
            <div key={i} className={doorSel === i ? 'rm-door is-on' : 'rm-door'} onClick={() => setDoorSel(i)}>
              <div className="rm-door-head">
                <b>ประตูที่ {i + 1}</b>
                <button type="button" className="rm-door-del" onClick={(e) => { e.stopPropagation(); removeDoor(i); }}>🗑 ลบประตูนี้</button>
              </div>
              <label className="admin-field">
                พาไปห้อง
                <select className="admin-select" value={dr.to_room_id} onChange={(e) => patchDoor(i, { to_room_id: e.target.value })}>
                  {others.map((r) => (
                    <option key={r.id} value={r.id}>ชั้น {r.floor_level} · {shortName(r.name)}</option>
                  ))}
                </select>
              </label>
              <div className="rm-pick">
                <span>อยู่ผนัง</span>
                {[0, 1, 2, 3].map((wi) => (
                  <button key={wi} type="button" className={dr.wall === wi ? 'is-on' : ''} onClick={() => patchDoor(i, { wall: wi, offset: 0 })}>{WALL_LABEL[wi]}</button>
                ))}
              </div>
              <div className="rm-pick">
                <span>ตำแหน่ง</span>
                {along(dr.wall).map((label, which) => (
                  <button key={label} type="button" className={Math.abs(dr.offset - endOffset(dr.wall, which)) < 0.35 ? 'is-on' : ''} onClick={() => patchDoor(i, { offset: endOffset(dr.wall, which) })}>{label}</button>
                ))}
              </div>
            </div>
          ))}
          <button type="button" className="admin-btn admin-btn-ghost" onClick={addDoor}>＋ เพิ่มประตู</button>
        </div>
      </div>

      <div className="lay-savebar">
        <div className="lay-savebar-top">
          <span className={dirty ? 'lay-dirty is-on' : 'lay-dirty'}>{dirty ? '● ประตูยังไม่ได้บันทึก' : 'ยังไม่มีการแก้ไขประตู'}</span>
          <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" disabled={busy || !dirty} onClick={onSave}>
            {busy ? 'กำลังบันทึก…' : '💾 บันทึกประตู'}
          </button>
        </div>
        <div className="lay-links">
          {!room.is_custom && !auto && <button type="button" disabled={busy} onClick={onAuto}>↩ กลับไปใช้ประตูอัตโนมัติ</button>}
          {onDelete && <button type="button" className="is-danger" disabled={busy} onClick={onDelete}>🗑 ลบห้องนี้ถาวร</button>}
        </div>
      </div>
    </>
  );
}

interface FrontProps {
  svgRef: React.RefObject<SVGSVGElement>;
  room: Room;
  wall: number;
  doors: DoorDef[];
  doorSel: number | null;
  allRooms: Room[];
  onPick: (i: number) => void;
  onMove: (clientX: number, clientY: number) => void;
  onUp: () => void;
}

/** มองผนังตรง ๆ จากในห้อง (ขนาดจริงเป็นเมตร): ซ้าย-ขวาตรงกับที่ผู้ชมเห็นเมื่อยืนหันหน้าเข้าผนัง */
function FrontView({ svgRef, room, wall, doors, doorSel, allRooms, onPick, onMove, onUp }: FrontProps) {
  const dragging = useRef(false);
  const b = wallBasis(room)[wall];
  const L = b.length;
  const H = heightOf(styleOf(room));
  const PAD = 0.9;
  const openings = wallOpenings(room).openings[wall];
  return (
    <svg
      ref={svgRef}
      className="lay-elev"
      viewBox={`${-L / 2 - PAD} ${-H - 0.5} ${L + PAD * 2} ${H + 1.4}`}
      onPointerMove={(e) => dragging.current && onMove(e.clientX, e.clientY)}
      onPointerUp={() => { dragging.current = false; onUp(); }}
      onPointerLeave={() => { dragging.current = false; onUp(); }}
    >
      <defs>
        <pattern id="rm-wallpat" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
          <rect width="0.5" height="0.5" fill="#823f5a" />
          <path d="M0.5 0V0.5" stroke="#914263" strokeWidth="0.03" />
        </pattern>
      </defs>
      <rect x={-L / 2} y={-H} width={L} height={H} fill="url(#rm-wallpat)" stroke="#e18ca5" strokeWidth={0.05} />
      <rect x={-L / 2} y={-1.1} width={L} height={1.1} className="lay-ghost-wainscot" />
      <line x1={-L / 2} x2={L / 2} y1={-1.1} y2={-1.1} className="lay-ghost-line" />
      <rect x={-L / 2} y={-0.12} width={L} height={0.12} fill="#8c4a65" />
      <rect x={-L / 2} y={0} width={L} height={0.35} fill="#6c354c" />
      {Array.from({ length: Math.floor(H) + 1 }, (_, k) => (
        <g key={k}>
          <line x1={-L / 2 - 0.15} x2={-L / 2} y1={-k} y2={-k} stroke="#e1bbd1" strokeWidth={0.04} />
          <text x={-L / 2 - 0.22} y={-k + 0.1} textAnchor="end" className="lay-elev-tick">{k} ม.</text>
        </g>
      ))}
      <g opacity={0.35} transform={`translate(${L / 2 - 0.9} 0)`}>
        <circle cx={0} cy={-1.57} r={0.13} fill="#e1bbd1" />
        <rect x={-0.2} y={-1.42} width={0.4} height={0.75} rx={0.12} fill="#e1bbd1" />
        <rect x={-0.17} y={-0.7} width={0.14} height={0.7} fill="#e1bbd1" />
        <rect x={0.03} y={-0.7} width={0.14} height={0.7} fill="#e1bbd1" />
        <text x={0} y={0.62} textAnchor="middle" className="lay-elev-tick">คน 1.7 ม.</text>
      </g>
      {openings.map((o, k) => {
        const r = o.w / 2;
        const spring = o.y1 - r;
        const d = o.kind === 'door' ? `M${o.u - r} ${-o.y0} V${-o.y1} H${o.u + r} V${-o.y0} Z` : `M${o.u - r} ${-o.y0} V${-spring} A${r} ${r} 0 0 1 ${o.u + r} ${-spring} V${-o.y0} Z`;
        return (
          <g key={`op${k}`} className="lay-ghost">
            <path d={d} />
            <text x={o.u} y={-(o.y0 + o.y1) / 2} textAnchor="middle">{o.kind === 'window' ? 'หน้าต่าง' : o.kind === 'door' ? 'ประตูตกแต่ง' : 'ซุ้มโค้ง'}</text>
          </g>
        );
      })}
      {doors.map((dr, i) => {
        if (dr.wall !== wall) return null;
        const on = doorSel === i;
        const to = allRooms.find((r) => r.id === dr.to_room_id);
        return (
          <g
            key={i}
            className="lay-item"
            onPointerDown={(e) => {
              e.preventDefault();
              (e.currentTarget.ownerSVGElement as SVGSVGElement).setPointerCapture?.(e.pointerId);
              dragging.current = true;
              onPick(i);
            }}
          >
            <rect x={dr.offset - 0.75} y={-2.7} width={1.5} height={2.7} rx={0.05} fill="#9a4568" stroke={on ? '#ffffff' : '#e18ca5'} strokeWidth={on ? 0.1 : 0.06} />
            <line x1={dr.offset} x2={dr.offset} y1={-2.7} y2={0} stroke="#6b2c47" strokeWidth={0.05} />
            <rect x={dr.offset - 0.62} y={-2.62} width={1.24} height={0.35} fill="#dbc8d3" opacity={0.7} />
            {on && <rect x={dr.offset - 0.9} y={-2.9} width={1.8} height={3.1} rx={0.1} fill="none" stroke="#e18ca5" strokeWidth={0.07} className="lay-glow" />}
            <circle cx={dr.offset} cy={-1.35} r={0.3} fill="rgba(98, 38, 64,0.8)" stroke="#e18ca5" strokeWidth={0.05} />
            <text x={dr.offset} y={-1.25} textAnchor="middle" className="rm-door-label" style={{ fontSize: '0.32px' }}>{i + 1}</text>
            <text x={dr.offset} y={-3.0} textAnchor="middle" className="lay-elev-tick">→ {to ? shortName(to.name).slice(0, 18) : '?'}</text>
          </g>
        );
      })}
      {!doors.some((d) => d.wall === wall) && <text x={0} y={-H / 2} textAnchor="middle" className="lay-elev-empty">ผนังนี้ยังไม่มีประตู — กด “＋ เพิ่มประตู” แล้วเลือกผนังนี้</text>}
    </svg>
  );
}

const WIN_SIZES: [number, string][] = [
  [1.0, 'เล็ก'],
  [1.3, 'กลาง'],
  [1.8, 'ใหญ่'],
];
const SILL = 1.3;

interface WindowEditorProps {
  room: Room;
  doors: DoorDef[];
  windows: WindowDef[];
  sel: number | null;
  setSel: (i: number | null) => void;
  patch: (i: number, p: Partial<WindowDef>) => void;
  setCount: (wall: number, n: number) => void;
  setSize: (wall: number, width: number) => void;
  remove: (i: number) => void;
  dirty: boolean;
  busy: boolean;
  custom: boolean;
  onSave: () => void;
  onAuto: () => void;
  num: string;
}

/** วางหน้าต่างเอง: ลากบนแผนผังห้อง หรือมองทีละผนังจากด้านหน้า (ขนาดจริง) */
function WindowEditor({ room, doors, windows, sel, setSel, patch, setCount, setSize, remove, dirty, busy, custom, onSave, onAuto, num }: WindowEditorProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef<number | null>(null);
  const [view, setView] = useState<'top' | 'front'>('top');
  const [viewWall, setViewWall] = useState(0);
  const selWall = sel !== null ? windows[sel]?.wall : undefined;
  useEffect(() => {
    if (selWall !== undefined) setViewWall(selWall);
  }, [sel, selWall]);
  const walls = wallBasis(room);
  const H = heightOf(styleOf(room));
  // ลายน้ำ: สิ่งที่ไม่ใช่หน้าต่าง (ซุ้มโค้ง/ประตูตกแต่ง) ของห้องจริง
  const fixtures = wallOpenings({ ...room, windows: [] }).openings;
  const M = 1.9;
  const w = room.size_width;
  const d = room.size_height;
  const x0 = room.position_x - w / 2;
  const z0 = room.position_z - d / 2;
  const half = (wall: number) => walls[wall].length / 2 - 1.0;

  const toWorld = (cx: number, cy: number) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = cx;
    pt.y = cy;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  };
  const move = (cx: number, cy: number) => {
    const i = dragging.current;
    if (i === null) return;
    const p = toWorld(cx, cy);
    if (view === 'front') {
      const h = half(viewWall);
      patch(i, { offset: Math.round(Math.max(-h, Math.min(h, p.x)) * 10) / 10 });
      return;
    }
    let best = 0;
    let bestD = Infinity;
    walls.forEach((b, wi) => {
      const dist = Math.abs((p.x - b.cx) * b.nx + (p.y - b.cz) * b.nz);
      if (dist < bestD) {
        bestD = dist;
        best = wi;
      }
    });
    const b = walls[best];
    const t = (p.x - b.cx) * b.ax + (p.y - b.cz) * b.az;
    const h = half(best);
    patch(i, { wall: best, offset: Math.round(Math.max(-h, Math.min(h, t)) * 10) / 10 });
  };
  const along = (wall: number) => (wall === 1 || wall === 2 ? ['ด้านบน', 'กึ่งกลาง', 'ด้านล่าง'] : ['ด้านซ้าย', 'กึ่งกลาง', 'ด้านขวา']);
  const endOffset = (wall: number, which: number) => Math.round([1, -1, 1, -1][wall] * (which - 1) * (walls[wall].length / 2 - 2) * 10) / 10;

  const onDown = (e: React.PointerEvent, i: number) => {
    e.preventDefault();
    ((e.currentTarget as SVGGElement).ownerSVGElement as SVGSVGElement).setPointerCapture?.(e.pointerId);
    setSel(i);
    dragging.current = i;
  };
  const archPath = (u: number, wdt: number) => {
    const r = wdt / 2;
    const spring = H - 0.5 - r;
    return `M${u - r} ${-SILL} V${-spring} A${r} ${r} 0 0 1 ${u + r} ${-spring} V${-SILL} Z`;
  };
  const L = walls[viewWall].length;

  return (
    <div className="lay-block">
      <h4><b>{num}</b> หน้าต่างของห้องนี้ <small className="admin-muted">({windows.length} บาน{custom ? ' · กำหนดเอง' : ' · ตามแบบห้อง'})</small></h4>
      <div className="rm-easy">
        <p className="lay-hint">① <b>ตั้งจำนวนหน้าต่างของแต่ละผนัง</b> ระบบเรียงให้เท่ากันเอง (ตั้งเป็น 0 = ผนังทึบ)</p>
        {[0, 1, 2, 3].map((wi) => {
          const list = windows.filter((x) => x.wall === wi);
          const n = list.length;
          const width = list[0]?.width ?? 1.3;
          return (
            <div key={wi} className="rm-easyrow">
              <span className="rm-easywall">{WALL_LABEL[wi]}</span>
              <div className="rm-stepper">
                <button type="button" disabled={busy || n <= 0} onClick={() => setCount(wi, n - 1)} aria-label="ลด">−</button>
                <b>{n}</b>
                <button type="button" disabled={busy || n >= 8} onClick={() => setCount(wi, n + 1)} aria-label="เพิ่ม">＋</button>
              </div>
              <div className="rm-pick rm-easysize">
                {WIN_SIZES.map(([v, label]) => (
                  <button key={label} type="button" disabled={n === 0} className={n > 0 && Math.abs(width - v) < 0.05 ? 'is-on' : ''} onClick={() => setSize(wi, v)}>{label}</button>
                ))}
              </div>
            </div>
          );
        })}
        <p className="lay-hint">② ดูผลและ <b>ลากหน้าต่างบนภาพ</b> เพื่อขยับเองได้ (ไม่จำเป็นต้องทำ)</p>
      </div>

      <div className="lay-viewtoggle rm-viewtoggle" role="tablist" aria-label="มุมมองหน้าต่าง">
        <button type="button" role="tab" aria-selected={view === 'top'} className={view === 'top' ? 'is-on' : ''} onClick={() => setView('top')}>🗺 แผนผังห้อง</button>
        <button type="button" role="tab" aria-selected={view === 'front'} className={view === 'front' ? 'is-on' : ''} onClick={() => setView('front')}>🖼 ดูทีละผนัง (มองจากด้านหน้า)</button>
      </div>

      {view === 'front' && (
        <div className="lay-wallnav" role="tablist" aria-label="เลือกผนัง">
          {[0, 1, 2, 3].map((wi) => (
            <button key={wi} type="button" role="tab" aria-selected={viewWall === wi} className={viewWall === wi ? 'is-on' : ''} onClick={() => setViewWall(wi)}>
              {WALL_LABEL[wi]}
              <small>{windows.filter((x) => x.wall === wi).length} บาน</small>
            </button>
          ))}
        </div>
      )}
      <p className="lay-tip">👆 <b>ลากหน้าต่าง</b> (สีฟ้า) {view === 'front' ? 'ไปซ้าย-ขวาตามผนัง' : 'ไปวางบนผนังที่ต้องการ'} · กดเพื่อเลือก · เส้นประสีทอง = ประตู</p>

      {view === 'top' ? (
        <svg
          ref={svgRef}
          className="lay-plan"
          viewBox={`${x0 - M} ${z0 - M} ${w + M * 2} ${d + M * 2}`}
          onPointerMove={(e) => dragging.current !== null && move(e.clientX, e.clientY)}
          onPointerUp={() => (dragging.current = null)}
          onPointerLeave={() => (dragging.current = null)}
        >
          <rect x={x0} y={z0} width={w} height={d} fill="#693047" stroke="#e18ca5" strokeWidth={0.16} />
          <text x={x0 + w / 2} y={z0 - 0.75} textAnchor="middle" className="lay-wall-label">⬆ ผนังหลัง</text>
          <text x={x0 + w / 2} y={z0 + d + 1.45} textAnchor="middle" className="lay-wall-label">⬇ ผนังหน้า</text>
          <text x={x0 - 0.8} y={z0 + d / 2} textAnchor="middle" className="lay-wall-label" transform={`rotate(-90 ${x0 - 0.8} ${z0 + d / 2})`}>⬅ ผนังซ้าย</text>
          <text x={x0 + w + 1.3} y={z0 + d / 2} textAnchor="middle" className="lay-wall-label" transform={`rotate(90 ${x0 + w + 1.3} ${z0 + d / 2})`}>ผนังขวา ➡</text>
          <text x={x0 + w / 2} y={z0 + d / 2} textAnchor="middle" className="lay-center-label">{shortName(room.name).slice(0, 18)}</text>
          {fixtures.map((list, wi) =>
            list.map((o, k) => {
              const b = walls[wi];
              const [fx, fz] = wallPoint(b, o.u, 0.22);
              const h = b.ax !== 0;
              return (
                <g key={`fx${wi}-${k}`} className="lay-fixture">
                  <rect x={fx - (h ? o.w / 2 : 0.22)} y={fz - (h ? 0.22 : o.w / 2)} width={h ? o.w : 0.45} height={h ? 0.45 : o.w} rx={0.06} />
                </g>
              );
            })
          )}
          {doors.map((dr, i) => {
            const b = walls[dr.wall];
            const [dx, dz] = wallPoint(b, dr.offset, 0.22);
            const h = b.ax !== 0;
            return <rect key={`dr${i}`} x={dx - (h ? 0.75 : 0.22)} y={dz - (h ? 0.22 : 0.75)} width={h ? 1.5 : 0.45} height={h ? 0.45 : 1.5} rx={0.06} fill="rgba(225, 140, 165,0.18)" stroke="#e18ca5" strokeWidth={0.05} strokeDasharray="0.15 0.1" pointerEvents="none" />;
          })}
          {windows.map((wd, i) => {
            const b = walls[wd.wall];
            const [wx, wz] = wallPoint(b, wd.offset, 0.17);
            const h = b.ax !== 0;
            const on = sel === i;
            return (
              <g key={i} className="lay-item" onPointerDown={(e) => onDown(e, i)}>
                <rect x={wx - (h ? wd.width / 2 : 0.18)} y={wz - (h ? 0.18 : wd.width / 2)} width={h ? wd.width : 0.36} height={h ? 0.36 : wd.width} rx={0.08} fill={on ? '#f0c7de' : '#e1e6cb'} stroke={on ? '#ffffff' : '#ad3567'} strokeWidth={on ? 0.1 : 0.05} />
                <text x={wx + b.nx * 0.7} y={wz + b.nz * 0.7 + 0.12} textAnchor="middle" className="rm-door-label">{i + 1}</text>
              </g>
            );
          })}
        </svg>
      ) : (
        <svg
          ref={svgRef}
          className="lay-elev"
          viewBox={`${-L / 2 - 0.9} ${-H - 0.5} ${L + 1.8} ${H + 1.4}`}
          onPointerMove={(e) => dragging.current !== null && move(e.clientX, e.clientY)}
          onPointerUp={() => (dragging.current = null)}
          onPointerLeave={() => (dragging.current = null)}
        >
          <defs>
            <pattern id="rm-wallpat2" width="0.5" height="0.5" patternUnits="userSpaceOnUse">
              <rect width="0.5" height="0.5" fill="#823f5a" />
              <path d="M0.5 0V0.5" stroke="#914263" strokeWidth="0.03" />
            </pattern>
          </defs>
          <rect x={-L / 2} y={-H} width={L} height={H} fill="url(#rm-wallpat2)" stroke="#e18ca5" strokeWidth={0.05} />
          <rect x={-L / 2} y={-1.1} width={L} height={1.1} className="lay-ghost-wainscot" />
          <line x1={-L / 2} x2={L / 2} y1={-1.1} y2={-1.1} className="lay-ghost-line" />
          <rect x={-L / 2} y={-0.12} width={L} height={0.12} fill="#8c4a65" />
          {Array.from({ length: Math.floor(H) + 1 }, (_, k) => (
            <g key={k}>
              <line x1={-L / 2 - 0.15} x2={-L / 2} y1={-k} y2={-k} stroke="#e1bbd1" strokeWidth={0.04} />
              <text x={-L / 2 - 0.22} y={-k + 0.1} textAnchor="end" className="lay-elev-tick">{k} ม.</text>
            </g>
          ))}
          <g opacity={0.35} transform={`translate(${L / 2 - 0.9} 0)`}>
            <circle cx={0} cy={-1.57} r={0.13} fill="#e1bbd1" />
            <rect x={-0.2} y={-1.42} width={0.4} height={0.75} rx={0.12} fill="#e1bbd1" />
            <rect x={-0.17} y={-0.7} width={0.14} height={0.7} fill="#e1bbd1" />
            <rect x={0.03} y={-0.7} width={0.14} height={0.7} fill="#e1bbd1" />
            <text x={0} y={0.62} textAnchor="middle" className="lay-elev-tick">คน 1.7 ม.</text>
          </g>
          {fixtures[viewWall].map((o, k) => {
            const r = o.w / 2;
            const spring = o.y1 - r;
            const dd = o.kind === 'door' ? `M${o.u - r} ${-o.y0} V${-o.y1} H${o.u + r} V${-o.y0} Z` : `M${o.u - r} ${-o.y0} V${-spring} A${r} ${r} 0 0 1 ${o.u + r} ${-spring} V${-o.y0} Z`;
            return (
              <g key={`fx${k}`} className="lay-ghost">
                <path d={dd} />
                <text x={o.u} y={-(o.y0 + o.y1) / 2} textAnchor="middle">{o.kind === 'door' ? 'ประตูตกแต่ง' : 'ซุ้มโค้ง'}</text>
              </g>
            );
          })}
          {doors
            .filter((dr) => dr.wall === viewWall)
            .map((dr, i) => (
              <rect key={`dr${i}`} x={dr.offset - 0.75} y={-2.7} width={1.5} height={2.7} rx={0.05} fill="rgba(225, 140, 165,0.18)" stroke="#e18ca5" strokeWidth={0.05} strokeDasharray="0.15 0.1" pointerEvents="none" />
            ))}
          {windows.map((wd, i) => {
            if (wd.wall !== viewWall) return null;
            const on = sel === i;
            return (
              <g key={i} className="lay-item" onPointerDown={(e) => onDown(e, i)}>
                <path d={archPath(wd.offset, wd.width)} fill={on ? 'rgba(240, 199, 222,0.6)' : 'rgba(225, 230, 203,0.4)'} stroke={on ? '#ffffff' : '#e1e6cb'} strokeWidth={on ? 0.1 : 0.06} />
                <text x={wd.offset} y={-SILL - 0.5} textAnchor="middle" className="rm-door-label" style={{ fontSize: '0.34px' }}>{i + 1}</text>
                <text x={wd.offset} y={-SILL + 0.45} textAnchor="middle" className="lay-elev-tick">กว้าง {wd.width.toFixed(1)} ม.</text>
              </g>
            );
          })}
          {!windows.some((x) => x.wall === viewWall) && <text x={0} y={-H / 2} textAnchor="middle" className="lay-elev-empty">ผนังนี้ไม่มีหน้าต่าง (ผนังทึบ)</text>}
        </svg>
      )}

      {sel !== null && windows[sel] ? (
        <div className="rm-door is-on rm-onewin">
          <div className="rm-door-head">
            <b>ปรับเฉพาะหน้าต่างบานที่ {sel + 1}</b>
            <span>
              <button type="button" className="rm-door-del" onClick={() => remove(sel)}>🗑 ลบบานนี้</button>
              {' · '}
              <button type="button" className="rm-door-del rm-close" onClick={() => setSel(null)}>ปิด</button>
            </span>
          </div>
          <div className="rm-pick">
            <span>อยู่ผนัง</span>
            {[0, 1, 2, 3].map((wi) => (
              <button key={wi} type="button" className={windows[sel].wall === wi ? 'is-on' : ''} onClick={() => patch(sel, { wall: wi, offset: 0 })}>{WALL_LABEL[wi]}</button>
            ))}
          </div>
          <div className="rm-pick">
            <span>ตำแหน่ง</span>
            {along(windows[sel].wall).map((label, which) => (
              <button key={label} type="button" className={Math.abs(windows[sel].offset - endOffset(windows[sel].wall, which)) < 0.35 ? 'is-on' : ''} onClick={() => patch(sel, { offset: endOffset(windows[sel].wall, which) })}>{label}</button>
            ))}
          </div>
          <div className="rm-pick">
            <span>ขนาด</span>
            {WIN_SIZES.map(([v, label]) => (
              <button key={label} type="button" className={Math.abs(windows[sel].width - v) < 0.05 ? 'is-on' : ''} onClick={() => patch(sel, { width: v })}>{label}</button>
            ))}
          </div>
        </div>
      ) : (
        <p className="lay-hint">💡 อยากขยับ/ปรับขนาดเฉพาะบาน: กดที่หน้าต่างบนภาพด้านบน</p>
      )}

      <div className="rm-winsave">
        <span className={dirty ? 'lay-dirty is-on' : 'lay-dirty'}>{dirty ? '● หน้าต่างยังไม่ได้บันทึก' : 'ยังไม่มีการแก้ไขหน้าต่าง'}</span>
        <div className="lay-actions">
          {custom && <button type="button" className="admin-btn admin-btn-ghost" disabled={busy} onClick={onAuto}>↩ กลับไปใช้หน้าต่างตามแบบห้อง</button>}
          <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" disabled={busy || !dirty} onClick={onSave}>
            {busy ? 'กำลังบันทึก…' : '💾 บันทึกหน้าต่าง'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface WallImagesProps {
  room: Room;
  busy: boolean;
  onUpload: (wall: number, file: File) => void;
  onClear: (wall: number) => void;
  num: string;
}

/** ภาพพื้นหลังของผนังแต่ละด้าน: เลือกรูปให้คลุมผนังทั้งด้าน (หน้าต่างและประตูยังอยู่) */
/** ขนาดที่แนะนำของภาพพื้นหลังผนัง: ประมาณ 200 พิกเซลต่อเมตร (สูงสุด 4096 พิกเซลด้านยาว) ตามสัดส่วนผนังจริง */
function wallRecommend(room: Room, wall: number) {
  const L = wallBasis(room)[wall].length;
  const H = heightOf(styleOf(room));
  const aspect = L / H;
  let w = Math.round((L * 200) / 100) * 100;
  if (w > 4096) w = 4096;
  const h = Math.round(w / aspect / 10) * 10;
  return { L, H, aspect, w, h };
}

function WallImageCard({ room, wall, url, busy, onPick, onClear }: { room: Room; wall: number; url?: string | null; busy: boolean; onPick: () => void; onClear: () => void }) {
  const rec = wallRecommend(room, wall);
  const dim = useImageSize(url);
  let advice: { ok: boolean; text: string } | null = null;
  if (dim) {
    const diff = Math.abs(dim.w / dim.h - rec.aspect) / rec.aspect;
    const stretch = Math.round(diff > 0.01 ? (Math.max(dim.w / dim.h, rec.aspect) / Math.min(dim.w / dim.h, rec.aspect) - 1) * 100 : 0);
    if (dim.w < rec.w * 0.5) advice = { ok: false, text: `ความละเอียดค่อนข้างต่ำ อาจเบลอเมื่อเข้าใกล้ผนัง (ควรกว้างอย่างน้อย ~${Math.round(rec.w * 0.5)} px)` };
    else if (stretch >= 8) advice = { ok: false, text: `สัดส่วนต่างจากผนัง ภาพจะถูกยืดให้เต็มผนัง เพี้ยนประมาณ ${stretch}% (ควรทำภาพสัดส่วน ${rec.aspect.toFixed(1)}:1)` };
    else advice = { ok: true, text: 'ขนาดและสัดส่วนเหมาะสม' };
  }
  return (
    <div className={url ? 'rm-wallimg has-img' : 'rm-wallimg'}>
      <div className="rm-wallimg-thumb">{url ? <img src={url} alt="" /> : <span>ผนังปูนปกติ</span>}</div>
      <b>{WALL_LABEL[wall]} <small className="admin-muted">({rec.L.toFixed(0)}×{rec.H.toFixed(1)} ม.)</small></b>
      <small className="rm-sizehint">📐 ขนาดที่แนะนำ <b>{rec.w}×{rec.h} พิกเซล</b> (สัดส่วน {rec.aspect.toFixed(1)}:1)</small>
      {url && (
        <small className="rm-sizehint">
          🖼 ภาพที่ใช้อยู่ <b>{dim ? `${dim.w}×${dim.h} พิกเซล` : '…'}</b>
          {advice && <span className={advice.ok ? 'rm-adv-ok' : 'rm-adv-warn'}> · {advice.ok ? '✓' : '⚠'} {advice.text}</span>}
        </small>
      )}
      <div className="rm-wallimg-btns">
        <button type="button" className="admin-btn admin-btn-ghost" disabled={busy} onClick={onPick}>{url ? '📁 เปลี่ยนรูป' : '📁 เลือกรูป'}</button>
        {url && <button type="button" className="rm-door-del" disabled={busy} onClick={onClear}>🗑 เอาออก</button>}
      </div>
    </div>
  );
}

function WallImagesEditor({ room, busy, onUpload, onClear, num }: WallImagesProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const pending = useRef<number>(0);
  return (
    <div className="lay-block">
      <h4><b>{num}</b> ภาพพื้นหลังผนัง <small className="admin-muted">(ไม่บังคับ)</small></h4>
      <p className="lay-hint">เลือกรูปให้เป็นพื้นหลังของผนังแต่ละด้าน รูปจะเป็นภาพเดียวเต็มผนังตั้งแต่พื้นถึงฝ้า ไม่ตัดขอบ และไม่มีบัวหรือเส้นพาดทับ (ภาพจะถูกยืดให้พอดีผนัง จึงควรทำภาพตามสัดส่วนที่แนะนำ) หน้าต่างและประตูยังอยู่ ถ้าไม่เลือก จะใช้ผนังปูนปกติ</p>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUpload(pending.current, f);
          if (fileRef.current) fileRef.current.value = '';
        }}
      />
      <div className="rm-wallimgs">
        {[0, 1, 2, 3].map((wi) => (
          <WallImageCard
            key={wi}
            room={room}
            wall={wi}
            url={room.wall_images?.[String(wi)]}
            busy={busy}
            onPick={() => { pending.current = wi; fileRef.current?.click(); }}
            onClear={() => onClear(wi)}
          />
        ))}
      </div>
      <p className="lay-hint">รองรับ JPG, PNG, WebP ขนาดไฟล์ไม่เกิน 8 MB · ภาพแนวนอนความละเอียดสูงจะคมชัดกว่า</p>
    </div>
  );
}
