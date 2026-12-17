import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { BASE } from '@/utils/base';

/**
 * ส่งออก QR Code ของลิงก์ (แบบสอบถาม / หน้าแรก / ลิงก์อื่น) เป็น PNG · SVG · การ์ด A5 พร้อมพิมพ์
 * สร้างในเบราว์เซอร์ทั้งหมด (ไม่ส่งข้อมูลไปที่ไหน) และใช้โดเมนที่เปิด Admin อยู่เป็นค่าเริ่มต้น
 */

type Matrix = boolean[][];
const BORDER = 4; // ขอบขาวรอบ QR อย่างน้อย 4 โมดูลตามมาตรฐาน

function makeMatrix(text: string): Matrix {
  const qr = qrcode(0, 'Q'); // ระดับแก้ไขข้อผิดพลาด Q (~25%) ทนรอยเปื้อน/พิมพ์เล็ก
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

function toSvg(m: Matrix, dark = '#000000'): string {
  const n = m.length;
  const size = n + BORDER * 2;
  let d = '';
  m.forEach((row, r) => {
    let c = 0;
    while (c < n) {
      if (!row[c]) {
        c += 1;
        continue;
      }
      let e = c;
      while (e < n && row[e]) e += 1;
      d += `M${c + BORDER} ${r + BORDER}h${e - c}v1h-${e - c}z`;
      c = e;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 10}" height="${size * 10}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#ffffff"/><path d="${d}" fill="${dark}"/></svg>`;
}

/** วาด QR ลง canvas ด้วยโมดูลขนาดจำนวนเต็มพิกเซล (ขอบคม ไม่เบลอ สแกนง่าย) */
function drawQr(ctx: CanvasRenderingContext2D, m: Matrix, x: number, y: number, module: number, border = BORDER) {
  const n = m.length;
  const size = (n + border * 2) * module;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#000000';
  m.forEach((row, r) =>
    row.forEach((on, c) => {
      if (on) ctx.fillRect(x + (c + border) * module, y + (r + border) * module, module, module);
    })
  );
  return size;
}

function pngOf(m: Matrix, target = 1000): Promise<Blob> {
  const n = m.length + BORDER * 2;
  const module = Math.max(4, Math.floor(target / n));
  const cv = document.createElement('canvas');
  cv.width = cv.height = n * module;
  const ctx = cv.getContext('2d')!;
  drawQr(ctx, m, 0, 0, module);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('สร้างภาพไม่สำเร็จ'))), 'image/png'));
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

interface CardText {
  title: string;
  subtitle: string;
  call: string;
  callEn: string;
  note: string;
}

/** การ์ด A5 (1240×1754 px = 300 dpi) ธีมเขียว-ทอง */
async function cardOf(m: Matrix, url: string, t: CardText, scale = 1): Promise<Blob> {
  // รอฟอนต์ Bai Jamjuree โหลดก่อนวาด ไม่งั้นจะได้ฟอนต์สำรอง
  await Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 40px "Bai Jamjuree"`, 'กขค ABC')));
  const W = 1240;
  const H = 1754;
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * scale);
  cv.height = Math.round(H * scale);
  const ctx = cv.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#6c2d47';
  ctx.fillRect(0, 0, W, 330);
  ctx.fillStyle = '#d2708d';
  ctx.fillRect(0, 330, W, 16);
  ctx.fillRect(0, H - 40, W, 40);
  ctx.fillStyle = '#6c2d47';
  ctx.fillRect(0, H - 34, W, 34);

  const center = (text: string, y: number, weight: string, size: number, color: string, maxW = W - 120) => {
    let s = size;
    ctx.font = `${weight} ${s}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
    while (ctx.measureText(text).width > maxW && s > 20) {
      s -= 2;
      ctx.font = `${weight} ${s}px "Bai Jamjuree", "Noto Sans Thai", Tahoma, sans-serif`;
    }
    ctx.fillStyle = color;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, (W - ctx.measureText(text).width) / 2, y);
  };

  center(t.title, 160, '700', 84, '#ffffff');
  center(t.subtitle, 255, '500', 44, '#f1b5c7');
  center(t.call, 480, '600', 62, '#6c2d47');
  center(t.callEn, 548, '400', 40, '#666666');

  const n = m.length + BORDER * 2;
  const size = 820;
  const module = Math.floor(size / n);
  const qrSize = n * module;
  const x = Math.round((W - qrSize) / 2);
  const y = 620;
  ctx.strokeStyle = '#d2708d';
  ctx.lineWidth = 8;
  roundRect(ctx, x - 28, y - 28, qrSize + 56, qrSize + 56, 36);
  ctx.stroke();
  drawQr(ctx, m, x, y, module);

  center(url.replace(/^https?:\/\//, ''), y + qrSize + 92, '600', 48, '#6c2d47');
  center(t.note, y + qrSize + 168, '400', 38, '#666666');
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('สร้างภาพไม่สำเร็จ'))), 'image/png'));
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export interface QrTarget {
  key: string;
  label: string;
  path: string;
  card: CardText;
}

