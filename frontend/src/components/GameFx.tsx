import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/hooks/useLang';
import type { L3Text, LeaderEntry } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

export const FX_UI = {
  play: t('เริ่มเล่น', 'Play', '开始游戏'),
  howTo: t('วิธีเล่น', 'How to play', '玩法'),
  champion: t('แชมป์ตอนนี้', 'Current champion', '当前冠军'),
  beat: t('ทำคะแนนให้ชนะ!', 'Beat this score!', '挑战这个分数！'),
  noChamp: t('ยังไม่มีแชมป์ — คุณอาจเป็นคนแรก!', 'No champion yet — it could be you!', '还没有冠军——也许就是你！'),
  go: t('เริ่ม!', 'GO!', '开始！'),
  sound: t('เสียง', 'Sound', '声音'),
  combo: t('คอมโบ', 'COMBO', '连击'),
  timeUp: t('หมดเวลา!', "Time's up!", '时间到！'),
  timeUpText: t('ลองอีกครั้ง เร็วขึ้นอีกนิดนะ', 'Try again — a little faster!', '再试一次，快一点！'),
  tryAgain: t('ลองอีกครั้ง', 'Try again', '再试一次'),
  menu: t('เมนูเกม', 'Game menu', '游戏菜单'),
};

/* ---------- เสียงเอฟเฟกต์ (สังเคราะห์ด้วย Web Audio — ไม่ต้องโหลดไฟล์) ---------- */
const MUTE_KEY = 'rambhai-game-mute';
let ctx: AudioContext | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
})();
function audio() {
  if (muted) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
function tone(freq: number, dur = 0.12, type: OscillatorType = 'sine', gain = 0.12, delay = 0) {
  const a = audio();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  const t0 = a.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
export const sfx = {
  flip: () => tone(520, 0.07, 'triangle', 0.08),
  match: (combo = 1) => [0, 1, 2].forEach((i) => tone(660 * Math.pow(1.26, i + Math.min(combo, 6) - 1), 0.16, 'sine', 0.12, i * 0.07)),
  miss: () => {
    tone(200, 0.18, 'sawtooth', 0.06);
    tone(150, 0.22, 'sawtooth', 0.05, 0.08);
  },
  tick: () => tone(880, 0.08, 'square', 0.05),
  go: () => tone(1320, 0.25, 'triangle', 0.12),
  warn: () => tone(440, 0.09, 'square', 0.05),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, i * 0.11)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, i * 0.18)),
};
export function useMute() {
  const [m, setM] = useState(muted);
  const toggle = () => {
    muted = !muted;
    setM(muted);
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      /* ไม่จำค่าก็ใช้งานได้ */
    }
    if (!muted) sfx.flip();
  };
  return { muted: m, toggle };
}
export function MuteButton() {
  const { ui } = useLang();
  const { muted: m, toggle } = useMute();
  return (
    <button type="button" className="gx-mute" onClick={toggle} aria-pressed={!m} title={ui(FX_UI.sound)}>
      {m ? '🔇' : '🔊'}
    </button>
  );
}

/* ---------- หน้าเริ่มเกม ---------- */
export function StartScreen({
  title,
  badge,
  image,
  rules,
  champion,
  children,
  onPlay,
}: {
  title: string;
  badge: string;
  image: string;
  rules: string[];
  champion: LeaderEntry | null | undefined;
  children?: React.ReactNode;
  onPlay: () => void;
}) {
  const { ui } = useLang();
  return (
    <div className="gx-start">
      <span className="gx-start-img" style={{ backgroundImage: `url(${image})` }} aria-hidden="true" />
      <div className="gx-start-box">
        <span className="gx-badge">{badge}</span>
        <h1 className="gx-start-title">{title}</h1>
        <div className="gx-start-champ">
          {champion ? (
            <>
              <small>👑 {ui(FX_UI.champion)}</small>
              <b>
                {champion.name} · {champion.points.toLocaleString()}
              </b>
              <em>{ui(FX_UI.beat)}</em>
            </>
          ) : (
            <small>👑 {ui(FX_UI.noChamp)}</small>
          )}
        </div>
        {children}
        <button type="button" className="gx-play" onClick={onPlay}>
          <i aria-hidden="true">▶</i> {ui(FX_UI.play)}
        </button>
        <details className="gx-rules">
          <summary>{ui(FX_UI.howTo)}</summary>
          <ul>
            {rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </details>
      </div>
    </div>
  );
}

/* ---------- นับถอยหลัง 3-2-1-GO ---------- */
export function Countdown({ onDone }: { onDone: () => void }) {
  const { ui } = useLang();
  const [n, setN] = useState(3);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    sfx.tick();
    const id = setInterval(() => {
      setN((v) => {
        const next = v - 1;
        if (next > 0) sfx.tick();
        else if (next === 0) sfx.go();
        else {
          clearInterval(id);
          setTimeout(() => done.current(), 0);
        }
        return next;
      });
    }, 750);
    return () => clearInterval(id);
  }, []);
  if (n < 0) return null;
  return (
    <div className="gx-count" aria-live="assertive">
      <span key={n} className={n === 0 ? 'is-go' : ''}>
        {n === 0 ? ui(FX_UI.go) : n}
      </span>
    </div>
  );
}

/* ---------- ดาว 1–3 ดวง ---------- */
export function Stars({ n }: { n: number }) {
  return (
    <div className="gx-stars" aria-label={`${n}/3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? 'is-on' : ''} style={{ animationDelay: `${0.25 + i * 0.22}s` }}>
          ★
        </span>
      ))}
    </div>
  );
}

/* ---------- ตัวเลขคะแนนเด้งขึ้นตรงจุดที่กด ---------- */
export interface Pop {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: 'good' | 'bad' | 'combo';
}
export function usePops() {
  const [pops, setPops] = useState<Pop[]>([]);
  const seq = useRef(0);
  const add = (el: Element | null, text: string, kind: Pop['kind'] = 'good') => {
    const r = el?.getBoundingClientRect();
    const id = ++seq.current;
    const p = { id, x: r ? r.left + r.width / 2 : window.innerWidth / 2, y: r ? r.top + r.height / 3 : window.innerHeight / 2, text, kind };
    setPops((list) => [...list, p]);
    setTimeout(() => setPops((list) => list.filter((q) => q.id !== id)), 1100);
  };
  const layer = (
    <div className="gx-pops" aria-hidden="true">
      {pops.map((p) => (
        <span key={p.id} className={`gx-pop is-${p.kind}`} style={{ left: p.x, top: p.y }}>
          {p.text}
        </span>
      ))}
    </div>
  );
  return { add, layer };
}

/* ---------- แถบเวลาถอยหลัง ---------- */
export function TimeBar({ left, total }: { left: number; total: number }) {
  const r = Math.max(0, Math.min(1, left / total));
  const sec = Math.max(0, Math.ceil(left));
  const mm = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  return (
    <div className={`gx-timebar${r < 0.25 ? ' is-low' : ''}`}>
      <i style={{ transform: `scaleX(${r})` }} />
      <span>⏱ {mm}</span>
    </div>
  );
}
