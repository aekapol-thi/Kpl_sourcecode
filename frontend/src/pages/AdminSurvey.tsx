import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi, isTranslated } from '@/services/adminApi';
import { QrExport, type QrTarget } from '@/components/QrExport';
import type { L3Text, Survey, SurveyQuestion, SurveyQuestionSummary, SurveyQuestionType, SurveySummary } from '@/types';
import { BASE } from '@/utils/base';

const TYPE_LABEL: Record<SurveyQuestionType, string> = {
  rating: '⭐ ให้คะแนน 1–5 ดาว',
  single: '🔘 เลือกตอบข้อเดียว',
  multi: '☑️ เลือกตอบได้หลายข้อ',
  yesno: '👍 ใช่ / ไม่ใช่',
  text: '✍️ พิมพ์ข้อความ',
};

const rid = (prefix: string) => `${prefix}${Math.random().toString(36).slice(2, 6)}`;
const empty = (): L3Text => ({ th: '', en: '', zh: '' });
const fmtDay = (d: string) => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
const pct = (n: number, t: number) => (t > 0 ? Math.round((n / t) * 1000) / 10 : 0);

/** แท็บ "แบบสอบถาม": สรุปผล + รายงาน PDF และจัดการคำถาม */
export function SurveyPanel() {
  const [view, setView] = useState<'results' | 'edit'>('results');
  return (
    <div className="as">
      <div className="as-switch" role="tablist">
        <button type="button" role="tab" aria-selected={view === 'results'} className={view === 'results' ? 'is-on' : ''} onClick={() => setView('results')}>
          📊 สรุปผล / รายงาน PDF
        </button>
        <button type="button" role="tab" aria-selected={view === 'edit'} className={view === 'edit' ? 'is-on' : ''} onClick={() => setView('edit')}>
          ✏️ จัดการคำถาม
        </button>
      </div>
      {view === 'results' ? <ResultsView /> : <EditorView />}
    </div>
  );
}

// ───────────────────────── สรุปผล ─────────────────────────