interface Props {
  targets: QrTarget[];
  /** ใช้ตั้งชื่อไฟล์ เช่น "survey" → survey-qr.png */
  filePrefix?: string;
}

export function QrExport({ targets, filePrefix = 'qr' }: Props) {
  const [key, setKey] = useState(targets[0]?.key ?? '');
  const target = targets.find((t) => t.key === key) ?? targets[0];
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const [custom, setCustom] = useState<string | null>(null);
  const url = (custom ?? `${origin}${BASE}${target?.path ?? '/'}`).trim();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState<string | null>(null);

  // เปลี่ยนปลายทาง → ใช้ลิงก์ตามปลายทางนั้นใหม่
  useEffect(() => setCustom(null), [key]);

  const valid = useMemo(() => {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, [url]);
  // เข้ารหัสอักขระที่ไม่ใช่ ASCII (เช่น ภาษาไทย) ให้ QR อ่านได้ทุกเครื่อง
  const href = valid ? new URL(url).href : '';
  const matrix = useMemo(() => (valid ? makeMatrix(href) : null), [valid, href]);
  const svg = useMemo(() => (matrix ? toSvg(matrix) : ''), [matrix]);

  const run = async (kind: 'png' | 'svg' | 'card') => {
    if (!matrix || !target) return;
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'svg') download(new Blob([svg], { type: 'image/svg+xml' }), `${filePrefix}-${target.key}-qr.svg`);
      else if (kind === 'png') download(await pngOf(matrix), `${filePrefix}-${target.key}-qr.png`);
      else download(await cardOf(matrix, href, target.card), `${filePrefix}-${target.key}-qr-card-A5.png`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  // ให้ทดสอบ/ตรวจสอบจากภายนอกได้ (ใช้เฉพาะตอนพัฒนา ไม่มีผลต่อการใช้งานปกติ)
  useEffect(() => {
    if (!/[?&]debug=1/.test(window.location.search)) return;
    (window as unknown as { __qr?: unknown }).__qr = matrix ? { href, png: () => pngOf(matrix), card: (s: number) => cardOf(matrix, href, target.card, s) } : undefined;
  }, [matrix, href, target]);

  if (!target) return null;
  return (
    <div className="admin-card qrx">
      <h3>📱 QR Code (ส่งออกเป็นไฟล์)</h3>
      <p className="admin-muted">
        สร้างจากลิงก์ด้านล่าง ใช้โดเมนที่เปิด Admin อยู่เป็นค่าเริ่มต้น — ดาวน์โหลดไปพิมพ์ติดป้าย/ใส่โปสเตอร์ได้ทันที (สร้างในเบราว์เซอร์ ไม่ส่งข้อมูลไปที่ไหน)
      </p>
      <div className="qrx-body">
        <div className="qrx-preview" aria-label="ตัวอย่าง QR Code">
          {matrix ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="admin-muted">ลิงก์ไม่ถูกต้อง</span>}
        </div>
        <div className="qrx-form">
          {targets.length > 1 && (
            <label className="admin-field">
              <span>ปลายทางของ QR</span>
              <select className="admin-select" value={key} onChange={(e) => setKey(e.target.value)}>
                {targets.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="admin-field">
            <span>ลิงก์ที่จะเข้ารหัสใน QR (แก้ได้ เช่น ถ้าใช้โดเมนอื่น)</span>
            <input type="url" value={url} onChange={(e) => setCustom(e.target.value)} spellCheck={false} />
          </label>
          {!valid && <p className="admin-alert admin-alert-error">ลิงก์ต้องขึ้นต้นด้วย https:// หรือ http://</p>}
          {valid && /localhost|127\.0\.0\.1/.test(url) && (
            <p className="admin-alert admin-alert-error">ลิงก์นี้ใช้ได้เฉพาะในเครื่องคุณ (localhost) — ผู้ชมสแกนแล้วเปิดไม่ได้ ควรเปิด Admin ผ่านโดเมนจริงก่อนสร้าง QR</p>
          )}
          <div className="qrx-btns">
            <button type="button" className="admin-btn admin-btn-primary" disabled={!matrix || busy !== ''} onClick={() => void run('card')}>
              {busy === 'card' ? '⏳ กำลังสร้าง…' : '🖨 การ์ด A5 พร้อมพิมพ์ (PNG)'}
            </button>
            <button type="button" className="admin-btn admin-btn-ghost" disabled={!matrix || busy !== ''} onClick={() => void run('png')}>
              ⬇ QR เปล่า (PNG)
            </button>
            <button type="button" className="admin-btn admin-btn-ghost" disabled={!matrix || busy !== ''} onClick={() => void run('svg')}>
              ⬇ เวกเตอร์ (SVG)
            </button>
          </div>
          <small className="admin-muted">QR เก็บที่อยู่ลิงก์ — ถ้าเปลี่ยนโดเมนต้องสร้างใหม่ · พิมพ์ให้กว้างอย่างน้อย 2.5 ซม. สีดำบนพื้นขาว · การ์ด A5 ความละเอียด 300 dpi</small>
          {error && <p className="admin-alert admin-alert-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}
