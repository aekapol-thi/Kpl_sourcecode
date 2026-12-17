import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BOARD_UI, LeaderboardTable, SaveScore, useLeaderboard } from '@/components/GameLeaderboard';
import { Countdown, FX_UI, MuteButton, StartScreen, Stars, TimeBar, sfx, usePops } from '@/components/GameFx';
import { GAME_UI, LEVEL_PAIRS, MATCH_PAIRS, type Level } from '@/data/matchGame';
import type { L3Text } from '@/types';
import { withBase } from '@/utils/base';

interface Card {
  uid: string;
  pairId: string;
  kind: 'term' | 'meaning';
}

type Phase = 'intro' | 'count' | 'play' | 'win' | 'timeout';

const LEVELS: Level[] = ['easy', 'normal', 'hard'];
/** เวลาจำกัดต่อระดับ (วินาที) */
const LIMIT: Record<Level, number> = { easy: 90, normal: 120, hard: 150 };
const BEST_KEY = (level: Level) => `rambhai-match-best-${level}`;

function shuffle<T>(list: T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function deal(level: Level): Card[] {
  const pairs = shuffle(MATCH_PAIRS).slice(0, LEVEL_PAIRS[level]);
  return shuffle(
    pairs.flatMap((p) => [
      { uid: `${p.id}:term`, pairId: p.id, kind: 'term' as const },
      { uid: `${p.id}:meaning`, pairId: p.id, kind: 'meaning' as const },
    ])
  );
}

/** คะแนน (สูตรเดียวกับเซิร์ฟเวอร์): คู่ × 120 − ครั้งที่เปิดเกิน × 15 − วินาที × 2 + (คอมโบสูงสุด − 1) × 40 (ต่ำสุด 10) */
const pointsOf = (pairs: number, moves: number, seconds: number, combo: number) =>
  Math.max(10, pairs * 120 - Math.max(0, moves - pairs) * 15 - seconds * 2 + Math.max(0, Math.min(combo, pairs) - 1) * 40);
/** ดาว: เทียบกับคะแนนเต็มของระดับ (จับครบติดกันทุกคู่ เวลา 0) */
const starsOf = (pairs: number, points: number) => {
  const r = points / (pairs * 120 + (pairs - 1) * 40);
  return r >= 0.75 ? 3 : r >= 0.5 ? 2 : 1;
};

const readBest = (level: Level): number | null => {
  try {
    const raw = localStorage.getItem(BEST_KEY(level));
    if (!raw) return null;
    const v = JSON.parse(raw);
    return typeof v === 'number' ? v : typeof v?.points === 'number' ? v.points : null;
  } catch {
    return null;
  }
};
const writeBest = (level: Level, points: number) => {
  try {
    localStorage.setItem(BEST_KEY(level), JSON.stringify({ points }));
  } catch {
    /* ใช้งานต่อได้แม้เก็บสถิติไม่ได้ */
  }
};

const CONFETTI = Array.from({ length: 44 }, (_, i) => ({ left: `${(i * 29) % 100}%`, delay: `${(i % 14) * 0.07}s`, hue: (i * 47) % 360, rot: (i * 73) % 360 }));

const RULES: Record<'th' | 'en' | 'zh', string[]> = {
  th: ['เปิดการ์ดทีละ 2 ใบ หาคู่ “หัวข้อ (มีภาพ)” กับ “คำอธิบาย” ที่ตรงกัน', 'จับคู่ถูกติดกันได้คอมโบ x2 x3 … คะแนนโบนัสเพิ่มขึ้นเรื่อย ๆ', 'เปิดผิดเสียคะแนน และต้องจับครบก่อนหมดเวลา', 'บันทึกชื่อเพื่อขึ้นตาราง 10 อันดับ'],
  en: ['Flip two cards at a time to match each “topic (photo)” with its “description”', 'Consecutive matches build a combo x2 x3 … for bonus points', 'Misses cost points — finish before the timer runs out', 'Save your name to join the top 10'],
  zh: ['每次翻两张卡，将“主题（图片）”与“说明”配对', '连续配对成功获得连击 x2 x3……奖励分', '翻错扣分，须在时间结束前完成', '保存名字登上前10名排行榜'],
};

/** เกมจับคู่ทางประวัติศาสตร์: หน้าเริ่ม → นับถอยหลัง → เล่น (คอมโบ · เวลาจำกัด) → ชนะ/หมดเวลา + 10 อันดับ */
export function GamePage() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const ui = (k: keyof typeof GAME_UI) => GAME_UI[k][lang] || GAME_UI[k].th;
  const bu = (v: L3Text) => v[lang] || v.th;

  const [phase, setPhase] = useState<Phase>('intro');
  const [level, setLevel] = useState<Level>('normal');
  const [cards, setCards] = useState<Card[]>(() => deal('normal'));
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [best, setBest] = useState(() => readBest('normal'));
  const [isNewBest, setIsNewBest] = useState(false);
  const [shake, setShake] = useState<string[]>([]);
  const [mine, setMine] = useState<number | null>(null);
  const [lastMatch, setLastMatch] = useState<string | null>(null);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const lock = useRef(false);
  // เก็บสถานะที่เปิดอยู่ใน ref ด้วย กันกรณีผู้เล่นแตะเร็วมากจนสถานะ React ยังไม่ทันอัปเดต
  const openRef = useRef<string[]>([]);
  const matchedRef = useRef<Set<string>>(new Set());
  const comboRef = useRef(0);
  const maxRef = useRef(0);
  const board = useLeaderboard('match', level);
  const pops = usePops();

  const pairById = useMemo(() => new Map(MATCH_PAIRS.map((p) => [p.id, p])), []);
  const total = cards.length / 2;
  const limit = LIMIT[level];
  const points = pointsOf(total, moves, seconds, maxCombo);

  const reset = useCallback((lv: Level) => {
    lock.current = false;
    openRef.current = [];
    matchedRef.current = new Set();
    comboRef.current = 0;
    maxRef.current = 0;
    setLevel(lv);
    setCards(deal(lv));
    setOpen([]);
    setMatched(new Set());
    setMoves(0);
    setSeconds(0);
    setCombo(0);
    setMaxCombo(0);
    setIsNewBest(false);
    setMine(null);
    setLastMatch(null);
    setBest(readBest(lv));
  }, []);

  const begin = (lv: Level) => {
    reset(lv);
    setPhase('count');
  };

  // จับเวลาระหว่างเล่น: หมดเวลา = แพ้ · 10 วินาทีสุดท้ายมีเสียงเตือน
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      setSeconds((s) => {
        const next = s + 1;
        const left = limit - next;
        if (left <= 10 && left > 0) sfx.warn();
        if (left <= 0) {
          lock.current = true;
          sfx.lose();
          setPhase('timeout');
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, limit]);

  // ชนะ: บันทึกสถิติส่วนตัวในเครื่อง
  useEffect(() => {
    if (phase !== 'play' || matched.size !== total) return;
    setPhase('win');
    sfx.win();
    const p = pointsOf(total, moves, seconds, maxCombo);
    const prev = readBest(level);
    if (prev === null || p > prev) {
      writeBest(level, p);
      setBest(p);
      setIsNewBest(prev !== null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matched]);

  const blink = (k: 'good' | 'bad') => {
    setFlash(k);
    setTimeout(() => setFlash(null), 350);
  };

  const flip = (card: Card, el: HTMLElement) => {
    if (phase !== 'play' || lock.current) return;
    if (matchedRef.current.has(card.pairId) || openRef.current.includes(card.uid)) return;
    sfx.flip();
    const next = [...openRef.current, card.uid];
    openRef.current = next;
    setOpen(next);
    if (next.length < 2) return;

    setMoves((m) => m + 1);
    const [a, b] = next.map((uid) => cards.find((c) => c.uid === uid)!);
    if (a.pairId === b.pairId) {
      const c = comboRef.current + 1;
      comboRef.current = c;
      setCombo(c);
      // โบนัสคอมโบ +40 เฉพาะเมื่อคอมโบสูงสุดเพิ่มขึ้น (ตรงกับสูตรคะแนนของเซิร์ฟเวอร์)
      const gain = c > maxRef.current && c > 1 ? 160 : 120;
      maxRef.current = Math.max(maxRef.current, c);
      setMaxCombo(maxRef.current);
      matchedRef.current = new Set(matchedRef.current).add(a.pairId);
      setMatched(matchedRef.current);
      setLastMatch(a.pairId);
      openRef.current = [];
      setOpen([]);
      sfx.match(c);
      blink('good');
      pops.add(el, c > 1 ? `+${gain} · ${bu(FX_UI.combo)} x${c}` : '+120', c > 1 ? 'combo' : 'good');
    } else {
      comboRef.current = 0;
      setCombo(0);
      lock.current = true;
      setTimeout(() => {
        setShake(next);
        sfx.miss();
        blink('bad');
        pops.add(el, '−15', 'bad');
      }, 380);
      setTimeout(() => {
        openRef.current = [];
        setOpen([]);
        setShake([]);
        lock.current = false;
      }, 1000);
    }
  };

  const textOf = (card: Card) => {
    const p = pairById.get(card.pairId)!;
    return card.kind === 'term' ? p.term[lang] || p.term.th : p.meaning[lang] || p.meaning.th;
  };
  const mm = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const champion = board.list?.[0] ?? null;

  return (
    <main className={`gx${flash ? ` is-flash-${flash}` : ''}`}>
      <span className="gx-orb gx-orb-1" aria-hidden="true" />
      <span className="gx-orb gx-orb-2" aria-hidden="true" />
      {pops.layer}
      <div className="gx-top">
        <Link to="/" className="gx-back">← {ui('home')}</Link>
        <nav className="gx-switch" aria-label="games">
          <span className="is-on">🃏 {ui('title')}</span>
          <Link to="/quiz">❓ Quiz</Link>
          <Link to="/jigsaw">🧩 Jigsaw</Link>
        </nav>
        <div className="gx-top-right">
          <MuteButton />
        </div>
      </div>

      {phase === 'intro' && (
        <StartScreen
          title={ui('title')}
          badge={`MATCH · ${ui(level)}`}
          image={withBase('/images/exhibits/rambhai/photos/c1-13.webp')}
          rules={RULES[lang]}
          champion={champion}
          onPlay={() => begin(level)}
        >
          <div className="gx-seg gx-seg-big" role="group" aria-label={ui('level')}>
            {LEVELS.map((lv) => (
              <button key={lv} type="button" className={lv === level ? 'is-on' : ''} onClick={() => reset(lv)}>
                {ui(lv)}
                <small>⏱ {LIMIT[lv]}s</small>
              </button>
            ))}
          </div>
        </StartScreen>
      )}

      {phase !== 'intro' && (
        <div className="gx-layout">
          <section className="gx-stage">
            <div className="gx-hud">
              <div className="gx-hud-score">
                <small>{bu(BOARD_UI.yourScore)}</small>
                <b key={points}>{phase === 'count' ? '0' : points.toLocaleString()}</b>
              </div>
              <div className={`gx-combo${combo > 1 ? ' is-on' : ''}`} key={`c${combo}`}>
                <small>{bu(FX_UI.combo)}</small>
                <b>x{Math.max(1, combo)}</b>
              </div>
              <div className="gx-hud-mini">
                <span>
                  {ui('moves')} <b>{moves}</b>
                </span>
                <span>
                  {ui('matched')} <b>{matched.size}/{total}</b>
                </span>
              </div>
              <button type="button" className="gx-btn" onClick={() => setPhase('intro')}>☰ {bu(FX_UI.menu)}</button>
            </div>
            <TimeBar left={limit - seconds} total={limit} />

            <section className={`gx-grid n${cards.length}`}>
              {cards.map((card, i) => {
                const shown = open.includes(card.uid) || matched.has(card.pairId);
                const done = matched.has(card.pairId);
                const img = card.kind === 'term' ? pairById.get(card.pairId)?.image : undefined;
                return (
                  <button
                    key={card.uid}
                    type="button"
                    className={`gx-card${shown ? ' is-open' : ''}${done ? ' is-done' : ''}${shake.includes(card.uid) ? ' is-miss' : ''}`}
                    style={{ ['--i' as string]: i }}
                    onClick={(e) => flip(card, e.currentTarget)}
                    aria-pressed={shown}
                    aria-label={shown ? textOf(card) : '?'}
                  >
                    <span className="gx-face gx-face-back" aria-hidden="true">
                      <span className="gx-back-ring">
                        <i>❖</i>
                      </span>
                      <em>RAMBHAI · 120</em>
                    </span>
                    {img ? (
                      <span className="gx-face gx-face-front term has-img">
                        <img src={img} alt="" loading="lazy" decoding="async" />
                        <span className="gx-cap">
                          <small>{ui('topic')}</small>
                          <span>{textOf(card)}</span>
                        </span>
                      </span>
                    ) : (
                      <span className={`gx-face gx-face-front ${card.kind}`}>
                        <small>{card.kind === 'term' ? ui('topic') : ui('desc')}</small>
                        <span>{textOf(card)}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </section>

            {lastMatch && phase === 'play' && (() => {
              const p = pairById.get(lastMatch)!;
              return (
                <div className="gx-spot" key={lastMatch} role="status" aria-live="polite">
                  {p.image && <img src={p.image} alt="" />}
                  <span>
                    <small>✓ {ui('matched')}</small>
                    <b>{p.term[lang] || p.term.th}</b>
                    <span>{p.meaning[lang] || p.meaning.th}</span>
                  </span>
                </div>
              );
            })()}
          </section>

          <aside className="gx-side">
            <div className="gx-panel">
              <h2>🏆 {bu(BOARD_UI.title)}</h2>
              <small className="gx-panel-sub">{ui(level)}</small>
              <LeaderboardTable list={board.list} mine={mine} state={board.state} />
            </div>
            {best !== null && (
              <div className="gx-panel gx-pb">
                <small>{ui('best')}</small>
                <b>{best.toLocaleString()}</b>
              </div>
            )}
          </aside>
        </div>
      )}

      {phase === 'count' && <Countdown onDone={() => setPhase('play')} />}

      {phase === 'timeout' && (
        <div className="gx-win" role="dialog" aria-live="polite">
          <div className="gx-win-box is-lose">
            <span className="gx-win-icon" aria-hidden="true">⏰</span>
            <h2>{bu(FX_UI.timeUp)}</h2>
            <p className="gx-win-stats">
              {ui('matched')} <b>{matched.size}/{total}</b> · {ui('moves')} <b>{moves}</b>
            </p>
            <p className="gx-win-rank">{bu(FX_UI.timeUpText)}</p>
            <div className="gx-win-btns">
              <button type="button" className="gx-btn is-primary" onClick={() => begin(level)}>↻ {bu(FX_UI.tryAgain)}</button>
              <button type="button" className="gx-btn" onClick={() => setPhase('intro')}>☰ {bu(FX_UI.menu)}</button>
            </div>
          </div>
        </div>
      )}

      {phase === 'win' && (
        <div className="gx-win" role="dialog" aria-live="polite">
          <div className="gx-confetti" aria-hidden="true">
            {CONFETTI.map((c, i) => (
              <i key={i} style={{ left: c.left, animationDelay: c.delay, background: `hsl(${c.hue} 85% 65%)`, rotate: `${c.rot}deg` }} />
            ))}
          </div>
          <div className="gx-win-box">
            <Stars n={starsOf(total, points)} />
            <h2>{ui('done')}</h2>
            <div className="gx-win-points">
              {points.toLocaleString()}
              <small> {bu(BOARD_UI.points)}</small>
            </div>
            <p className="gx-win-stats">
              {ui('moves')} <b>{moves}</b> · {ui('time')} <b>{mm}</b> · {bu(FX_UI.combo)} <b>x{maxCombo}</b>
            </p>
            {isNewBest && <p className="gx-newbest">★ {ui('newBest')}</p>}
            <SaveScore
              game="match"
              payload={{ level, moves, seconds, combo: maxCombo }}
              onSaved={(r) => {
                board.setList(r.top);
                setMine(r.id);
              }}
            />
            <div className="gx-win-btns">
              <button type="button" className="gx-btn is-primary" onClick={() => begin(level)}>{ui('playAgain')}</button>
              <button type="button" className="gx-btn" onClick={() => setPhase('intro')}>☰ {bu(FX_UI.menu)}</button>
              <Link to="/quiz" className="gx-btn">❓ Quiz</Link>
            </div>
          </div>
        </div>
      )}

      <footer className="gx-foot">{ui('footnote')}</footer>
    </main>
  );
}
