import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { adminApi, type VisitSummary } from '@/services/adminApi';
import { VisitorReport } from '@/components/VisitorReport';

const nf = (n: number) => n.toLocaleString('th-TH');
const fmtDay = (iso: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Date(`${iso}T00:00:00+07:00`).toLocaleDateString('th-TH', { ...opts, timeZone: 'Asia/Bangkok' });
const fmtTime = (iso: string) => new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });

const LANG_LABEL: Record<string, string> = { th: 'ไทย', en: 'English', zh: '中文', unknown: 'ไม่ระบุ' };
const DEVICE_LABEL: Record<string, string> = { mobile: '📱 มือถือ/แท็บเล็ต', desktop: '🖥 คอมพิวเตอร์', unknown: 'ไม่ระบุ' };
const pageLabel = (p: string) => (p === '/' ? 'หน้าแรก' : p.replace('/exhibition/', 'นิทรรศการ: '));

/** Dashboard ผู้เข้าชม + เครื่องมือแก้ไขจำนวนนับ */
/** isSuper: แก้ไขยอดรวม/ตัวเลขรายวัน และล้างสถิติ ได้เฉพาะ Superadmin (เซิร์ฟเวอร์บังคับซ้ำ) */
export function VisitorsPanel({ adminName = 'ผู้ดูแลระบบ', isSuper = false }: { adminName?: string; isSuper?: boolean }) {
  const [days, setDays] = useState(30);
  // รายงาน PDF: เก็บข้อมูล 365 วัน (สำหรับสรุปรายเดือน/รายปี) แล้วเปิดหน้าต่างพิมพ์ (บันทึกเป็น PDF)
  const [report, setReport] = useState<{ longData: VisitSummary | null; key: number } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [data, setData] = useState<VisitSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    (range = days) => {
      adminApi
        .visitsSummary(range)
        .then(setData)
        .catch((e: Error) => setError(e.message));
    },
    [days]
  );
  useEffect(() => load(days), [days, load]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(id);
  }, [notice]);

  const exportPdf = async () => {
    if (exporting) return;
    setExporting(true);
    let longData: VisitSummary | null = null;
    try {
      longData = await adminApi.visitsSummary(365);
    } catch {
      /* ส่งออกต่อได้ โดยสรุปรายเดือน/รายปีจากช่วงที่เลือก */
    }
    setExporting(false);
    setReport({ longData, key: Date.now() });
  };

  if (!data) return error ? <div className="admin-alert admin-alert-error">{error}</div> : <div className="admin-spinner" />;

  const done = (msg: string) => {
    setError(null);
    setNotice(msg);
    load();
  };

  return (
    <>
      <div className="admin-section-head">
        <div>
          <h2>สถิติผู้เข้าชมเว็บไซต์</h2>
          <p>
            นับ <b>ผู้เข้าชมไม่ซ้ำต่อวัน</b> (เปิดกี่หน้าในวันเดียวกันนับเป็น 1 คน) และ <b>การเปิดหน้า</b> ทุกครั้ง ตัดวันเที่ยงคืนเวลาไทย
            ไม่นับบอทและหน้า Admin ไม่เก็บ IP หรือข้อมูลส่วนตัว
          </p>
        </div>
        <div className="admin-head-tools">
          <div className="admin-range" role="group" aria-label="ช่วงเวลา">
            {[7, 30, 90].map((d) => (
              <button key={d} type="button" className={days === d ? 'is-active' : ''} onClick={() => setDays(d)}>
                {d} วัน
              </button>
            ))}
          </div>
          <button type="button" className="admin-btn admin-btn-primary admin-export" onClick={exportPdf} disabled={exporting}>
            {exporting ? 'กำลังเตรียมรายงาน…' : '⬇ ส่งออก PDF'}
          </button>
        </div>
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">{notice}</div>}

      <div className="admin-kpis">
        <Kpi label="ผู้เข้าชมทั้งหมด" value={nf(data.total)} accent hint={adjHint(data)} />
        <Kpi label="วันนี้" value={nf(data.stats.today.visitors)} hint={`เปิดหน้า ${nf(data.stats.today.page_views)} ครั้ง`} />
        <Kpi label="7 วันล่าสุด" value={nf(data.stats.last7.visitors)} hint={`เปิดหน้า ${nf(data.stats.last7.page_views)} ครั้ง`} />
        <Kpi label="30 วันล่าสุด" value={nf(data.stats.last30.visitors)} hint={`เปิดหน้า ${nf(data.stats.last30.page_views)} ครั้ง`} />
        <Kpi label="การเปิดหน้ารวม" value={nf(data.page_views_total)} hint="ตั้งแต่เริ่มนับ" />
      </div>

      <div className="admin-card">
        <h3>ผู้เข้าชมรายวัน ({data.range} วันล่าสุด)</h3>
        <BarChart data={data} />
        <p className="admin-hint-left">แท่ง = ผู้เข้าชมไม่ซ้ำ · เส้นประ = จำนวนการเปิดหน้า</p>
      </div>

      <div className="admin-grid-3 admin-break">
        <Breakdown
          title="หน้ายอดนิยม"
          rows={data.pages.map((p) => ({ label: pageLabel(p.page), n: p.views }))}
          empty="ยังไม่มีข้อมูล"
        />
        <Breakdown
          title="ภาษาที่ใช้"
          rows={data.languages.map((l) => ({ label: LANG_LABEL[l.lang] ?? l.lang, n: l.count }))}
          empty="ยังไม่มีข้อมูล"
        />
        <Breakdown
          title="อุปกรณ์"
          rows={data.devices.map((d) => ({ label: DEVICE_LABEL[d.device] ?? d.device, n: d.count }))}
          empty="ยังไม่มีข้อมูล"
        />
      </div>

      {isSuper && <TotalEditor data={data} onError={setError} onDone={done} />}
      {isSuper && <DayEditor data={data} onError={setError} onDone={done} />}
      {isSuper && <Dangerous data={data} onError={setError} onDone={done} />}
      <History data={data} />

      {report && <VisitorReport key={report.key} data={data} longData={report.longData} adminName={adminName} onDone={() => setReport(null)} />}
    </>
  );
}

