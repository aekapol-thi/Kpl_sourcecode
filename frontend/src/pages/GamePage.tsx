import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { GAME_UI, LEVEL_PAIRS, MATCH_PAIRS, type Level } from '@/data/matchGame';
import type { L3Text } from '@/types';

interface Card {
  uid: string;
  pairId: string;
  kind: 'term' | 'meaning';
}

const LEVELS: Level[] = ['easy', 'normal', 'hard'];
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

const readBest = (level: Level): { moves: number; seconds: number } | null => {
  try {
    const raw = localStorage.getItem(BEST_KEY(level));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeBest = (level: Level, value: { moves: number; seconds: number }) => {
  try {
    localStorage.setItem(BEST_KEY(level), JSON.stringify(value));
  } catch {
    /* ใช้งานต่อได้แม้เก็บสถิติไม่ได้ */
  }
};

export function GamePage() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const ui = (k: keyof typeof GAME_UI) => GAME_UI[k][lang] || GAME_UI[k].th;

  const [level, setLevel] = useState<Level>('normal');
  const [cards, setCards] = useState<Card[]>(() => deal('normal'));
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [best, setBest] = useState(() => readBest('normal'));
  const [isNewBest, setIsNewBest] = useState(false);
  const lock = useRef(false);
  // เก็บสถานะที่เปิดอยู่ใน ref ด้วย กันกรณีผู้เล่นแตะเร็วมากจนสถานะ React ยังไม่ทันอัปเดต
  const openRef = useRef<string[]>([]);
  const matchedRef = useRef<Set<string>>(new Set());

  const pairById = useMemo(() => new Map(MATCH_PAIRS.map((p) => [p.id, p])), []);
  const total = cards.length / 2;
  const finished = matched.size === total;

  const start = useCallback((lv: Level) => {
    lock.current = false;
    openRef.current = [];
    matchedRef.current = new Set();
    setLevel(lv);
    setCards(deal(lv));
    setOpen([]);
    setMatched(new Set());
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setIsNewBest(false);
    setBest(readBest(lv));
  }, []);

  // จับเวลาตั้งแต่เปิดการ์ดใบแรกจนจับคู่ครบ
  useEffect(() => {
    if (!started || finished) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started, finished]);

  // จบเกม: เทียบสถิติ (จำนวนครั้งน้อยกว่าดีกว่า ถ้าเท่ากันใช้เวลาน้อยกว่า)
  useEffect(() => {
    if (!finished) return;
    const prev = readBest(level);
    if (!prev || moves < prev.moves || (moves === prev.moves && seconds < prev.seconds)) {
      writeBest(level, { moves, seconds });
      setBest({ moves, seconds });
      setIsNewBest(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const flip = (card: Card) => {
    if (lock.current || finished) return;
    if (matchedRef.current.has(card.pairId) || openRef.current.includes(card.uid)) return;
    if (!started) setStarted(true);
    const next = [...openRef.current, card.uid];
    openRef.current = next;
    setOpen(next);
    if (next.length < 2) return;

    setMoves((m) => m + 1);
    const [a, b] = next.map((uid) => cards.find((c) => c.uid === uid)!);
    if (a.pairId === b.pairId) {
      matchedRef.current = new Set(matchedRef.current).add(a.pairId);
      setMatched(matchedRef.current);
      openRef.current = [];
      setOpen([]);
    } else {
      lock.current = true;
      setTimeout(() => {
        openRef.current = [];
        setOpen([]);
        lock.current = false;
      }, 1000);
    }
  };

  const textOf = (card: Card) => {
    const p = pairById.get(card.pairId)!;
    return card.kind === 'term' ? p.term[lang] || p.term.th : p.meaning[lang] || p.meaning.th;
  };

  return (
    <main className="mg">
      <div className="mg-top">
        <Link to="/" className="mg-back">
          ← {ui('home')}
        </Link>
        <LanguageSwitcher />
      </div>

      <header className="mg-head">
        <h1>{ui('title')}</h1>
        <p>{ui('subtitle')}</p>
      </header>

      <div className="mg-bar">
        <div className="mg-levels" role="group" aria-label={ui('level')}>
          {LEVELS.map((lv) => (
            <button key={lv} type="button" className={`mg-chip${lv === level ? ' is-on' : ''}`} onClick={() => start(lv)}>
              {ui(lv)}
            </button>
          ))}
        </div>
        <div className="mg-stats">
          <span>{ui('moves')} <b>{moves}</b></span>
          <span>{ui('time')} <b>{seconds}</b> {ui('seconds')}</span>
          <span>{ui('matched')} <b>{matched.size}/{total}</b></span>
          {best && <span>{ui('best')} <b>{best.moves}</b> / {best.seconds} {ui('seconds')}</span>}
        </div>
        <button type="button" className="mg-chip" onClick={() => start(level)}>
          ↻ {ui('restart')}
        </button>
      </div>

      <section className="mg-grid" data-count={cards.length}>
        {cards.map((card) => {
          const shown = open.includes(card.uid) || matched.has(card.pairId);
          const done = matched.has(card.pairId);
          return (
            <button
              key={card.uid}
              type="button"
              className={`mg-card${shown ? ' is-open' : ''}${done ? ' is-done' : ''}`}
              onClick={() => flip(card)}
              aria-pressed={shown}
              aria-label={shown ? textOf(card) : '?'}
            >
              <span className="mg-face mg-back-face" aria-hidden="true">
                <i>◆</i>
              </span>
              <span className={`mg-face mg-front-face ${card.kind}`}>
                <small>{card.kind === 'term' ? ui('topic') : ui('desc')}</small>
                <span>{textOf(card)}</span>
              </span>
            </button>
          );
        })}
      </section>

      {finished && (
        <div className="mg-win" role="dialog" aria-live="polite">
          <div className="mg-win-box">
            <h2>{ui('done')}</h2>
            <p>
              {ui('moves')} <b>{moves}</b> · {ui('time')} <b>{seconds}</b> {ui('seconds')}
            </p>
            {isNewBest && <p className="mg-newbest">★ {ui('newBest')}</p>}
            <div className="mg-win-btns">
              <button type="button" className="mg-chip is-on" onClick={() => start(level)}>
                {ui('playAgain')}
              </button>
              <Link to="/" className="mg-chip">
                {ui('home')}
              </Link>
            </div>
          </div>
        </div>
      )}

      <footer className="mg-foot">{ui('footnote')}</footer>
    </main>
  );
}
