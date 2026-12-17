import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BOARD_UI, LeaderboardTable, SaveScore, useLeaderboard } from '@/components/GameLeaderboard';
import { Countdown, FX_UI, MuteButton, StartScreen, Stars, sfx } from '@/components/GameFx';
import { JIGSAW_PICTURES, JIGSAW_RULES, JIGSAW_SIZE, JIGSAW_UI, type JigsawLevel } from '@/data/jigsawGame';
import type { L3Text } from '@/types';
import { withBase } from '@/utils/base';

const LEVELS: JigsawLevel[] = ['easy', 'normal', 'hard'];

/** ด้านหนึ่งของชิ้นจิ๊กซอว์: จุด (ระยะตามขอบ, ความสูงเดือยออกด้านนอก) ของเส้นโค้ง Bezier */
const KNOB: number[][] = [
  [35, 0],
  [40, 0, 43, 3, 40, 8],
  [33, 19, 40, 25, 50, 25],
  [60, 25, 67, 19, 60, 8],
  [57, 3, 60, 0, 65, 0],
];
type Side = 'top' | 'right' | 'bottom' | 'left';
const POINT: Record<Side, (u: number, h: number) => string> = {
  top: (u, h) => `${u},${-h}`,
  right: (u, h) => `${100 + h},${u}`,
  bottom: (u, h) => `${100 - u},${100 + h}`,
  left: (u, h) => `${-h},${100 - u}`,
};
/** dir: 1 = เดือยยื่นออก · -1 = เว้าเข้า · 0 = ขอบตรง */
function edge(side: Side, dir: number): string {
  const p = POINT[side];
  if (!dir) return `L${p(100, 0)}`;
  const [start, ...curves] = KNOB;
  return `L${p(start[0], 0)} ${curves.map((c) => `C${p(c[0], c[1] * dir)} ${p(c[2], c[3] * dir)} ${p(c[4], c[5] * dir)}`).join(' ')} L${p(100, 0)}`;
}

/** รูปร่างของทุกชิ้น: ขอบที่ติดกันใช้เดือยคู่เดียวกัน (ฝั่งหนึ่งยื่น อีกฝั่งเว้า) */
function shapes(n: number): string[] {
  const pick = () => (Math.random() < 0.5 ? 1 : -1);
  const vert = Array.from({ length: n }, () => Array.from({ length: n - 1 }, pick)); // ขอบขวาของช่อง
  const horz = Array.from({ length: n - 1 }, () => Array.from({ length: n }, pick)); // ขอบล่างของช่อง
  return Array.from({ length: n * n }, (_, i) => {
    const r = Math.floor(i / n);
    const c = i % n;
    const top = r ? -horz[r - 1][c] : 0;
    const right = c < n - 1 ? vert[r][c] : 0;
    const bottom = r < n - 1 ? horz[r][c] : 0;
    const left = c ? -vert[r][c - 1] : 0;
    return `M0,0 ${edge('top', top)} ${edge('right', right)} ${edge('bottom', bottom)} ${edge('left', left)} Z`;
  });
}