const adjHint = (d: VisitSummary) =>
  d.adjustment === 0 ? 'ยอดจริงจากระบบ' : `ยอดจริง ${nf(d.real_total)} ${d.adjustment > 0 ? '+' : '−'} ปรับ ${nf(Math.abs(d.adjustment))}`;

function Kpi({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <div className={accent ? 'admin-kpi is-accent' : 'admin-kpi'}>
      <span>{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

function BarChart({ data }: { data: VisitSummary }) {
  const W = 760;
  const H = 220;
  const PAD = { l: 34, r: 8, t: 10, b: 26 };
  const n = data.daily.length;
  const maxV = Math.max(1, ...data.daily.map((d) => d.visitors));
  const maxP = Math.max(1, ...data.daily.map((d) => d.page_views));
  const maxY = Math.max(maxV, maxP);
  const niceMax = useMemo(() => {
    const pow = 10 ** Math.floor(Math.log10(maxY));
    return Math.ceil(maxY / pow) * pow || 1;
  }, [maxY]);
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const bw = iw / n;
  const y = (v: number) => PAD.t + ih - (v / niceMax) * ih;
  const line = data.daily.map((d, i) => `${PAD.l + bw * i + bw / 2},${y(d.page_views)}`).join(' ');
  const ticks = [0, 0.5, 1].map((f) => Math.round(niceMax * f));
  const labelEvery = n <= 10 ? 1 : n <= 31 ? 5 : 15;

  return (
    <svg className="admin-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="กราฟผู้เข้าชมรายวัน">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="admin-chart-grid" />
          <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="admin-chart-axis">
            {nf(t)}
          </text>
        </g>
      ))}
      {data.daily.map((d, i) => (
        <g key={d.day}>
          <rect
            x={PAD.l + bw * i + bw * 0.14}
            y={y(d.visitors)}
            width={bw * 0.72}
            height={Math.max(0, PAD.t + ih - y(d.visitors))}
            rx="2"
            className={d.day === data.today ? 'admin-bar is-today' : 'admin-bar'}
          >
            <title>{`${fmtDay(d.day, { day: 'numeric', month: 'long', year: 'numeric' })}: ผู้เข้าชม ${nf(d.visitors)} · เปิดหน้า ${nf(d.page_views)}`}</title>
          </rect>
          {i % labelEvery === 0 && (
            <text x={PAD.l + bw * i + bw / 2} y={H - 8} textAnchor="middle" className="admin-chart-axis">
              {fmtDay(d.day)}
            </text>
          )}
        </g>
      ))}
      <polyline points={line} className="admin-chart-line" />
    </svg>
  );
}

