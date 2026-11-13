import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { adminApi, isTranslated, type AdminNewsRow, type NewsDraft } from '@/services/adminApi';

const CATEGORIES: { key: string; label: string }[] = [
  { key: 'news', label: 'ข่าวทั่วไป' },
  { key: 'announcement', label: 'ประกาศ' },
  { key: 'activity', label: 'กิจกรรม' },
  { key: 'exhibition', label: 'นิทรรศการ' },
];

const empty = (): NewsDraft => ({
  category: 'news',
  title_th: '', title_en: '', title_zh: '',
  summary_th: '', summary_en: '', summary_zh: '',
  body_th: '', body_en: '', body_zh: '',
  image_url: null,
  is_published: true,
});

const fmt = (iso: string) => new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
/** ค่าสำหรับ <input type="datetime-local"> (เวลาท้องถิ่น) */
const toLocalInput = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

type Editing = { id: string | null; draft: NewsDraft; when: string };

export function NewsPanel() {
  const [rows, setRows] = useState<AdminNewsRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [translating, setTranslating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    adminApi.listNews().then(setRows).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(id);
  }, [notice]);

  const startNew = () => setEditing({ id: null, draft: empty(), when: toLocalInput() });
  const startEdit = (r: AdminNewsRow) =>
    setEditing({
      id: r.id,
      when: toLocalInput(r.published_at),
      draft: {
        slug: r.slug,
        category: r.category,
        title_th: r.title_th, title_en: r.title_en ?? '', title_zh: r.title_zh ?? '',
        summary_th: r.summary_th ?? '', summary_en: r.summary_en ?? '', summary_zh: r.summary_zh ?? '',
        body_th: r.body_th, body_en: r.body_en ?? '', body_zh: r.body_zh ?? '',
        image_url: r.image_url ?? null,
        is_published: Boolean(r.is_published),
      },
    });

  const patch = (p: Partial<NewsDraft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...p } } : e));

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const { url } = await adminApi.uploadImage(file);
      patch({ image_url: url });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  /** แปลหัวข้อ/สรุป/เนื้อหาภาษาไทยเป็นอังกฤษและจีนด้วย AI (ต้องตั้งค่า AI ไว้แล้ว) */
  const translate = async () => {
    if (!editing) return;
    const d = editing.draft;
    const texts: Record<string, string> = { title: d.title_th, summary: d.summary_th ?? '', body: d.body_th };
    const filtered = Object.fromEntries(Object.entries(texts).filter(([, v]) => v.trim()));
    if (!Object.keys(filtered).length) return;
    setTranslating(true);
    setError(null);
    try {
      const res = await adminApi.translate(filtered, ['en', 'zh']);
      const pick = (k: string, lang: 'en' | 'zh') => (isTranslated(filtered[k] ?? '', res[k]?.[lang]) ? res[k]?.[lang] ?? '' : '');
      patch({
        title_en: pick('title', 'en'), title_zh: pick('title', 'zh'),
        summary_en: pick('summary', 'en'), summary_zh: pick('summary', 'zh'),
        body_en: pick('body', 'en'), body_zh: pick('body', 'zh'),
      });
      setNotice('แปลแล้ว — โปรดตรวจทานก่อนเผยแพร่');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setTranslating(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      const d = editing.draft;
      const clean = (v?: string | null) => (v && v.trim() ? v : null);
      const payload: NewsDraft = {
        ...d,
        slug: d.slug?.trim() || undefined,
        title_en: clean(d.title_en), title_zh: clean(d.title_zh),
        summary_th: clean(d.summary_th), summary_en: clean(d.summary_en), summary_zh: clean(d.summary_zh),
        body_en: clean(d.body_en), body_zh: clean(d.body_zh),
        image_url: d.image_url || null,
        published_at: new Date(editing.when).toISOString(),
      };
      await adminApi.saveNews(editing.id, payload);
      setNotice(editing.id ? 'บันทึกข่าวแล้ว' : 'เพิ่มข่าวแล้ว');
      setEditing(null);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (r: AdminNewsRow) => {
    setError(null);
    try {
      await adminApi.saveNews(r.id, { ...r, is_published: !r.is_published, published_at: new Date(r.published_at).toISOString() });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const remove = async (r: AdminNewsRow) => {
    if (!window.confirm(`ลบข่าว “${r.title_th}” ถาวร?`)) return;
    setError(null);
    try {
      await adminApi.deleteNews(r.id);
      setNotice('ลบข่าวแล้ว');
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <>
      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">{notice}</div>}

      {editing ? (
        <form className="admin-card" onSubmit={save}>
          <h3>{editing.id ? 'แก้ไขข่าว' : 'เพิ่มข่าวใหม่'}</h3>

          <label className="admin-field">
            <span>หัวข้อข่าว (ไทย) *</span>
            <input value={editing.draft.title_th} maxLength={500} required onChange={(e) => patch({ title_th: e.target.value })} />
          </label>
          <label className="admin-field">
            <span>สรุปสั้น (ไทย)</span>
            <textarea rows={2} maxLength={2000} value={editing.draft.summary_th ?? ''} onChange={(e) => patch({ summary_th: e.target.value })} />
          </label>
          <label className="admin-field">
            <span>เนื้อหาข่าว (ไทย) *</span>
            <textarea rows={8} required maxLength={50000} value={editing.draft.body_th} onChange={(e) => patch({ body_th: e.target.value })} />
          </label>

          <div style={{ display: 'flex', gap: '.6rem', alignItems: 'center', margin: '0 0 1rem', flexWrap: 'wrap' }}>
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void translate()} disabled={translating || !editing.draft.title_th.trim()}>
              {translating ? 'กำลังแปล…' : '🌐 แปลเป็นอังกฤษ/จีนด้วย AI'}
            </button>
            <small>ภาษาที่เว้นว่างจะแสดงเป็นภาษาไทยแทน</small>
          </div>

          <details open={Boolean(editing.draft.title_en || editing.draft.body_en)}>
            <summary>ภาษาอังกฤษ (English)</summary>
            <label className="admin-field">
              <span>Title</span>
              <input value={editing.draft.title_en ?? ''} maxLength={500} onChange={(e) => patch({ title_en: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Summary</span>
              <textarea rows={2} value={editing.draft.summary_en ?? ''} onChange={(e) => patch({ summary_en: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Body</span>
              <textarea rows={6} value={editing.draft.body_en ?? ''} onChange={(e) => patch({ body_en: e.target.value })} />
            </label>
          </details>
          <details open={Boolean(editing.draft.title_zh || editing.draft.body_zh)}>
            <summary>ภาษาจีน (简体中文)</summary>
            <label className="admin-field">
              <span>标题</span>
              <input value={editing.draft.title_zh ?? ''} maxLength={500} onChange={(e) => patch({ title_zh: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>摘要</span>
              <textarea rows={2} value={editing.draft.summary_zh ?? ''} onChange={(e) => patch({ summary_zh: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>正文</span>
              <textarea rows={6} value={editing.draft.body_zh ?? ''} onChange={(e) => patch({ body_zh: e.target.value })} />
            </label>
          </details>

          <div className="admin-field">
            <span>ภาพประกอบ (JPG / PNG / WebP ไม่เกิน 8 MB)</span>
            {editing.draft.image_url && (
              <img src={editing.draft.image_url} alt="" style={{ maxWidth: 320, maxHeight: 200, borderRadius: 10, objectFit: 'cover' }} />
            )}
            <div style={{ display: 'flex', gap: '.6rem', flexWrap: 'wrap' }}>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void upload(e.target.files?.[0])} />
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? 'กำลังอัปโหลด…' : editing.draft.image_url ? 'เปลี่ยนภาพ' : 'เลือกภาพ'}
              </button>
              {editing.draft.image_url && (
                <button type="button" className="admin-btn admin-btn-ghost" onClick={() => patch({ image_url: null })}>
                  เอาภาพออก
                </button>
              )}
            </div>
          </div>

          <label className="admin-field">
            <span>หมวดหมู่</span>
            <select className="admin-select" value={editing.draft.category} onChange={(e) => patch({ category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            <span>วัน-เวลาเผยแพร่ (ตั้งล่วงหน้าได้ ข่าวจะขึ้นเมื่อถึงเวลา)</span>
            <input type="datetime-local" value={editing.when} onChange={(e) => setEditing((x) => (x ? { ...x, when: e.target.value } : x))} required />
          </label>
          <label className="admin-field">
            <span>ชื่อลิงก์ (slug — เว้นว่างให้ระบบสร้างให้ ใช้ a-z 0-9 และ -)</span>
            <input value={editing.draft.slug ?? ''} maxLength={120} pattern="[a-z0-9\-]*" onChange={(e) => patch({ slug: e.target.value })} />
          </label>
          <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center', margin: '0 0 1rem' }}>
            <input type="checkbox" checked={editing.draft.is_published} onChange={(e) => patch({ is_published: e.target.checked })} />
            เผยแพร่บนหน้าเว็บ
          </label>

          <div style={{ display: 'flex', gap: '.6rem' }}>
            <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setEditing(null)}>
              ยกเลิก
            </button>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
              {busy ? 'กำลังบันทึก…' : 'บันทึกข่าว'}
            </button>
          </div>
        </form>
      ) : (
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>ข่าวทั้งหมด {rows ? `(${rows.length})` : ''}</h3>
            <button type="button" className="admin-btn admin-btn-primary" onClick={startNew}>
              ＋ เพิ่มข่าว
            </button>
          </div>
          {!rows && !error && <div className="admin-spinner" />}
          {rows?.length === 0 && <p className="admin-empty">ยังไม่มีข่าว — หน้า /news จะแสดงข่าวตั้งต้นของระบบจนกว่าจะเพิ่มข่าวแรก</p>}
          <ul className="admin-source-list">
            {rows?.map((r) => (
              <li key={r.id} className={r.is_published ? 'admin-source' : 'admin-source is-off'}>
                <div className="admin-source-main">
                  <div className="admin-source-title">
                    <strong>{r.title_th}</strong>
                    {r.is_published ? (
                      new Date(r.published_at) > new Date() ? (
                        <span className="admin-status">⏰ ตั้งเวลา</span>
                      ) : (
                        <span className="admin-status is-on">เผยแพร่แล้ว</span>
                      )
                    ) : (
                      <span className="admin-status is-err">ฉบับร่าง</span>
                    )}
                  </div>
                  <div className="admin-source-meta">
                    <span>{fmt(r.published_at)}</span>
                    <span>{CATEGORIES.find((c) => c.key === r.category)?.label ?? r.category}</span>
                    <span>
                      {r.title_en ? 'EN ✓' : 'EN –'} · {r.title_zh ? 'ZH ✓' : 'ZH –'}
                    </span>
                  </div>
                </div>
                <div className="admin-source-actions">
                  <button type="button" className="admin-link-btn" onClick={() => startEdit(r)}>แก้ไข</button>
                  <button type="button" className="admin-link-btn" onClick={() => void togglePublish(r)}>
                    {r.is_published ? 'ซ่อน' : 'เผยแพร่'}
                  </button>
                  <button type="button" className="admin-link-btn is-danger" onClick={() => void remove(r)}>ลบ</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
