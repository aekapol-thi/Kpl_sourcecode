import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { adminApi, type KnowledgeSource, type ScanReport, type SourceHit, type SourcesList } from '@/services/adminApi';

const KIND_LABEL: Record<KnowledgeSource['kind'], string> = {
  url: '🔗 ลิงก์เว็บไซต์',
  file: '📄 ไฟล์ที่อัปโหลด',
  folder: '📁 โฟลเดอร์บนเซิร์ฟเวอร์',
};

const fmtSize = (n: number | null) =>
  n === null ? '' : n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });

/** แท็บ "แหล่งความรู้ AI" — รวบรวมลิงก์/ไฟล์/โฟลเดอร์ ให้ AI Chat นำไปตอบคำถาม */
export function SourcesPanel() {
  const [data, setData] = useState<SourcesList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [uploads, setUploads] = useState<{ name: string; state: 'busy' | 'ok' | 'fail'; msg?: string }[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scan, setScan] = useState<ScanReport | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ id: string; chunks: { position: number; content: string }[] } | null>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SourceHit[] | null>(null);
  const [searching, setSearching] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    adminApi
      .listSources()
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(id);
  }, [notice]);

  const addUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setAdding(true);
    setError(null);
    try {
      const s = await adminApi.addSourceUrl(url.trim());
      setNotice(`เพิ่มลิงก์ “${s.title}” แล้ว (${s.chunk_count} ช่วงเนื้อหา)`);
      setUrl('');
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const uploadFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (!list.length) return;
    setUploads(list.map((f) => ({ name: f.name, state: 'busy' as const })));
    for (let i = 0; i < list.length; i++) {
      try {
        await adminApi.uploadSource(list[i]);
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, state: 'ok' } : x)));
      } catch (err) {
        setUploads((u) => u.map((x, j) => (j === i ? { ...x, state: 'fail', msg: (err as Error).message } : x)));
      }
    }
    load();
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void uploadFiles(e.dataTransfer.files);
  };

  const scanFolder = async () => {
    setScanning(true);
    setError(null);
    try {
      setScan(await adminApi.scanFolder());
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setScanning(false);
    }
  };

  const toggle = async (s: KnowledgeSource) => {
    setBusyId(s.id);
    try {
      await adminApi.updateSource(s.id, { is_active: !s.is_active });
      setData((d) => d && { ...d, sources: d.sources.map((x) => (x.id === s.id ? { ...x, is_active: !s.is_active } : x)) });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const refresh = async (s: KnowledgeSource) => {
    setBusyId(s.id);
    setError(null);
    try {
      await adminApi.refreshSource(s.id);
      setNotice(`อ่าน “${s.title}” ใหม่แล้ว`);
      load();
    } catch (err) {
      setError((err as Error).message);
      load();
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (s: KnowledgeSource) => {
    if (!window.confirm(`ลบ “${s.title}” ออกจากความรู้ของ AI ?`)) return;
    setBusyId(s.id);
    try {
      await adminApi.deleteSource(s.id);
      setNotice(`ลบ “${s.title}” แล้ว`);
      load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const togglePreview = async (s: KnowledgeSource) => {
    if (preview?.id === s.id) return setPreview(null);
    try {
      setPreview({ id: s.id, chunks: await adminApi.previewSource(s.id) });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const runSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setSearching(true);
    try {
      setHits(await adminApi.searchSources(q.trim()));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const active = data?.sources.filter((s) => s.is_active && s.status === 'ready').length ?? 0;

  return (
    <>
      <div className="admin-section-head">
        <div>
          <h2>แหล่งความรู้ของ AI</h2>
          <p>
            รวบรวมข้อมูลเกี่ยวกับนิทรรศการรำไพพรรณีและสถาบันพระปกเกล้า จาก <b>ลิงก์เว็บไซต์</b>, <b>ไฟล์</b> (PDF, Word, ข้อความ)
            หรือ <b>โฟลเดอร์บนเซิร์ฟเวอร์</b> — เมื่อผู้เข้าชมถามในแชท AI จะค้นหาจากข้อมูลเหล่านี้มาตอบ
            ถ้าไม่พบข้อมูลที่เกี่ยวข้อง จะตอบปฏิเสธตามที่ตั้งค่าไว้
          </p>
        </div>
        {data && <span className="admin-pill">ใช้งานอยู่ {active} / {data.sources.length}</span>}
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">{notice}</div>}

      <div className="admin-source-add">
        <form className="admin-card" onSubmit={addUrl}>
          <h3>🔗 เพิ่มลิงก์เว็บไซต์</h3>
          <label className="admin-field">
            <span>ที่อยู่ลิงก์ (หน้าเว็บ หรือไฟล์ PDF บนเว็บ)</span>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://th.wikipedia.org/wiki/สมเด็จพระนางเจ้ารำไพพรรณี"
              required
            />
          </label>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={adding}>
            {adding ? 'กำลังอ่านเนื้อหา…' : 'เพิ่มลิงก์'}
          </button>
          <p className="admin-hint-left">ระบบดึงเนื้อหาข้อความจากหน้านั้นมาเก็บไว้ กด “อ่านใหม่” เมื่อเว็บมีการแก้ไข</p>
        </form>

        <div className="admin-card">
          <h3>📄 อัปโหลดไฟล์</h3>
          <div
            className={dragOver ? 'admin-drop is-over' : 'admin-drop'}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
          >
            <strong>ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์</strong>
            <small>{data?.extensions.join('  ') ?? '.pdf .docx .txt .md .csv .html'} · ไม่เกิน 15 MB ต่อไฟล์</small>
          </div>
          <input
            ref={fileRef}
            type="file"
            multiple
            hidden
            accept={data?.extensions.join(',')}
            onChange={(e) => {
              if (e.target.files) void uploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
          {uploads.length > 0 && (
            <ul className="admin-upload-list">
              {uploads.map((u, i) => (
                <li key={`${u.name}-${i}`} className={`is-${u.state}`}>
                  <span>{u.state === 'busy' ? '⏳' : u.state === 'ok' ? '✓' : '✕'}</span>
                  <span className="admin-upload-name">{u.name}</span>
                  {u.msg && <small>{u.msg}</small>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="admin-card">
          <h3>📁 โฟลเดอร์บนเซิร์ฟเวอร์</h3>
          <p className="admin-hint-left" style={{ marginTop: 0 }}>
            วางไฟล์ผ่าน FTP หรือ Plesk File Manager ไว้ในโฟลเดอร์ด้านล่าง (ใส่โฟลเดอร์ย่อยได้) แล้วกดสแกน —
            ไฟล์ใหม่จะถูกเพิ่ม ไฟล์ที่แก้ไขจะอ่านใหม่ ไฟล์ที่ลบออกจะหายจากความรู้ของ AI ระบบสแกนให้เองทุกครั้งที่ Restart App
          </p>
          <code className="admin-path">{data ? `…/${data.folder.split(/[\\/]/).slice(-1)[0]}/` : 'knowledge-sources/'}</code>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void scanFolder()} disabled={scanning}>
            {scanning ? 'กำลังสแกน…' : '🔄 สแกนโฟลเดอร์'}
          </button>
          {scan && (
            <p className="admin-scan-result">
              เพิ่ม {scan.added.length} · อ่านใหม่ {scan.updated.length} · ลบ {scan.removed.length} · ไม่เปลี่ยน {scan.unchanged}
              {scan.failed.map((f) => (
                <span key={f.file} className="admin-test is-fail" style={{ display: 'block' }}>
                  ✕ {f.file}: {f.message}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>

      <div className="admin-card">
        <h3>แหล่งข้อมูลทั้งหมด</h3>
        {!data && !error && <div className="admin-spinner" />}
        {data && data.sources.length === 0 && (
          <p className="admin-empty">ยังไม่มีแหล่งข้อมูล — เพิ่มลิงก์ อัปโหลดไฟล์ หรือวางไฟล์ในโฟลเดอร์ด้านบน</p>
        )}
        <ul className="admin-source-list">
          {data?.sources.map((s) => (
            <li key={s.id} className={s.is_active ? 'admin-source' : 'admin-source is-off'}>
              <div className="admin-source-main">
                <div className="admin-source-title">
                  <strong>{s.title}</strong>
                  {s.status === 'error' ? (
                    <span className="admin-status is-err">⚠ อ่านไม่สำเร็จ</span>
                  ) : (
                    <span className="admin-status is-on">พร้อมใช้งาน</span>
                  )}
                </div>
                <div className="admin-source-meta">
                  <span>{KIND_LABEL[s.kind]}</span>
                  <span className="admin-source-origin" title={s.origin}>
                    {s.origin}
                  </span>
                  {s.status === 'ready' && (
                    <span>
                      {s.char_count.toLocaleString('th-TH')} ตัวอักษร · {s.chunk_count} ช่วง
                    </span>
                  )}
                  {s.file_size !== null && <span>{fmtSize(s.file_size)}</span>}
                  <span>อัปเดต {fmtDate(s.updated_at)}</span>
                </div>
                {s.error && <div className="admin-alert admin-alert-error admin-source-err">{s.error}</div>}
                {preview?.id === s.id && (
                  <div className="admin-preview">
                    {preview.chunks.map((c) => (
                      <p key={c.position}>{c.content.slice(0, 500)}{c.content.length > 500 ? '…' : ''}</p>
                    ))}
                    {preview.chunks.length === 0 && <p>(ไม่มีเนื้อหา)</p>}
                  </div>
                )}
              </div>
              <div className="admin-source-actions">
                <label className="admin-switch" title={s.is_active ? 'ปิดไม่ให้ AI ใช้' : 'เปิดให้ AI ใช้'}>
                  <input
                    type="checkbox"
                    checked={s.is_active}
                    disabled={busyId === s.id}
                    onChange={() => void toggle(s)}
                    aria-label={`ให้ AI ใช้ ${s.title}`}
                  />
                  <span className="admin-switch-track" aria-hidden="true">
                    <span className="admin-switch-thumb" />
                  </span>
                </label>
                <button type="button" className="admin-link-btn" onClick={() => void togglePreview(s)}>
                  {preview?.id === s.id ? 'ซ่อนเนื้อหา' : 'ดูเนื้อหา'}
                </button>
                {s.kind !== 'file' && (
                  <button type="button" className="admin-link-btn" onClick={() => void refresh(s)} disabled={busyId === s.id}>
                    อ่านใหม่
                  </button>
                )}
                {s.kind !== 'folder' && (
                  <button type="button" className="admin-link-btn is-danger" onClick={() => void remove(s)} disabled={busyId === s.id}>
                    ลบ
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="admin-card">
        <h3>🔍 ทดลองถาม — ดูว่า AI จะได้ข้อมูลส่วนไหนไปตอบ</h3>
        <form className="admin-search-row" onSubmit={runSearch}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="พิมพ์คำถามแบบที่ผู้เข้าชมจะถาม เช่น สถาบันพระปกเกล้าก่อตั้งเมื่อใด"
            aria-label="คำถามทดลอง"
          />
          <button type="submit" className="admin-btn admin-btn-ghost" disabled={searching}>
            {searching ? 'กำลังค้น…' : 'ค้นหา'}
          </button>
        </form>
        {hits && hits.length === 0 && (
          <p className="admin-empty">ไม่พบข้อมูลที่เกี่ยวข้องในแหล่งความรู้ — ผู้เข้าชมที่ถามแบบนี้ AI จะตอบปฏิเสธ (ยกเว้นมีข้อมูลจาก FAQ หรือชิ้นงาน)</p>
        )}
        {hits?.map((h) => (
          <article key={h.id} className="admin-hit">
            <header>
              <strong>{h.sourceTitle}</strong>
              <span>{KIND_LABEL[h.kind]}</span>
            </header>
            <p>{h.content.slice(0, 400)}{h.content.length > 400 ? '…' : ''}</p>
          </article>
        ))}
      </div>
    </>
  );
}