function Breakdown({ title, rows, empty }: { title: string; rows: { label: string; n: number }[]; empty: string }) {
  const total = rows.reduce((a, r) => a + r.n, 0);
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="admin-card">
      <h3>{title}</h3>
      {rows.length === 0 && <p className="admin-empty">{empty}</p>}
      <ul className="admin-bars">
        {rows.map((r) => (
          <li key={r.label}>
            <div>
              <span className="admin-bars-label" title={r.label}>
                {r.label}
              </span>
              <span className="admin-bars-n">
                {nf(r.n)} <small>({total ? Math.round((r.n / total) * 100) : 0}%)</small>
              </span>
            </div>
            <div className="admin-bars-track">
              <span style={{ width: `${(r.n / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Handlers = { data: VisitSummary; onError: (m: string | null) => void; onDone: (m: string) => void };

/** ตั้งยอดรวม / เพิ่ม-ลด / เปิด-ปิดการแสดงบนหน้าเว็บ */
function TotalEditor({ data, onError, onDone }: Handlers) {
  const [target, setTarget] = useState(String(data.total));
  const [delta, setDelta] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => setTarget(String(data.total)), [data.total]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    onError(null);
    try {
      onDone(await fn());
      setNote('');
      setDelta('');
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveTarget = (e: FormEvent) => {
    e.preventDefault();
    const v = Number(target);
    if (!Number.isInteger(v) || v < 0) return onError('กรอกยอดรวมเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
    if (!window.confirm(`ตั้งยอดผู้เข้าชมรวมเป็น ${nf(v)} คน ?\n(ยอดที่นับจริงรายวันจะไม่ถูกแก้ไข ระบบเก็บเป็นค่าปรับต่างหาก)`)) return;
    void run(async () => {
      const r = await adminApi.visitsAdjust('set_total', v, note);
      return `ปรับยอดรวมจาก ${nf(r.before)} เป็น ${nf(r.after)} คนแล้ว`;
    });
  };

  const saveDelta = (e: FormEvent) => {
    e.preventDefault();
    const v = Number(delta);
    if (!Number.isInteger(v) || v === 0) return onError('กรอกจำนวนที่ต้องการเพิ่ม (เช่น 50) หรือลด (เช่น -20)');
    void run(async () => {
      const r = await adminApi.visitsAdjust('add', v, note);
      return `${v > 0 ? 'เพิ่ม' : 'ลด'} ${nf(Math.abs(v))} คน — ยอดรวมจาก ${nf(r.before)} เป็น ${nf(r.after)}`;
    });
  };

  return (
    <div className="admin-card">
      <h3>✏️ แก้ไขจำนวนผู้เข้าชมรวม</h3>
      <p className="admin-hint-left" style={{ marginTop: 0 }}>
        ใช้เมื่อต้องการรวมยอดจากช่องทางอื่น (เช่น สมุดเยี่ยมชมหน้างาน ระบบเก่า) หรือแก้ตัวเลขให้ถูกต้อง
        ทุกการแก้ไขถูกบันทึกประวัติไว้ ผู้เข้าชมใหม่จะนับต่อจากยอดที่ตั้ง
      </p>
      <div className="admin-edit-grid">
        <form onSubmit={saveTarget}>
          <label className="admin-field">
            <span>ตั้งยอดรวมเป็น (คน)</span>
            <input type="number" min={0} step={1} value={target} onChange={(e) => setTarget(e.target.value)} />
          </label>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
            บันทึกยอดรวม
          </button>
        </form>
        <form onSubmit={saveDelta}>
          <label className="admin-field">
            <span>หรือ เพิ่ม / ลด (ใส่ − เพื่อลด)</span>
            <input type="number" step={1} value={delta} placeholder="เช่น 100 หรือ -20" onChange={(e) => setDelta(e.target.value)} />
          </label>
          <button type="submit" className="admin-btn admin-btn-ghost" disabled={busy}>
            ปรับยอด
          </button>
        </form>
        <label className="admin-field admin-edit-note">
          <span>เหตุผล / หมายเหตุ (บันทึกในประวัติ)</span>
          <input value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="เช่น รวมยอดจากสมุดเยี่ยมชมเดือนตุลาคม" />
        </label>
      </div>
      <label className="admin-toggle-row">
        <span>
          <strong>แสดงตัวนับผู้เข้าชมบนหน้าแรกของเว็บไซต์</strong>
          <small>ผู้เข้าชมจะเห็น “ผู้เข้าชมทั้งหมด … คน” ที่ท้ายหน้า (ปิดไว้ถ้าไม่ต้องการแสดง ระบบยังนับต่อ)</small>
        </span>
        <span className="admin-switch">
          <input
            type="checkbox"
            checked={data.show_public}
            onChange={(e) => void run(async () => {
              await adminApi.visitsSettings(e.target.checked);
              return e.target.checked ? 'เปิดการแสดงตัวนับบนหน้าเว็บแล้ว' : 'ซ่อนตัวนับบนหน้าเว็บแล้ว';
            })}
          />
          <span className="admin-switch-track" aria-hidden="true">
            <span className="admin-switch-thumb" />
          </span>
        </span>
      </label>
    </div>
  );
}

/** แก้ตัวเลขรายวัน (ย้อนหลัง) */
function DayEditor({ data, onError, onDone }: Handlers) {
  const rows = useMemo(() => [...data.daily].reverse().slice(0, 14), [data.daily]);
  const [edits, setEdits] = useState<Record<string, { visitors: string; page_views: string }>>({});
  const [busyDay, setBusyDay] = useState<string | null>(null);

  const val = (d: { day: string; visitors: number; page_views: number }) =>
    edits[d.day] ?? { visitors: String(d.visitors), page_views: String(d.page_views) };

  const save = async (d: { day: string; visitors: number; page_views: number }) => {
    const e = val(d);
    const v = Number(e.visitors);
    const p = Number(e.page_views);
    if (![v, p].every((x) => Number.isInteger(x) && x >= 0)) return onError('กรอกเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป');
    setBusyDay(d.day);
    onError(null);
    try {
      await adminApi.visitsSetDay(d.day, { visitors: v, page_views: p });
      setEdits((s) => {
        const { [d.day]: _drop, ...rest } = s;
        return rest;
      });
      onDone(`แก้ไขตัวเลขวันที่ ${fmtDay(d.day, { day: 'numeric', month: 'long' })} แล้ว`);
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusyDay(null);
    }
  };

  return (
    <div className="admin-card">
      <h3>🗓 แก้ไขตัวเลขรายวัน (14 วันล่าสุด)</h3>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>วันที่</th>
              <th>ผู้เข้าชม (คน)</th>
              <th>เปิดหน้า (ครั้ง)</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const e = val(d);
              const dirty = e.visitors !== String(d.visitors) || e.page_views !== String(d.page_views);
              return (
                <tr key={d.day} className={d.day === data.today ? 'is-today' : ''}>
                  <td>
                    {fmtDay(d.day, { weekday: 'short', day: 'numeric', month: 'short' })}
                    {d.day === data.today && <em> (วันนี้)</em>}
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      value={e.visitors}
                      aria-label={`ผู้เข้าชม ${d.day}`}
                      onChange={(ev) => setEdits((s) => ({ ...s, [d.day]: { ...e, visitors: ev.target.value } }))}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      value={e.page_views}
                      aria-label={`เปิดหน้า ${d.day}`}
                      onChange={(ev) => setEdits((s) => ({ ...s, [d.day]: { ...e, page_views: ev.target.value } }))}
                    />
                  </td>
                  <td>
                    <button type="button" className="admin-btn admin-btn-ghost" disabled={!dirty || busyDay === d.day} onClick={() => void save(d)}>
                      บันทึก
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="admin-hint-left">แก้ไขวันที่ผ่านมาแล้วเท่านั้น (รวมวันนี้) ยอดรวมและกราฟจะปรับตามทันที</p>
    </div>
  );
}

/** ล้างสถิติ — ต้องยืนยันสองชั้น */
function Dangerous({ onError, onDone }: Handlers) {
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    if (!window.confirm('ล้างสถิติผู้เข้าชมทั้งหมดและเริ่มนับใหม่จาก 0 ?\nการกระทำนี้ย้อนกลับไม่ได้')) return;
    const typed = window.prompt('พิมพ์คำว่า ล้างสถิติ เพื่อยืนยัน');
    if (typed?.trim() !== 'ล้างสถิติ') return;
    setBusy(true);
    onError(null);
    try {
      await adminApi.visitsReset();
      onDone('ล้างสถิติทั้งหมดแล้ว เริ่มนับใหม่จาก 0');
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="admin-card admin-danger">
      <h3>⚠️ ล้างสถิติและเริ่มนับใหม่</h3>
      <p className="admin-hint-left" style={{ marginTop: 0 }}>
        เหมาะกับการลบยอดจากช่วงทดสอบก่อนเปิดตัวจริง ข้อมูลรายวัน ยอดปรับ และตัวนับจะกลับเป็น 0 (ประวัติการแก้ไขยังเก็บไว้)
      </p>
      <button type="button" className="admin-btn admin-btn-danger" disabled={busy} onClick={() => void reset()}>
        ล้างสถิติทั้งหมด
      </button>
    </div>
  );
}

const KIND_LABEL = { total: 'ยอดรวม', day: 'รายวัน', reset: 'ล้างสถิติ' } as const;

function History({ data }: { data: VisitSummary }) {
  return (
    <div className="admin-card">
      <h3>🧾 ประวัติการแก้ไขจำนวนนับ</h3>
      {data.history.length === 0 ? (
        <p className="admin-empty">ยังไม่มีการแก้ไข</p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>เมื่อ</th>
                <th>ประเภท</th>
                <th>ก่อน → หลัง</th>
                <th>ผู้แก้ไข</th>
                <th>หมายเหตุ</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.id}>
                  <td>{fmtTime(h.created_at)}</td>
                  <td>
                    {KIND_LABEL[h.kind]}
                    {h.day && <small> ({fmtDay(h.day)})</small>}
                  </td>
                  <td>
                    {nf(h.before_value)} → <b>{nf(h.after_value)}</b>{' '}
                    <small className={h.delta >= 0 ? 'is-up' : 'is-down'}>
                      ({h.delta >= 0 ? '+' : '−'}
                      {nf(Math.abs(h.delta))})
                    </small>
                  </td>
                  <td>{h.admin_email ?? '-'}</td>
                  <td>{h.note ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
