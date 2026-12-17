import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/hooks/useLang';
import type { L3Text } from '@/types';
import { withBase } from '@/utils/base';

interface Item {
  year: L3Text;
  title: L3Text;
  text: L3Text;
}

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });
const UI = {
  span: t('ช่วงเวลา', 'Span', '时间跨度'),
  years: t('ปี', 'years', '年'),
  events: t('วาระสำคัญ', 'Milestones', '重要时刻'),
  from: t('เริ่ม', 'From', '起'),
  to: t('ถึง', 'To', '至'),
  more: t('อ่านต่อ', 'Read more', '展开'),
  less: t('ย่อ', 'Show less', '收起'),
};

const P = withBase('/images/exhibits/rambhai/photos/');
/** ภาพประจำวาระ: เลือกจากคำในหัวข้อ (ภาพจริงจากนิทรรศการ) — ไม่ตรงคำไหนใช้ภาพหมุนเวียน */
const PICKS: [RegExp, string][] = [
  [/สมภพ|ประสูติ|born|birth|诞/i, 'c1-01'],
  [/อภิเษก|wedding|marri|婚/i, 'c1-13'],
  [/สถาปนา|invest|册封/i, 'c1-20'],
  [/อังกฤษ|ยุโรป|england|europe|英国|欧洲/i, 'c1-34'],
  [/นิวัต|return|回国/i, 'c1-37'],
  [/สวนบ้านแก้ว|ban kaeo|班乔/i, 'c1-40'],
  [/ทอ|เสื่อ|weav|mat|编/i, 'c2-13'],
  [/ยูเนสโก|unesco|教科文/i, 'c2-02'],
  [/สวรรคต|passed|death|逝/i, 'c1-42'],
];
const FALLBACK = ['c1-21', 'c1-33', 'c2-05', 'c1-12', 'c2-16'];
function imageFor(item: Item, i: number) {
  const s = `${item.title.th} ${item.title.en} ${item.text.th.slice(0, 80)}`;
  const hit = PICKS.find(([re]) => re.test(s));
  return `${P}${hit ? hit[1] : FALLBACK[i % FALLBACK.length]}.webp`;
}
const yearNum = (y: string) => Number((y.match(/\d{4}/) ?? [])[0] ?? NaN);

/**
 * เส้นเวลาวาระสำคัญแบบ infographic: แถบสรุป (ช่วงปี · จำนวนวาระ) + เส้นทองเชื่อมเหรียญภาพ + การ์ดสลับบน/ล่าง
 * จอแคบเปลี่ยนเป็นแนวตั้ง · เส้นค่อย ๆ ลากเมื่อเลื่อนมาถึง · ข้อความยาวกด "อ่านต่อ"
 */
export function TimelineInfographic({ items }: { items: Item[] }) {
  const { ui } = useLang();
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setInView(true), io.disconnect()), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const years = items.map((it) => yearNum(it.year.th)).filter((n) => !Number.isNaN(n));
  const first = years.length ? Math.min(...years) : null;
  const last = years.length ? Math.max(...years) : null;

  return (
    <div ref={ref} className={`tl${inView ? ' is-in' : ''}`} style={{ ['--n' as string]: items.length }}>
      {first !== null && last !== null && (
        <div className="tl-stats">
          <div>
            <small>{ui(UI.from)}</small>
            <b>{first}</b>
          </div>
          <div className="tl-stats-mid">
            <small>{ui(UI.span)}</small>
            <b>
              {last - first} <em>{ui(UI.years)}</em>
            </b>
          </div>
          <div>
            <small>{ui(UI.to)}</small>
            <b>{last}</b>
          </div>
          <div>
            <small>{ui(UI.events)}</small>
            <b>{items.length}</b>
          </div>
        </div>
      )}

      <ol className="tl-track">
        <span className="tl-line" aria-hidden="true">
          <i />
        </span>
        {items.map((it, i) => {
          const big = it.year.th.match(/\d{4}/)?.[0] ?? '';
          const long = it.text.th.length > 160;
          const isOpen = open === i;
          return (
            <li key={i} className={`tl-item ${i % 2 ? 'is-down' : 'is-up'}`} style={{ ['--i' as string]: i }}>
              <figure className="tl-medal">
                <img src={imageFor(it, i)} alt="" loading="lazy" decoding="async" />
                <span className="tl-no">{String(i + 1).padStart(2, '0')}</span>
              </figure>
              <div className="tl-card">
                <span className="tl-year" aria-hidden="true">
                  {big}
                </span>
                <span className="tl-year-label">{ui(it.year)}</span>
                <h4>{ui(it.title)}</h4>
                <p className={long && !isOpen ? 'is-clamp' : ''}>{ui(it.text)}</p>
                {long && (
                  <button type="button" className="tl-more" onClick={() => setOpen(isOpen ? null : i)}>
                    {isOpen ? ui(UI.less) : ui(UI.more)} {isOpen ? '▲' : '▼'}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
