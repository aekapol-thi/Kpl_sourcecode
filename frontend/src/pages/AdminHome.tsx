import { useEffect, useState } from 'react';
import { adminApi, isTranslated } from '@/services/adminApi';
import type { HomeHistory, L3Text } from '@/types';
import { BASE } from '@/utils/base';

const empty = (): L3Text => ({ th: '', en: '', zh: '' });
const blankHighlight = () => ({ icon: '🏛️', title: empty(), text: empty() });
const blankEvent = () => ({ year: empty(), title: empty(), text: empty() });

interface FieldProps {
  label: string;
  value: L3Text;
  onChange: (v: L3Text) => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  translating: boolean;
  onTranslate: () => void;
}

/** ช่องกรอก 3 ภาษา: ไทยเป็นหลัก ภาษาอังกฤษ/จีนพับไว้ + ปุ่มแปลด้วย AI */
function L3Field({ label, value, onChange, multiline, rows = 4, placeholder, translating, onTranslate }: FieldProps) {
  const [open, setOpen] = useState(false);
  const Input = (lang: keyof L3Text, ph?: string) =>
    multiline ? (
      <textarea rows={rows} value={value[lang]} placeholder={ph} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />
    ) : (
      <input type="text" value={value[lang]} placeholder={ph} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />
    );
  return (
    <div className="admin-field hm-l3">
      <span>{label}</span>
      {Input('th', placeholder)}
      <div className="hm-l3-actions">
        <button type="button" className="admin-btn admin-btn-ghost rm-translate" disabled={translating || !value.th.trim()} onClick={() => { onTranslate(); setOpen(true); }}>
          {translating ? '⏳ กำลังแปล…' : '✨ แปลเป็นอังกฤษ + จีนด้วย AI'}
        </button>
        <button type="button" className="rm-door-del rm-close" onClick={() => setOpen((v) => !v)}>
          🌐 {open ? 'ซ่อน' : 'ดู/แก้'} อังกฤษ · จีน {!value.en.trim() || !value.zh.trim() ? '(ยังไม่ครบ)' : ''}
        </button>
      </div>
      {open && (
        <div className="hm-l3-extra">
          <label>
            English
            {Input('en')}
          </label>
          <label>
            中文
            {Input('zh')}
          </label>
        </div>
      )}
    </div>
  );
}