function ResultsView() {
  const [range, setRange] = useState<{ from: string; to: string }>({ from: '', to: '' });
  const [data, setData] = useState<SurveySummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<'' | 'th' | 'en'>('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const params = useMemo(() => ({ ...(range.from ? { from: range.from } : {}), ...(range.to ? { to: range.to } : {}) }), [range]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await adminApi.surveySummary(params));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    void load();
  }, [load]);

  const download = async (lang: 'th' | 'en') => {
    setBusy(lang);
    setMsg(null);
    try {
      const blob = await adminApi.surveyReport(params, lang);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `survey-report-${new Date().toISOString().slice(0, 10)}-${lang}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMsg('✅ ดาวน์โหลดรายงานแล้ว');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const clearAll = async () => {
    try {
      const r = await adminApi.clearSurveyResponses();
      setConfirmClear(false);
      setMsg(`🗑 ล้างคำตอบแล้ว ${r.deleted} รายการ`);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // ชื่อแบบสอบถามสำหรับพิมพ์บนการ์ด QR
  const [surveyTitle, setSurveyTitle] = useState('แบบสอบถามความพึงพอใจ');
  useEffect(() => {
    adminApi
      .getSurvey()
      .then((r) => r.content.title.th.trim() && setSurveyTitle(r.content.title.th.trim()))
      .catch(() => undefined);
  }, []);
  const qrTargets: QrTarget[] = [
    {
      key: 'survey',
      label: 'แบบสอบถาม (/survey)',
      path: '/survey',
      card: {
        title: surveyTitle,
        subtitle: 'เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7',
        call: 'สแกน QR Code เพื่อตอบแบบสอบถาม',
        callEn: 'Scan to take our survey',
        note: 'ไม่เก็บชื่อ อีเมล หรือข้อมูลส่วนตัว — ใช้เวลาประมาณ 2 นาที',
      },
    },
    {
      key: 'home',
      label: 'หน้าแรกนิทรรศการออนไลน์ (/)',
      path: '/',
      card: {
        title: 'นิทรรศการเสมือนจริง',
        subtitle: 'เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี',
        call: 'สแกน QR Code เพื่อเข้าชมนิทรรศการออนไลน์',
        callEn: 'Scan to visit the virtual exhibition',
        note: 'เดินชม 3 มิติได้ทุกที่ ทุกเวลา ผ่านมือถือหรือคอมพิวเตอร์',
      },
    },
  ];

  const rated = data?.questions.filter((q) => q.type === 'rating' && q.answered > 0) ?? [];
  const overall = rated.length ? rated.reduce((s, q) => s + (q.average ?? 0), 0) / rated.length : null;
  const maxDaily = Math.max(1, ...(data?.daily.map((d) => d.count) ?? [1]));

  return (
    <>
      <div className="admin-card as-filter">
        <div className="as-filter-row">
          <label className="admin-field">
            <span>ตั้งแต่วันที่</span>
            <input type="date" value={range.from} max={range.to || undefined} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
          </label>
          <label className="admin-field">
            <span>ถึงวันที่</span>
            <input type="date" value={range.to} min={range.from || undefined} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
          </label>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setRange({ from: '', to: '' })} disabled={!range.from && !range.to}>
            ทุกช่วงเวลา
          </button>
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void load()} disabled={loading}>
            🔄 รีเฟรช
          </button>
        </div>
        <div className="as-report">
          <button type="button" className="admin-btn admin-btn-primary" disabled={busy !== '' || !data || data.total === 0} onClick={() => void download('th')}>
            {busy === 'th' ? '⏳ กำลังสร้างรายงาน…' : '📄 ดาวน์โหลดรายงาน PDF (ภาษาไทย)'}
          </button>
          <button type="button" className="admin-btn admin-btn-ghost" disabled={busy !== '' || !data || data.total === 0} onClick={() => void download('en')}>
            {busy === 'en' ? '⏳ กำลังสร้างรายงาน…' : '📄 PDF (English)'}
          </button>
          <small className="admin-muted">รายงานตามช่วงวันที่ที่เลือกด้านบน · ฟอนต์ไทยฝังในไฟล์ · ข้อความจีนในรายงานจะแสดงเป็นภาษาไทย</small>
        </div>
      </div>

      <QrExport targets={qrTargets} filePrefix="rambhai" />

      {error && <p className="admin-alert admin-alert-error">{error}</p>}
      {msg && <p className="admin-alert admin-alert-success">{msg}</p>}
      {loading && !data && <p className="admin-muted">กำลังโหลด…</p>}

      {data && data.total === 0 && (
        <div className="admin-card">
          <p className="admin-muted">ยังไม่มีผู้ตอบแบบสอบถามในช่วงเวลานี้ — ผู้ชมตอบได้ที่หน้า <code>/survey</code> (มีลิงก์บนหน้าแรก)</p>
        </div>
      )}

      {data && data.total > 0 && (
        <>
          <div className="as-stats">
            <div className="as-stat">
              <strong>{data.total.toLocaleString('th-TH')}</strong>
              <span>ผู้ตอบทั้งหมด</span>
            </div>
            <div className="as-stat">
              <strong>{overall === null ? '–' : overall.toFixed(2)}</strong>
              <span>คะแนนเฉลี่ยรวม (เต็ม 5)</span>
            </div>
            <div className="as-stat">
              <strong>{data.lastAt ? fmtDateTime(data.lastAt) : '–'}</strong>
              <span>ตอบล่าสุด</span>
            </div>
          </div>

          <div className="admin-card">
            <h3>จำนวนผู้ตอบรายวัน</h3>
            <div className="as-daily" role="img" aria-label="จำนวนผู้ตอบรายวัน">
              {data.daily.slice(-45).map((d) => (
                <div key={d.day} className="as-daily-col" title={`${fmtDay(d.day)}: ${d.count} คน`}>
                  <i style={{ height: `${Math.max(6, (d.count / maxDaily) * 100)}%` }} />
                  <small>{new Date(d.day).getDate()}</small>
                </div>
              ))}
            </div>
          </div>

          {data.questions.map((q, i) => (
            <QuestionResult key={q.id} q={q} no={i + 1} total={data.total} />
          ))}
        </>
      )}

      {data && data.total > 0 && (
        <div className="admin-card as-danger">
          <h3>ล้างข้อมูลคำตอบ</h3>
          <p className="admin-muted">ใช้เมื่อต้องการเริ่มรอบสำรวจใหม่ หรือล้างข้อมูลทดสอบ — ลบคำตอบทั้งหมด (ทุกช่วงวันที่) และกู้คืนไม่ได้ ควรดาวน์โหลดรายงาน PDF เก็บไว้ก่อน</p>
          {!confirmClear ? (
            <button type="button" className="rm-door-del" onClick={() => setConfirmClear(true)}>
              🗑 ล้างคำตอบทั้งหมด…
            </button>
          ) : (
            <div className="as-confirm">
              <b>ยืนยันลบคำตอบทั้งหมดถาวร?</b>
              <button type="button" className="admin-btn admin-btn-danger" onClick={() => void clearAll()}>
                ยืนยันลบ
              </button>
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setConfirmClear(false)}>
                ยกเลิก
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Bar({ label, count, base }: { label: string; count: number; base: number }) {
  return (
    <div className="as-row">
      <span className="as-row-label">{label}</span>
      <div className="as-track">
        <i style={{ width: `${base > 0 ? (count / base) * 100 : 0}%` }} />
      </div>
      <span className="as-row-val">
        {count} <small>({pct(count, base)}%)</small>
      </span>
    </div>
  );
}

function QuestionResult({ q, no, total }: { q: SurveyQuestionSummary; no: number; total: number }) {
  return (
    <div className="admin-card as-q">
      <h3>
        <span className="as-no">{no}</span> {q.text.th}
      </h3>
      <p className="admin-muted">
        {TYPE_LABEL[q.type]} · ตอบ {q.answered} จาก {total} คน
      </p>

      {q.type === 'rating' && (
        <div className="as-rating">
          <div className="as-avg">
            <strong>{(q.average ?? 0).toFixed(2)}</strong>
            <span>/ 5</span>
          </div>
          <div className="as-rows">
            {[5, 4, 3, 2, 1].map((s) => (
              <Bar key={s} label={`${s} ดาว`} count={q.distribution?.[s - 1] ?? 0} base={q.answered} />
            ))}
          </div>
        </div>
      )}

      {(q.type === 'single' || q.type === 'multi' || q.type === 'yesno') && (
        <div className="as-rows">
          {(q.options ?? []).map((o) => (
            <Bar key={o.id} label={o.text.th} count={o.count} base={q.answered} />
          ))}
        </div>
      )}

      {q.type === 'text' && (
        <ul className="as-comments">
          {(q.comments ?? []).length === 0 && <li className="admin-muted">ยังไม่มีข้อความ</li>}
          {(q.comments ?? []).map((c, i) => (
            <li key={i}>
              <p>{c.text}</p>
              <small>{fmtDateTime(c.at)}</small>
            </li>
          ))}
          {(q.commentTotal ?? 0) > (q.comments?.length ?? 0) && <li className="admin-muted">แสดง {q.comments?.length} จาก {q.commentTotal} รายการล่าสุด (รายงาน PDF แสดง 40 รายการล่าสุด)</li>}
        </ul>
      )}
    </div>
  );
}

// ───────────────────────── จัดการคำถาม ─────────────────────────

interface L3FieldProps {
  label: string;
  value: L3Text;
  onChange: (v: L3Text) => void;
  multiline?: boolean;
}

/** ช่อง 3 ภาษา: ไทยเป็นหลัก อังกฤษ/จีนพับไว้ (ใช้ปุ่ม "แปลที่ว่างทั้งหมด" ด้านบนช่วยแปล) */
function L3Field({ label, value, onChange, multiline }: L3FieldProps) {
  const [open, setOpen] = useState(false);
  const input = (lang: keyof L3Text) =>
    multiline ? (
      <textarea rows={3} value={value[lang]} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />
    ) : (
      <input type="text" value={value[lang]} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />
    );
  const incomplete = !isTranslated(value.th, value.en) || !isTranslated(value.th, value.zh);
  return (
    <div className="admin-field hm-l3">
      <span>{label}</span>
      {input('th')}
      <button type="button" className="rm-door-del rm-close" onClick={() => setOpen((v) => !v)}>
        🌐 {open ? 'ซ่อน' : 'ดู/แก้'} อังกฤษ · จีน {incomplete ? '(ยังไม่ครบ)' : ''}
      </button>
      {open && (
        <div className="hm-l3-extra">
          <label>
            English
            {input('en')}
          </label>
          <label>
            中文
            {input('zh')}
          </label>
        </div>
      )}
    </div>
  );
}

function validate(s: Survey): string | null {
  if (!s.title.th.trim()) return 'กรุณากรอกชื่อแบบสอบถาม (ภาษาไทย)';
  if (s.questions.length === 0) return 'ต้องมีอย่างน้อย 1 คำถาม';
  for (let i = 0; i < s.questions.length; i += 1) {
    const q = s.questions[i];
    if (!q.text.th.trim()) return `ข้อ ${i + 1}: กรุณากรอกคำถาม (ภาษาไทย)`;
    if (q.type === 'single' || q.type === 'multi') {
      if (q.options.length < 2) return `ข้อ ${i + 1}: ต้องมีอย่างน้อย 2 ตัวเลือก`;
      if (q.options.some((o) => !o.text.th.trim())) return `ข้อ ${i + 1}: มีตัวเลือกที่ยังไม่กรอกข้อความ`;
    }
  }
  return null;
}

function EditorView() {
  const [survey, setSurvey] = useState<Survey | null>(null);
  const [custom, setCustom] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [addType, setAddType] = useState<SurveyQuestionType>('rating');

  useEffect(() => {
    adminApi
      .getSurvey()
      .then((r) => {
        setSurvey(r.content);
        setCustom(r.custom);
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  // เตือนเมื่อจะออกจากหน้าโดยยังไม่บันทึก
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const update = (fn: (s: Survey) => Survey) => {
    setSurvey((s) => (s ? fn(s) : s));
    setDirty(true);
    setMsg(null);
  };
  const setQ = (i: number, patch: Partial<SurveyQuestion>) =>
    update((s) => ({ ...s, questions: s.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) }));
  const move = (i: number, d: -1 | 1) =>
    update((s) => {
      const list = s.questions.slice();
      const j = i + d;
      if (j < 0 || j >= list.length) return s;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...s, questions: list };
    });

  const addQuestion = () =>
    update((s) => {
      const ids = new Set(s.questions.map((q) => q.id));
      let id = rid('q');
      while (ids.has(id)) id = rid('q');
      const q: SurveyQuestion = {
        id,
        type: addType,
        text: empty(),
        required: false,
        options: addType === 'single' || addType === 'multi' ? [{ id: rid('o'), text: empty() }, { id: rid('o'), text: empty() }] : [],
      };
      return { ...s, questions: [...s.questions, q] };
    });

  /**
   * แปลด้วย AI: overwrite=false เติมเฉพาะช่องที่ยังไม่มีคำแปลที่ใช้ได้ (ว่าง หรือยังเป็นภาษาไทย)
   * overwrite=true แปลใหม่ทุกช่อง (ใช้เมื่อแก้ข้อความไทยแล้ว) — ตัวเรียกแปลลองซ้ำเองจนครบ แล้วรายงานตามจริง
   */
  const translateAll = async (overwrite: boolean) => {
    if (!survey) return;
    setTranslating(true);
    setError(null);
    setMsg(null);
    try {
      type Ref = { get: () => L3Text; set: (v: L3Text) => void };
      const next: Survey = JSON.parse(JSON.stringify(survey));
      const refs: Ref[] = [
        { get: () => next.title, set: (v) => (next.title = v) },
        { get: () => next.intro, set: (v) => (next.intro = v) },
        { get: () => next.thanks, set: (v) => (next.thanks = v) },
      ];
      next.questions.forEach((q) => {
        refs.push({ get: () => q.text, set: (v) => (q.text = v) });
        q.options.forEach((o) => refs.push({ get: () => o.text, set: (v) => (o.text = v) }));
      });
      const incomplete = (v: L3Text) => !isTranslated(v.th, v.en) || !isTranslated(v.th, v.zh);
      const todo = refs.filter((r) => r.get().th.trim() && (overwrite || incomplete(r.get())));
      if (todo.length === 0) {
        setMsg('ทุกข้อความมีภาษาอังกฤษและจีนครบแล้ว');
        return;
      }
      const texts: Record<string, string> = {};
      todo.forEach((r, k) => (texts[`t${k}`] = r.get().th));
      const res = await adminApi.translate(texts, ['en', 'zh']);
      todo.forEach((r, k) => {
        const cur = r.get();
        const tr = res[`t${k}`] ?? {};
        const useEn = overwrite || !isTranslated(cur.th, cur.en);
        const useZh = overwrite || !isTranslated(cur.th, cur.zh);
        r.set({ th: cur.th, en: useEn ? tr.en ?? cur.en : cur.en, zh: useZh ? tr.zh ?? cur.zh : cur.zh });
      });
      const left = todo.filter((r) => incomplete(r.get())).length;
      setSurvey(next);
      setDirty(true);
      if (left === 0) setMsg(`✨ แปลครบทุกข้อความแล้ว (${todo.length} ข้อความ × อังกฤษ/จีน) — ตรวจทานแล้วกดบันทึก`);
      else setError(`⚠ แปลได้ ${todo.length - left} จาก ${todo.length} ข้อความ — ยังขาด ${left} ข้อความ (ข้อที่ขึ้น "ยังไม่ครบ") กดแปลอีกครั้งเพื่อลองใหม่ แล้วกดบันทึก`);
    } catch (e) {
      setError(`แปลไม่สำเร็จ: ${(e as Error).message}`);
    } finally {
      setTranslating(false);
    }
  };

  const save = async () => {
    if (!survey) return;
    const problem = validate(survey);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const r = await adminApi.saveSurvey(survey);
      setSurvey(r.content);
      setCustom(r.custom);
      setDirty(false);
      setMsg('✅ บันทึกแบบสอบถามแล้ว');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    try {
      const r = await adminApi.resetSurvey();
      setSurvey(r.content);
      setCustom(r.custom);
      setDirty(false);
      setMsg('↩ กลับไปใช้ชุดคำถามเริ่มต้นแล้ว');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!survey) return error ? <p className="admin-alert admin-alert-error">{error}</p> : <p className="admin-muted">กำลังโหลด…</p>;

  return (
    <>
      <div className="admin-card">
        <label className="as-toggle">
          <input type="checkbox" checked={survey.enabled} onChange={(e) => update((s) => ({ ...s, enabled: e.target.checked }))} />
          <span>
            <b>{survey.enabled ? '🟢 เปิดรับคำตอบ' : '⚪ ปิดรับคำตอบ'}</b>
            <small className="admin-muted"> — ปิดแล้วลิงก์แบบสอบถามบนหน้าแรกจะหายไป และหน้า /survey แจ้งว่าปิดรับ (ผลที่เก็บไว้ยังอยู่)</small>
          </span>
        </label>
        <L3Field label="ชื่อแบบสอบถาม" value={survey.title} onChange={(v) => update((s) => ({ ...s, title: v }))} />
        <L3Field label="ข้อความต้อนรับ (แสดงด้านบนแบบสอบถาม)" value={survey.intro} onChange={(v) => update((s) => ({ ...s, intro: v }))} multiline />
        <L3Field label="ข้อความขอบคุณ (แสดงหลังส่งคำตอบ)" value={survey.thanks} onChange={(v) => update((s) => ({ ...s, thanks: v }))} multiline />
        <p className="admin-muted">
          ⚠ คำตอบเก็บแบบไม่ระบุตัวตน (ไม่มีชื่อ อีเมล หรือเบอร์) — อย่าเพิ่มคำถามที่ขอข้อมูลส่วนบุคคล เว้นแต่มีหนังสือแจ้ง/ความยินยอมตามกฎหมายคุ้มครองข้อมูลส่วนบุคคล
        </p>
      </div>

      {survey.questions.map((q, i) => (
        <div className="admin-card as-edit-q" key={q.id}>
          <div className="as-edit-head">
            <span className="as-no">{i + 1}</span>
            <select className="admin-select" value={q.type} onChange={(e) => {
              const type = e.target.value as SurveyQuestionType;
              const needs = type === 'single' || type === 'multi';
              setQ(i, { type, options: needs ? (q.options.length >= 2 ? q.options : [{ id: rid('o'), text: empty() }, { id: rid('o'), text: empty() }]) : q.options });
            }}>
              {(Object.keys(TYPE_LABEL) as SurveyQuestionType[]).map((t) => (
                <option key={t} value={t}>{TYPE_LABEL[t]}</option>
              ))}
            </select>
            <label className="as-req">
              <input type="checkbox" checked={q.required} onChange={(e) => setQ(i, { required: e.target.checked })} /> บังคับตอบ
            </label>
            <span className="as-edit-actions">
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label="เลื่อนขึ้น">↑</button>
              <button type="button" className="admin-btn admin-btn-ghost" onClick={() => move(i, 1)} disabled={i === survey.questions.length - 1} aria-label="เลื่อนลง">↓</button>
              <button type="button" className="rm-door-del" onClick={() => update((s) => ({ ...s, questions: s.questions.filter((_, k) => k !== i) }))}>🗑 ลบ</button>
            </span>
          </div>
          <L3Field label="คำถาม" value={q.text} onChange={(v) => setQ(i, { text: v })} />

          {(q.type === 'single' || q.type === 'multi') && (
            <div className="as-options">
              <small className="admin-muted">ตัวเลือก (อย่างน้อย 2)</small>
              {q.options.map((o, k) => (
                <div className="as-option" key={o.id}>
                  <L3Field
                    label={`ตัวเลือก ${k + 1}`}
                    value={o.text}
                    onChange={(v) => setQ(i, { options: q.options.map((x, m) => (m === k ? { ...x, text: v } : x)) })}
                  />
                  <button type="button" className="rm-door-del" disabled={q.options.length <= 2} onClick={() => setQ(i, { options: q.options.filter((_, m) => m !== k) })}>
                    ✕
                  </button>
                </div>
              ))}
              {q.options.length < 12 && (
                <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setQ(i, { options: [...q.options, { id: rid('o'), text: empty() }] })}>
                  ＋ เพิ่มตัวเลือก
                </button>
              )}
            </div>
          )}
        </div>
      ))}

      <div className="admin-card as-add">
        <select className="admin-select" value={addType} onChange={(e) => setAddType(e.target.value as SurveyQuestionType)}>
          {(Object.keys(TYPE_LABEL) as SurveyQuestionType[]).map((t) => (
            <option key={t} value={t}>{TYPE_LABEL[t]}</option>
          ))}
        </select>
        <button type="button" className="admin-btn admin-btn-ghost" onClick={addQuestion} disabled={survey.questions.length >= 30}>
          ＋ เพิ่มคำถาม ({survey.questions.length}/30)
        </button>
        <small className="admin-muted">ลบหรือแก้ตัวเลือกของคำถามที่มีคนตอบแล้ว จะทำให้สรุปผลของข้อนั้นเปลี่ยนไป</small>
      </div>

      <div className="as-savebar">
        {/* ข้อความผลลัพธ์อยู่ในแถบล่างที่ลอยตามหน้าจอ — เห็นเสมอ ไม่ว่าเลื่อนอยู่ตรงไหนของรายการคำถาม */}
        {error && <p className="admin-alert admin-alert-error as-bar-alert">{error}</p>}
        {msg && <p className="admin-alert admin-alert-success as-bar-alert">{msg}</p>}
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => void save()} disabled={saving || !dirty}>
          {saving ? 'กำลังบันทึก…' : dirty ? '💾 บันทึกแบบสอบถาม' : 'บันทึกแล้ว'}
        </button>
        <button type="button" className="admin-btn admin-btn-ghost rm-translate" onClick={() => void translateAll(false)} disabled={translating || saving}>
          {translating ? '⏳ กำลังแปล… (อาจใช้เวลาสักครู่)' : '✨ แปลที่ยังไม่ครบเป็นอังกฤษ + จีนด้วย AI'}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          onClick={() => window.confirm('แปลใหม่ทุกข้อความ และแทนที่คำแปลอังกฤษ/จีนที่มีอยู่ในฟอร์มทั้งหมด?\n(ยังไม่บันทึกจนกว่าจะกดบันทึก)') && void translateAll(true)}
          disabled={translating || saving}
        >
          🔁 แปลใหม่ทั้งหมด
        </button>
        <a className="admin-btn admin-btn-ghost" href={`${BASE}/survey`} target="_blank" rel="noopener noreferrer">👁 ดูหน้าที่ผู้ชมเห็น ↗</a>
        {custom && (
          <button type="button" className="rm-door-del" onClick={() => void reset()} disabled={saving}>
            ↩ กลับไปใช้ชุดคำถามเริ่มต้น
          </button>
        )}
        {dirty && <span className="admin-muted">● มีการแก้ไขที่ยังไม่บันทึก</span>}
      </div>
    </>
  );
}
