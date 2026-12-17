import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { VisitSummary } from '@/services/adminApi';
import { withBase } from '@/utils/base';
import '@/styles/report.css';

const nf = (n: number) => n.toLocaleString('th-TH');
const parse = (iso: string) => new Date(`${iso}T00:00:00+07:00`);
const fmtDate = (iso: string) => parse(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Bangkok' });
const fmtShort = (iso: string) => parse(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
const fmtMonth = (ym: string) => parse(`${ym}-01`).toLocaleDateString('th-TH', { month: 'long', year: 'numeric', timeZone: 'Asia/Bangkok' });

const LANG: Record<string, string> = { th: 'ไทย', en: 'English', zh: '中文', unknown: 'ไม่ระบุ' };
const DEVICE: Record<string, string> = { mobile: 'มือถือ/แท็บเล็ต', desktop: 'คอมพิวเตอร์', unknown: 'ไม่ระบุ' };
const pageName = (p: string) => (p === '/' ? 'หน้าแรก' : p.replace('/exhibition/', 'นิทรรศการ: '));

interface Props {
  /** ข้อมูลตามช่วงที่เลือกบนหน้าจอ (ใช้กับตารางรายวัน หน้ายอดนิยม ภาษา อุปกรณ์) */
  data: VisitSummary;
  /** ข้อมูล 365 วัน (ใช้สรุปรายเดือน/รายปี) — ถ้าไม่มีใช้ข้อมูลช่วงที่เลือกแทน */
  longData: VisitSummary | null;
  adminName: string;
  onDone: () => void;
}

/** ตารางสรุปตามช่วง (เดือน/ปี) จากข้อมูลรายวัน — ผู้เข้าชมคือผลรวมของ "ผู้เข้าชมไม่ซ้ำต่อวัน" */
function groupBy(daily: VisitSummary['daily'], keyOf: (day: string) => string) {
  const map = new Map<string, { visitors: number; page_views: number; days: number }>();
  for (const d of daily) {
    const k = keyOf(d.day);
    const cur = map.get(k) ?? { visitors: 0, page_views: 0, days: 0 };
    cur.visitors += d.visitors;
    cur.page_views += d.page_views;
    cur.days += 1;
    map.set(k, cur);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

function PrintChart({ daily }: { daily: VisitSummary['daily'] }) {
  const W = 700;
  const H = 170;
  const P = { l: 34, r: 8, t: 8, b: 22 };
  const n = Math.max(1, daily.length);
  const maxY = Math.max(1, ...daily.map((d) => Math.max(d.visitors, d.page_views)));
  const pow = 10 ** Math.floor(Math.log10(maxY));
  const top = Math.ceil(maxY / pow) * pow || 1;
  const iw = W - P.l - P.r;
  const ih = H - P.t - P.b;
  const bw = iw / n;
  const y = (v: number) => P.t + ih - (v / top) * ih;
  const every = n <= 10 ? 1 : n <= 31 ? 5 : n <= 92 ? 10 : 30;
  const line = daily.map((d, i) => `${P.l + bw * i + bw / 2},${y(d.page_views)}`).join(' ');
  return (
    <svg className="vr-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="กราฟผู้เข้าชมรายวัน">
      {[0, 0.5, 1].map((f) => {
        const v = Math.round(top * f);
        return (
          <g key={f}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="#e4cfd8" strokeWidth="0.6" />
            <text x={P.l - 5} y={y(v) + 3} textAnchor="end" fontSize="8" fill="#825a6b">{nf(v)}</text>
          </g>
        );
      })}
      {daily.map((d, i) => (
        <g key={d.day}>
          <rect x={P.l + bw * i + bw * 0.14} y={y(d.visitors)} width={bw * 0.72} height={Math.max(0, P.t + ih - y(d.visitors))} fill="#863055" />
          {i % every === 0 && (
            <text x={P.l + bw * i + bw / 2} y={H - 7} textAnchor="middle" fontSize="8" fill="#825a6b">{fmtShort(d.day)}</text>
          )}
        </g>
      ))}
      <polyline points={line} fill="none" stroke="#98305b" strokeWidth="1.2" strokeDasharray="3 2" />
    </svg>
  );
}

function Breakdown({ title, head, rows }: { title: string; head: string; rows: { label: string; n: number }[] }) {
  const total = rows.reduce((a, r) => a + r.n, 0);
  return (
    <table className="vr-table">
      <thead>
        <tr>
          <th colSpan={3}>{title}</th>
        </tr>
        <tr>
          <th>{head}</th>
          <th className="n">จำนวน</th>
          <th className="n">ร้อยละ</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={3} style={{ textAlign: 'center', color: '#906a7a' }}>ไม่มีข้อมูล</td>
          </tr>
        )}
        {rows.map((r) => (
          <tr key={r.label}>
            <td>{r.label}</td>
            <td className="n">{nf(r.n)}</td>
            <td className="n">{total ? ((r.n / total) * 100).toFixed(1) : '0.0'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * รายงานสถิติผู้เข้าชมแบบทางการ (A4) — แสดงเฉพาะตอนพิมพ์ ใช้ "บันทึกเป็น PDF" จากหน้าต่างพิมพ์ของเบราว์เซอร์
 * หัวเอกสารมีโลโก้ ThCodeCraft ซ้ำทุกหน้า ทำงานผ่านข้อความจริง (เลือก/ค้นหาในไฟล์ PDF ได้ ภาษาไทยคมชัด)
 */
export function VisitorReport({ data, longData, adminName, onDone }: Props) {
  const logoRef = useRef<HTMLImageElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const issued = useMemo(() => new Date(), []);
  const first = data.daily[0]?.day;
  const last = data.daily[data.daily.length - 1]?.day;
  const longDaily = (longData ?? data).daily;
  const months = useMemo(() => groupBy(longDaily, (d) => d.slice(0, 7)), [longDaily]);
  const years = useMemo(() => groupBy(longDaily, (d) => d.slice(0, 4)), [longDaily]);
  const sum = (key: 'visitors' | 'page_views') => data.daily.reduce((a, d) => a + d[key], 0);
  // วันที่ตามเวลาไทย (YYYY-MM-DD) ใช้ในชื่อไฟล์ PDF
  const stamp = issued.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });

  useEffect(() => {
    let cancelled = false;
    let finished = false;
    const prevTitle = document.title;
    const finish = () => {
      if (finished) return;
      finished = true;
      document.title = prevTitle;
      window.removeEventListener('afterprint', finish);
      doneRef.current();
    };
    // รอไม่เกินเวลาที่กำหนด — ไม่ให้ค้างจนไม่เรียกพิมพ์ (เช่น img.decode() ไม่ตอบกลับสำหรับรูปที่ซ่อนอยู่)
    const within = (p: Promise<unknown>, ms: number) =>
      Promise.race([p.catch(() => undefined), new Promise((r) => window.setTimeout(r, ms))]);
    const logoLoaded = () =>
      new Promise<void>((resolve) => {
        const img = logoRef.current;
        if (!img || (img.complete && img.naturalWidth > 0)) return resolve();
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    const run = async () => {
      await within(Promise.resolve(document.fonts?.ready), 2500);
      await within(logoLoaded(), 3000);
      if (cancelled) return;
      document.title = `รายงานสถิติผู้เข้าชม_${stamp}`; // ชื่อไฟล์ PDF เริ่มต้น
      window.addEventListener('afterprint', finish);
      window.setTimeout(() => {
        window.print();
        // ปกติเก็บรายงานเมื่อ afterprint ทำงาน (หลังปิดหน้าต่างพิมพ์) — ตัวสำรองนี้กันกรณีเบราว์เซอร์ไม่ส่ง afterprint
        // ตั้งยาวพอไม่ให้ตัดเนื้อหาออกก่อนที่หน้าต่างพิมพ์จะเรนเดอร์เสร็จ (บางเบราว์เซอร์ print() ไม่รอ)
        window.setTimeout(finish, 60000);
      }, 80);
    };
    void run();
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', finish);
      document.title = prevTitle;
    };
  }, [stamp]);

  return createPortal(
    <div className="vr-doc" id="vr-doc">
      <table className="vr-page">
        <thead>
          <tr>
            <td>
              <div className="vr-head">
                <img ref={logoRef} className="vr-logo" src={withBase('/images/brand/codecraft-logo.png')} alt="CodeCraft Thailand" />
                <div className="vr-head-r">
                  <b>รายงานสถิติผู้เข้าชม</b>
                  ระบบนิทรรศการเสมือนจริง
                  <br />
                  {window.location.host}
                </div>
              </div>
            </td>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td>
              <h1 className="vr-title">รายงานสถิติผู้เข้าชมเว็บไซต์</h1>
              <p className="vr-sub">นิทรรศการเสมือนจริง เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7</p>

              <table className="vr-meta">
                <tbody>
                  <tr>
                    <th>เจ้าของโครงการ</th>
                    <td>พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว สถาบันพระปกเกล้า</td>
                  </tr>
                  <tr>
                    <th>เว็บไซต์</th>
                    <td>{window.location.host}</td>
                  </tr>
                  <tr>
                    <th>ช่วงข้อมูลรายวัน</th>
                    <td>
                      {first && last ? `${fmtDate(first)} – ${fmtDate(last)}` : '-'} ({data.range} วัน)
                    </td>
                  </tr>
                  <tr>
                    <th>วันที่ออกรายงาน</th>
                    <td>{issued.toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short' })} น.</td>
                  </tr>
                  <tr>
                    <th>ผู้จัดทำรายงาน</th>
                    <td>{adminName}</td>
                  </tr>
                </tbody>
              </table>

              <h2 className="vr-h2">1. สรุปภาพรวม</h2>
              <div className="vr-kpis">
                <div className="vr-kpi"><small>ผู้เข้าชมสะสม</small><b>{nf(data.total)}</b><em>คน</em></div>
                <div className="vr-kpi"><small>วันนี้</small><b>{nf(data.stats.today.visitors)}</b><em>เปิดหน้า {nf(data.stats.today.page_views)} ครั้ง</em></div>
                <div className="vr-kpi"><small>7 วันล่าสุด</small><b>{nf(data.stats.last7.visitors)}</b><em>เปิดหน้า {nf(data.stats.last7.page_views)} ครั้ง</em></div>
                <div className="vr-kpi"><small>30 วันล่าสุด</small><b>{nf(data.stats.last30.visitors)}</b><em>เปิดหน้า {nf(data.stats.last30.page_views)} ครั้ง</em></div>
                <div className="vr-kpi"><small>การเปิดหน้ารวม</small><b>{nf(data.page_views_total)}</b><em>ตั้งแต่เริ่มนับ</em></div>
              </div>
              <p className="vr-note">
                นับ “ผู้เข้าชมไม่ซ้ำต่อวัน” (เปิดกี่หน้าในวันเดียวกันนับเป็น 1 คน) และ “การเปิดหน้า” ทุกครั้ง ตัดวันเที่ยงคืนเวลาไทย ไม่นับบอทและหน้าผู้ดูแลระบบ
                {data.adjustment !== 0 &&
                  ` · ยอดสะสมประกอบด้วยยอดจริงจากระบบ ${nf(data.real_total)} ${data.adjustment > 0 ? 'บวก' : 'ลบ'} ค่าปรับโดยผู้ดูแลระบบ ${nf(Math.abs(data.adjustment))}`}
              </p>

              <h2 className="vr-h2">2. สถิติรายวัน ({data.range} วันล่าสุด)</h2>
              <PrintChart daily={data.daily} />
              <p className="vr-note">แท่ง = ผู้เข้าชมไม่ซ้ำ · เส้นประ = จำนวนการเปิดหน้า</p>
              <table className="vr-table" style={{ marginTop: '2.5mm' }}>
                <thead>
                  <tr>
                    <th>วันที่</th>
                    <th className="n">ผู้เข้าชม (คน)</th>
                    <th className="n">การเปิดหน้า (ครั้ง)</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.daily].reverse().map((d) => (
                    <tr key={d.day}>
                      <td>{fmtDate(d.day)}</td>
                      <td className="n">{nf(d.visitors)}</td>
                      <td className="n">{nf(d.page_views)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>รวม {data.range} วัน</td>
                    <td className="n">{nf(sum('visitors'))}</td>
                    <td className="n">{nf(sum('page_views'))}</td>
                  </tr>
                </tfoot>
              </table>

              <h2 className="vr-h2">3. สถิติรายเดือน</h2>
              <table className="vr-table">
                <thead>
                  <tr>
                    <th>เดือน</th>
                    <th className="n">จำนวนวันที่มีข้อมูล</th>
                    <th className="n">ผู้เข้าชม (รวมรายวัน)</th>
                    <th className="n">การเปิดหน้า (ครั้ง)</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map(([k, v]) => (
                    <tr key={k}>
                      <td>{fmtMonth(k)}</td>
                      <td className="n">{v.days}</td>
                      <td className="n">{nf(v.visitors)}</td>
                      <td className="n">{nf(v.page_views)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h2 className="vr-h2">4. สถิติรายปี</h2>
              <table className="vr-table">
                <thead>
                  <tr>
                    <th>ปี (พ.ศ.)</th>
                    <th className="n">จำนวนวันที่มีข้อมูล</th>
                    <th className="n">ผู้เข้าชม (รวมรายวัน)</th>
                    <th className="n">การเปิดหน้า (ครั้ง)</th>
                  </tr>
                </thead>
                <tbody>
                  {years.map(([k, v]) => (
                    <tr key={k}>
                      <td>{parse(`${k}-01-01`).toLocaleDateString('th-TH', { year: 'numeric', timeZone: 'Asia/Bangkok' })}</td>
                      <td className="n">{v.days}</td>
                      <td className="n">{nf(v.visitors)}</td>
                      <td className="n">{nf(v.page_views)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="vr-note">
                รายเดือนและรายปีคำนวณจากข้อมูลรายวันย้อนหลังไม่เกิน {longDaily.length} วัน โดยรวมผู้เข้าชมไม่ซ้ำของแต่ละวัน (คนที่กลับมาหลายวันถูกนับทุกวันที่เข้า)
                จึงเป็นจำนวน “ครั้งที่เข้าชมรายวัน” ไม่ใช่จำนวนคนไม่ซ้ำของทั้งเดือนหรือทั้งปี
              </p>

              <h2 className="vr-h2">5. หน้ายอดนิยม ภาษา และอุปกรณ์ ({data.range} วันล่าสุด)</h2>
              <div className="vr-cols">
                <Breakdown title="หน้ายอดนิยม" head="หน้า" rows={data.pages.map((p) => ({ label: pageName(p.page), n: p.views }))} />
                <Breakdown title="ภาษาที่ใช้" head="ภาษา" rows={data.languages.map((l) => ({ label: LANG[l.lang] ?? l.lang, n: l.count }))} />
                <Breakdown title="อุปกรณ์" head="อุปกรณ์" rows={data.devices.map((d) => ({ label: DEVICE[d.device] ?? d.device, n: d.count }))} />
              </div>

              <div className="vr-sign">
                <div>
                  <hr />
                  ผู้จัดทำรายงาน
                  <small>({adminName})</small>
                </div>
                <div>
                  <hr />
                  ผู้ตรวจสอบ
                  <small>(………………………………………)</small>
                </div>
              </div>
            </td>
          </tr>
        </tbody>

        <tfoot>
          <tr>
            <td>
              <div className="vr-foot">
                <span>
                  รายงานนี้สร้างจากระบบโดยอัตโนมัติ · ออกแบบและพัฒนาระบบโดย <b>ThCodeCraft</b>
                </span>
                <span>{window.location.host}</span>
              </div>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>,
    document.body
  );
}