/** แท็บ "หน้าแรก": แก้ไขส่วนวาระสำคัญและประวัติบนหน้าแรก */
export function HomePanel() {
  const [data, setData] = useState<HomeHistory | null>(null);
  const [custom, setCustom] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [translating, setTranslating] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .getHomeHistory()
      .then((r) => {
        setData(r.content);
        setCustom(r.custom);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  if (!data) return error ? <div className="admin-alert admin-alert-error">{error}</div> : <div className="admin-spinner" />;

  const upd = (fn: (d: HomeHistory) => void) => {
    const next = structuredClone(data);
    fn(next);
    setData(next);
    setDirty(true);
  };

  /** แปลช่องเดียว (key = ชื่ออ้างอิงใช้เฉพาะในคำขอ) */
  const translateOne = async (id: string, th: string, apply: (v: { en?: string; zh?: string }) => void) => {
    setTranslating(id);
    setError(null);
    try {
      const r = await adminApi.translate({ t: th }, ['en', 'zh']);
      apply(r.t ?? {});
      setNotice('แปลเสร็จแล้ว — ตรวจทานก่อนกดบันทึก');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTranslating(null);
    }
  };

  /** แปลทุกช่องที่ยังไม่มีภาษาอังกฤษ/จีน (ส่งทีละ 10 ข้อความ) */
  const translateMissing = async () => {
    type Slot = { get: (d: HomeHistory) => L3Text };
    const slots: Slot[] = [
      { get: (d) => d.title },
      { get: (d) => d.intro },
      { get: (d) => d.source },
      ...data.highlights.flatMap((_, i): Slot[] => [{ get: (d) => d.highlights[i].title }, { get: (d) => d.highlights[i].text }]),
      ...data.timeline.flatMap((_, i): Slot[] => [{ get: (d) => d.timeline[i].year }, { get: (d) => d.timeline[i].title }, { get: (d) => d.timeline[i].text }]),
    ];
    const todo = slots.map((s, idx) => ({ s, idx })).filter(({ s }) => {
      const v = s.get(data);
      return v.th.trim() && (!isTranslated(v.th, v.en) || !isTranslated(v.th, v.zh));
    });
    if (!todo.length) return setNotice('ทุกช่องมีภาษาอังกฤษและจีนครบแล้ว');
    setTranslating('all');
    setError(null);
    try {
      const next = structuredClone(data);
      for (let i = 0; i < todo.length; i += 10) {
        const chunk = todo.slice(i, i + 10);
        const texts = Object.fromEntries(chunk.map(({ s, idx }) => [`k${idx}`, s.get(next).th]));
        const r = await adminApi.translate(texts, ['en', 'zh']);
        for (const { s, idx } of chunk) {
          const f = s.get(next);
          const got = r[`k${idx}`];
          if (!isTranslated(f.th, f.en) && got?.en) f.en = got.en;
          if (!isTranslated(f.th, f.zh) && got?.zh) f.zh = got.zh;
        }
      }
      setData(next);
      setDirty(true);
      const left = todo.filter(({ s }) => {
        const v = s.get(next);
        return !isTranslated(v.th, v.en) || !isTranslated(v.th, v.zh);
      }).length;
      if (left === 0) setNotice(`แปลครบทุกช่องแล้ว (${todo.length} ช่อง) — ตรวจทานก่อนกดบันทึก`);
      else setError(`⚠ แปลได้ ${todo.length - left} จาก ${todo.length} ช่อง — ยังขาด ${left} ช่อง กดแปลอีกครั้งเพื่อลองใหม่`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTranslating(null);
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await adminApi.saveHomeHistory(data);
      setData(r.content);
      setCustom(r.custom);
      setDirty(false);
      setNotice('บันทึกแล้ว — ผู้ชมเห็นเมื่อรีเฟรชหน้าแรก');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!window.confirm('กลับไปใช้ข้อความเริ่มต้น (จากบอร์ดนิทรรศการ) ใช่หรือไม่?\n\nข้อความที่คุณแก้ไขไว้จะถูกลบ')) return;
    setBusy(true);
    setError(null);
    try {
      const r = await adminApi.resetHomeHistory();
      setData(r.content);
      setCustom(r.custom);
      setDirty(false);
      setNotice('กลับไปใช้ข้อความเริ่มต้นแล้ว');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const move = <T,>(arr: T[], i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  };

  return (
    <>
      <div className="admin-section-head">
        <div>
          <h2>เนื้อหาหน้าแรก — วาระสำคัญและประวัติ</h2>
          <p>
            แก้ไขข้อความส่วน “ประวัติ” ที่แสดงบนหน้าแรก (ไทย / อังกฤษ / จีน) {custom ? '· ตอนนี้ใช้ข้อความที่คุณแก้ไข' : '· ตอนนี้ใช้ข้อความเริ่มต้นจากบอร์ดนิทรรศการ'}
          </p>
        </div>
        <a className="admin-btn admin-btn-ghost" href={`${BASE}/`} target="_blank" rel="noreferrer">👁 ดูหน้าแรก</a>
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">✓ {notice}</div>}

      <div className="admin-card">
        <p className="lay-hint">
          💡 ข้อความเริ่มต้นอ้างอิงเฉพาะข้อมูลที่ตรวจสอบได้จากบอร์ดนิทรรศการ ถ้ามีข้อมูลของตัวอาคาร เช่น <b>ปีที่ก่อสร้าง ผู้ออกแบบ การใช้งานในแต่ละยุค</b> จากเอกสารทางการ ให้เพิ่มเป็นรายการในไทม์ไลน์ด้านล่าง
        </p>
        <button type="button" className="admin-btn admin-btn-ghost rm-translate" disabled={translating !== null} onClick={translateMissing}>
          {translating === 'all' ? '⏳ กำลังแปลทั้งหมด…' : '✨ แปลทุกช่องที่ยังไม่มีอังกฤษ/จีน ด้วย AI'}
        </button>
      </div>

      <div className="admin-card">
        <h3>① หัวข้อและเรื่องเปิด</h3>
        <L3Field label="หัวข้อ" value={data.title} onChange={(v) => upd((d) => (d.title = v))} translating={translating === 'title'} onTranslate={() => translateOne('title', data.title.th, (r) => upd((d) => (d.title = { ...d.title, en: r.en ?? d.title.en, zh: r.zh ?? d.title.zh })))} />
        <L3Field label="ย่อหน้าเปิด" multiline rows={5} value={data.intro} onChange={(v) => upd((d) => (d.intro = v))} translating={translating === 'intro'} onTranslate={() => translateOne('intro', data.intro.th, (r) => upd((d) => (d.intro = { ...d.intro, en: r.en ?? d.intro.en, zh: r.zh ?? d.intro.zh })))} />
      </div>

      <div className="admin-card">
        <h3>② พื้นที่เล่าเรื่องในอาคาร (การ์ด {data.highlights.length} ใบ)</h3>
        {data.highlights.map((h, i) => (
          <div className="hm-item" key={i}>
            <div className="hm-item-head">
              <b>การ์ดที่ {i + 1}</b>
              <span>
                <button type="button" className="rm-door-del rm-close" onClick={() => upd((d) => move(d.highlights, i, -1))} disabled={i === 0}>▲</button>
                <button type="button" className="rm-door-del rm-close" onClick={() => upd((d) => move(d.highlights, i, 1))} disabled={i === data.highlights.length - 1}>▼</button>
                <button type="button" className="rm-door-del" onClick={() => upd((d) => d.highlights.splice(i, 1))}>🗑 ลบ</button>
              </span>
            </div>
            <label className="admin-field hm-icon">
              <span>ไอคอน (อีโมจิ)</span>
              <input type="text" value={h.icon} maxLength={4} onChange={(e) => upd((d) => (d.highlights[i].icon = e.target.value))} />
            </label>
            <L3Field label="ชื่อพื้นที่" value={h.title} onChange={(v) => upd((d) => (d.highlights[i].title = v))} translating={translating === `ht${i}`} onTranslate={() => translateOne(`ht${i}`, h.title.th, (r) => upd((d) => (d.highlights[i].title = { ...d.highlights[i].title, en: r.en ?? d.highlights[i].title.en, zh: r.zh ?? d.highlights[i].title.zh })))} />
            <L3Field label="คำอธิบาย" multiline rows={3} value={h.text} onChange={(v) => upd((d) => (d.highlights[i].text = v))} translating={translating === `hx${i}`} onTranslate={() => translateOne(`hx${i}`, h.text.th, (r) => upd((d) => (d.highlights[i].text = { ...d.highlights[i].text, en: r.en ?? d.highlights[i].text.en, zh: r.zh ?? d.highlights[i].text.zh })))} />
          </div>
        ))}
        {data.highlights.length < 6 && (
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => upd((d) => d.highlights.push(blankHighlight()))}>＋ เพิ่มการ์ด</button>
        )}
      </div>

      <div className="admin-card">
        <h3>③ ไทม์ไลน์ ({data.timeline.length} เหตุการณ์)</h3>
        {data.timeline.map((it, i) => (
          <div className="hm-item" key={i}>
            <div className="hm-item-head">
              <b>เหตุการณ์ที่ {i + 1}</b>
              <span>
                <button type="button" className="rm-door-del rm-close" onClick={() => upd((d) => move(d.timeline, i, -1))} disabled={i === 0}>▲ ขึ้น</button>
                <button type="button" className="rm-door-del rm-close" onClick={() => upd((d) => move(d.timeline, i, 1))} disabled={i === data.timeline.length - 1}>▼ ลง</button>
                <button type="button" className="rm-door-del" onClick={() => upd((d) => d.timeline.splice(i, 1))}>🗑 ลบ</button>
              </span>
            </div>
            <L3Field label="ปี / ช่วงเวลา (เช่น พ.ศ. 2509)" value={it.year} onChange={(v) => upd((d) => (d.timeline[i].year = v))} translating={translating === `ty${i}`} onTranslate={() => translateOne(`ty${i}`, it.year.th, (r) => upd((d) => (d.timeline[i].year = { ...d.timeline[i].year, en: r.en ?? d.timeline[i].year.en, zh: r.zh ?? d.timeline[i].year.zh })))} />
            <L3Field label="หัวข้อเหตุการณ์" value={it.title} onChange={(v) => upd((d) => (d.timeline[i].title = v))} translating={translating === `tt${i}`} onTranslate={() => translateOne(`tt${i}`, it.title.th, (r) => upd((d) => (d.timeline[i].title = { ...d.timeline[i].title, en: r.en ?? d.timeline[i].title.en, zh: r.zh ?? d.timeline[i].title.zh })))} />
            <L3Field label="รายละเอียด" multiline rows={3} value={it.text} onChange={(v) => upd((d) => (d.timeline[i].text = v))} translating={translating === `tx${i}`} onTranslate={() => translateOne(`tx${i}`, it.text.th, (r) => upd((d) => (d.timeline[i].text = { ...d.timeline[i].text, en: r.en ?? d.timeline[i].text.en, zh: r.zh ?? d.timeline[i].text.zh })))} />
          </div>
        ))}
        {data.timeline.length < 24 && (
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => upd((d) => d.timeline.push(blankEvent()))}>＋ เพิ่มเหตุการณ์</button>
        )}
      </div>

      <div className="admin-card">
        <h3>④ ที่มาของข้อมูล</h3>
        <L3Field label="ข้อความที่มา (แสดงท้ายส่วนประวัติ)" value={data.source} onChange={(v) => upd((d) => (d.source = v))} translating={translating === 'source'} onTranslate={() => translateOne('source', data.source.th, (r) => upd((d) => (d.source = { ...d.source, en: r.en ?? d.source.en, zh: r.zh ?? d.source.zh })))} />
      </div>

      <div className="lay-savebar hm-savebar">
        <div className="lay-savebar-top">
          <span className={dirty ? 'lay-dirty is-on' : 'lay-dirty'}>{dirty ? '● ยังไม่ได้บันทึก' : 'ยังไม่มีการแก้ไข'}</span>
          <button type="button" className="admin-btn admin-btn-primary lay-bigbtn" disabled={busy || !dirty} onClick={save}>
            {busy ? 'กำลังบันทึก…' : '💾 บันทึก'}
          </button>
        </div>
        <div className="lay-links">
          {custom && (
            <button type="button" disabled={busy} onClick={reset}>↩ กลับไปใช้ข้อความเริ่มต้น</button>
          )}
        </div>
      </div>
    </>
  );
}