function shuffle<T>(list: T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** ชิ้นจิ๊กซอว์ 1 ชิ้น (ช่อง 100×100 + ขอบเผื่อเดือย 27) */
function Piece({ id, n, d, src, clip }: { id: number; n: number; d: string; src: string; clip: string }) {
  return (
    <svg className="jg-piece" viewBox="-27 -27 154 154" aria-hidden="true">
      <clipPath id={clip}>
        <path d={d} />
      </clipPath>
      <image href={src} x={-(id % n) * 100} y={-Math.floor(id / n) * 100} width={n * 100} height={n * 100} preserveAspectRatio="xMidYMin slice" clipPath={`url(#${clip})`} />
      <path className="jg-line" d={d} />
    </svg>
  );
}

/** คะแนน (สูตรเดียวกับเซิร์ฟเวอร์): ชิ้น × 60 − ครั้งที่เกิน × 10 − วินาที (ต่ำสุด 10) */
const pointsOf = (pieces: number, moves: number, seconds: number) => Math.max(10, pieces * 60 - Math.max(0, moves - pieces) * 10 - seconds);

export function JigsawPage() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const ui = (k: keyof typeof JIGSAW_UI) => JIGSAW_UI[k][lang] || JIGSAW_UI[k].th;
  const bu = (v: L3Text) => v[lang] || v.th;

  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'win'>('intro');
  const [level, setLevel] = useState<JigsawLevel>('easy');
  const [picture, setPicture] = useState(JIGSAW_PICTURES[0]);
  const [round, setRound] = useState(0);
  const [placed, setPlaced] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [guide, setGuide] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; size: number } | null>(null);
  const [miss, setMiss] = useState<number | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const board = useLeaderboard('jigsaw', level);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const n = JIGSAW_SIZE[level];
  const total = n * n;
  const src = withBase(picture.src);
  const paths = useMemo(() => shapes(n), [n, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const order = useMemo(() => shuffle(Array.from({ length: total }, (_, i) => i)), [total, round]);
  const points = pointsOf(total, moves, seconds);

  const begin = () => {
    setRound((r) => r + 1);
    setPlaced(new Set());
    setMoves(0);
    setSeconds(0);
    setPicked(null);
    setDrag(null);
    setMine(null);
    setPhase('count');
  };

  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === 'play' && placed.size === total) {
      sfx.win();
      setPhase('win');
    }
  }, [placed, total, phase]);

  const drop = (piece: number, slot: number) => {
    if (phase !== 'play' || placed.has(slot)) return;
    setMoves((m) => m + 1);
    setPicked(null);
    if (piece === slot) {
      sfx.match(1);
      setPlaced((p) => new Set(p).add(slot));
      return;
    }
    sfx.miss();
    setMiss(slot);
    setTimeout(() => setMiss(null), 450);
  };

  // ลากชิ้นส่วน: ตามนิ้ว/เมาส์ทั้งหน้าจอ ปล่อยบนช่องไหนก็วางช่องนั้น · ไม่ได้ลาก = แตะเลือก
  const down = (id: number) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const size = e.currentTarget.getBoundingClientRect().width;
    start.current = { x: e.clientX, y: e.clientY, moved: false };
    setDrag({ id, x: e.clientX, y: e.clientY, size });
  };
  const dragging = drag?.id;
  useEffect(() => {
    if (dragging === undefined) return;
    const move = (e: PointerEvent) => {
      const s = start.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) s.moved = true;
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d));
    };
    const up = (e: PointerEvent) => {
      const moved = start.current?.moved;
      setDrag(null);
      if (!moved) {
        setPicked(dragging);
        return;
      }
      const slot = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-slot]');
      if (slot) drop(dragging, Number(slot.dataset.slot));
    };
    const cancel = () => setDrag(null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [dragging]); // eslint-disable-line react-hooks/exhaustive-deps

  const mm = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const stars = points >= total * 50 ? 3 : points >= total * 35 ? 2 : 1;

  return (
    <main className="gx jg">
      <span className="gx-orb gx-orb-1" aria-hidden="true" />
      <span className="gx-orb gx-orb-2" aria-hidden="true" />
      <div className="gx-top">
        <Link to="/" className="gx-back">← {ui('home')}</Link>
        <nav className="gx-switch" aria-label="games">
          <Link to="/game">🃏 Match</Link>
          <Link to="/quiz">❓ Quiz</Link>
          <span className="is-on">🧩 {ui('short')}</span>
        </nav>
        <div className="gx-top-right">
          <MuteButton />
        </div>
      </div>

      {phase === 'intro' && (
        <StartScreen title={ui('title')} badge={`JIGSAW · ${ui(level)}`} image={src} rules={JIGSAW_RULES[lang]} champion={board.list?.[0] ?? null} onPlay={begin}>
          <div className="jg-pictures" role="group" aria-label={ui('picture')}>
            {JIGSAW_PICTURES.map((p) => (
              <button key={p.id} type="button" className={p.id === picture.id ? 'is-on' : ''} onClick={() => setPicture(p)} aria-pressed={p.id === picture.id} title={bu(p.title)}>
                <img src={withBase(p.src)} alt={bu(p.title)} />
              </button>
            ))}
          </div>
          <div className="gx-seg gx-seg-big" role="group" aria-label={ui('level')}>
            {LEVELS.map((lv) => (
              <button key={lv} type="button" className={lv === level ? 'is-on' : ''} onClick={() => setLevel(lv)}>
                {ui(lv)}
              </button>
            ))}
          </div>
        </StartScreen>
      )}

      {phase !== 'intro' && (
        <div className="jg-layout">
          <section className="jg-stage">
            <div className="jg-hud">
              <span>
                {bu(BOARD_UI.yourScore)} <b>{phase === 'count' ? 0 : points.toLocaleString()}</b>
              </span>
              <span>
                ⏱ <b>{mm}</b>
              </span>
              <span>
                {ui('placed')} <b>{placed.size}/{total}</b>
              </span>
              <span>
                <b>{moves}</b> {ui('moves')}
              </span>
              <button type="button" className={`gx-btn${guide ? ' is-primary' : ''}`} onClick={() => setGuide((g) => !g)} aria-pressed={guide}>
                👁 {ui('hint')}
              </button>
              <button type="button" className="gx-btn" onClick={() => setPhase('intro')}>☰ {bu(FX_UI.menu)}</button>
            </div>

            <div className="jg-play">
              <div className="jg-board" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
                {guide && <img className="jg-guide" src={src} alt="" />}
                {Array.from({ length: total }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    data-slot={i}
                    className={`jg-slot${placed.has(i) ? ' is-done' : ''}${miss === i ? ' is-miss' : ''}`}
                    onClick={() => picked !== null && drop(picked, i)}
                    aria-label={`${i + 1}`}
                  >
                    {placed.has(i) && <Piece id={i} n={n} d={paths[i]} src={src} clip={`jg-b${round}-${i}`} />}
                  </button>
                ))}
              </div>

              <div className="jg-side">
                <p>{ui('tray')}</p>
                <div className="jg-tray">
                  {order
                    .filter((id) => !placed.has(id))
                    .map((id) => (
                      <button key={id} type="button" className={`jg-loose${picked === id ? ' is-picked' : ''}${drag?.id === id ? ' is-dragging' : ''}`} onPointerDown={down(id)} aria-label={`${ui('short')} ${id + 1}`} aria-pressed={picked === id}>
                        <Piece id={id} n={n} d={paths[id]} src={src} clip={`jg-t${round}-${id}`} />
                      </button>
                    ))}
                </div>
                <div className="gx-panel jg-board-top">
                  <h2>🏆 {bu(BOARD_UI.title)}</h2>
                  <small className="gx-panel-sub">{ui(level)}</small>
                  <LeaderboardTable list={board.list} mine={mine} state={board.state} />
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {drag && (
        <div className="jg-ghost" style={{ left: drag.x, top: drag.y, width: drag.size, height: drag.size }}>
          <Piece id={drag.id} n={n} d={paths[drag.id]} src={src} clip={`jg-g${round}`} />
        </div>
      )}

      {phase === 'count' && <Countdown onDone={() => setPhase('play')} />}

      {phase === 'win' && (
        <div className="gx-win" role="dialog" aria-live="polite">
          <div className="gx-win-box">
            <Stars n={stars} />
            <h2>{ui('done')}</h2>
            <img className="jg-full" src={src} alt={bu(picture.title)} />
            <p>{bu(picture.title)}</p>
            <div className="gx-win-points">
              {points.toLocaleString()}
              <small> {bu(BOARD_UI.points)}</small>
            </div>
            <p className="gx-win-stats">
              <b>{moves}</b> {ui('moves')} · <b>{mm}</b>
            </p>
            <SaveScore
              game="jigsaw"
              payload={{ level, moves, seconds }}
              onSaved={(r) => {
                board.setList(r.top);
                setMine(r.id);
              }}
            />
            <div className="gx-win-btns">
              <button type="button" className="gx-btn is-primary" onClick={begin}>{ui('again')}</button>
              <button type="button" className="gx-btn" onClick={() => setPhase('intro')}>☰ {bu(FX_UI.menu)}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
