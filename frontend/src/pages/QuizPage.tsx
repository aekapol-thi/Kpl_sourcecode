import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BOARD_UI, LeaderboardTable, SaveScore, useLeaderboard } from '@/components/GameLeaderboard';
import { Countdown, FX_UI, MuteButton, StartScreen, Stars, TimeBar, sfx, usePops } from '@/components/GameFx';
import { QUIZ_QUESTIONS, QUIZ_ROUND, QUIZ_UI } from '@/data/quizGame';
import type { L3Text } from '@/types';
import { withBase } from '@/utils/base';

const BEST_KEY = 'rambhai-quiz-best-points';
/** เวลาต่อข้อ (วินาที) — หมดเวลานับเป็นตอบผิด */
const PER_Q = 20;
type Phase = 'intro' | 'count' | 'play' | 'done';

function shuffle<T>(list: T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** สุ่มข้อ + สุ่มลำดับตัวเลือก (ตัวเลือกแรกของข้อมูลคือคำตอบที่ถูก จึงจำ index ของมันไว้) */
function newRound() {
  return shuffle(QUIZ_QUESTIONS)
    .slice(0, QUIZ_ROUND)
    .map((q) => {
      const order = shuffle([0, 1, 2]);
      return { q, order, correctAt: order.indexOf(0) };
    });
}

/** คะแนน (สูตรเดียวกับเซิร์ฟเวอร์): ข้อถูก × 100 + โบนัสเวลา (240 − วินาที) + (ตอบถูกติดกันสูงสุด − 1) × 30 */
const pointsOf = (correct: number, seconds: number, streak: number) =>
  correct * 100 + Math.max(0, 240 - seconds) + Math.max(0, Math.min(streak, correct) - 1) * 30;

const readBest = (): number | null => {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
};

const CONFETTI = Array.from({ length: 44 }, (_, i) => ({ left: `${(i * 29) % 100}%`, delay: `${(i % 14) * 0.07}s`, hue: (i * 47) % 360, rot: (i * 73) % 360 }));

const RULES: Record<'th' | 'en' | 'zh', string[]> = {
  th: [`${QUIZ_ROUND} ข้อ ข้อละ 3 ตัวเลือก มีเวลาข้อละ ${PER_Q} วินาที`, 'ตอบถูกข้อละ 100 คะแนน ยิ่งตอบเร็วยิ่งได้โบนัสเวลา', 'ตอบถูกติดกันได้สตรีค 🔥 เพิ่มโบนัส', 'บันทึกชื่อเพื่อขึ้นตาราง 10 อันดับ'],
  en: [`${QUIZ_ROUND} questions, 3 choices each, ${PER_Q} seconds per question`, '100 points per correct answer — answer fast for a time bonus', 'Answer correctly in a row to build a 🔥 streak bonus', 'Save your name to join the top 10'],
  zh: [`共${QUIZ_ROUND}题，每题3个选项，每题限时${PER_Q}秒`, '每答对一题100分，越快奖励越多', '连续答对获得🔥连胜奖励', '保存名字登上前10名排行榜'],
};

/** เกมตอบคำถาม: หน้าเริ่ม → นับถอยหลัง → คำถามทีละข้อ (เวลาต่อข้อ · สตรีค) → ผลและดาว + 10 อันดับ */
export function QuizPage() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const ui = (k: keyof typeof QUIZ_UI) => QUIZ_UI[k][lang] || QUIZ_UI[k].th;
  const pick = (v: L3Text) => v[lang] || v.th;

  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState(newRound);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null); // -1 = หมดเวลา
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [qLeft, setQLeft] = useState(PER_Q);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [best, setBest] = useState<number | null>(readBest);
  const [isNewBest, setIsNewBest] = useState(false);
  const [mine, setMine] = useState<number | null>(null);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const startedAt = useRef(0);
  const qStart = useRef(0);
  const streakRef = useRef(0);
  const board = useLeaderboard('quiz');
  const pops = usePops();

  const item = round[index];
  const answered = chosen !== null;
  const total = round.length;
  const points = pointsOf(score, seconds, maxStreak);

  const begin = () => {
    setRound(newRound());
    setIndex(0);
    setChosen(null);
    setScore(0);
    setSeconds(0);
    setStreak(0);
    setMaxStreak(0);
    streakRef.current = 0;
    setIsNewBest(false);
    setMine(null);
    setPhase('count');
  };
  const startPlay = () => {
    startedAt.current = Date.now();
    qStart.current = Date.now();
    setQLeft(PER_Q);
    setPhase('play');
  };

  const blink = (k: 'good' | 'bad') => {
    setFlash(k);
    setTimeout(() => setFlash(null), 350);
  };

  const answer = (pos: number, el?: HTMLElement | null) => {
    if (answered || phase !== 'play') return;
    setChosen(pos);
    if (pos === item.correctAt) {
      const s = streakRef.current + 1;
      streakRef.current = s;
      setStreak(s);
      setMaxStreak((m) => Math.max(m, s));
      setScore((v) => v + 1);
      sfx.match(s);
      blink('good');
      pops.add(el ?? null, s > 1 ? `+100 · 🔥 x${s}` : '+100', s > 1 ? 'combo' : 'good');
    } else {
      streakRef.current = 0;
      setStreak(0);
      sfx.miss();
      blink('bad');
      pops.add(el ?? null, pos === -1 ? '⏰' : '✗', 'bad');
    }
  };

  // นาฬิกา: เวลารวม + เวลาต่อข้อ (หมดเวลา = ตอบผิด)
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      setSeconds(Math.floor((Date.now() - startedAt.current) / 1000));
      if (chosen !== null) return;
      const left = PER_Q - (Date.now() - qStart.current) / 1000;
      setQLeft(left);
      if (left <= 5 && left > 0 && Math.abs(left - Math.round(left)) < 0.13) sfx.warn();
      if (left <= 0) answer(-1, document.querySelector<HTMLElement>('.gx-q'));
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, chosen, index]);

  const next = () => {
    if (index + 1 < total) {
      setIndex(index + 1);
      setChosen(null);
      qStart.current = Date.now();
      setQLeft(PER_Q);
      return;
    }
    const final = Math.floor((Date.now() - startedAt.current) / 1000);
    setSeconds(final);
    const p = pointsOf(score, final, maxStreak);
    const prev = readBest();
    if (prev === null || p > prev) {
      try {
        localStorage.setItem(BEST_KEY, String(p));
      } catch {
        /* เล่นต่อได้แม้เก็บสถิติไม่ได้ */
      }
      setBest(p);
      setIsNewBest(prev !== null);
    }
    if (score > 0) sfx.win();
    else sfx.lose();
    setPhase('done');
  };

  const rank = useMemo(() => {
    const r = score / total;
    return r >= 0.85 ? 'rank1' : r >= 0.55 ? 'rank2' : 'rank3';
  }, [score, total]);
  const stars = score / total >= 0.85 ? 3 : score / total >= 0.55 ? 2 : score > 0 ? 1 : 0;
  const mm = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const letters = lang === 'th' ? ['ก', 'ข', 'ค'] : ['A', 'B', 'C'];
  const champion = board.list?.[0] ?? null;

  return (
    <main className={`gx gx-quiz${flash ? ` is-flash-${flash}` : ''}`}>
      <span className="gx-orb gx-orb-1" aria-hidden="true" />
      <span className="gx-orb gx-orb-2" aria-hidden="true" />
      {pops.layer}
      <div className="gx-top">
        <Link to="/" className="gx-back">← {ui('home')}</Link>
        <nav className="gx-switch" aria-label="games">
          <Link to="/game">🃏 Match</Link>
          <span className="is-on">❓ {ui('title')}</span>
          <Link to="/jigsaw">🧩 Jigsaw</Link>
        </nav>
        <div className="gx-top-right">
          <MuteButton />
        </div>
      </div>

      {phase === 'intro' && (
        <StartScreen title={ui('title')} badge={`QUIZ · ${total}`} image={withBase('/images/exhibits/rambhai/photos/c1-42.webp')} rules={RULES[lang]} champion={champion} onPlay={begin} />
      )}

      {phase !== 'intro' && (
        <div className="gx-layout">
          <section className="gx-stage">
            <div className="gx-hud">
              <div className="gx-hud-score">
                <small>{pick(BOARD_UI.yourScore)}</small>
                <b key={points}>{phase === 'count' ? '0' : points.toLocaleString()}</b>
              </div>
              <div className={`gx-combo${streak > 1 ? ' is-on' : ''}`} key={`s${streak}`}>
                <small>🔥</small>
                <b>x{Math.max(1, streak)}</b>
              </div>
              <div className="gx-hud-mini">
                <span>
                  {ui('score')} <b>{score}/{total}</b>
                </span>
                <span>
                  ⏱ <b>{mm}</b>
                </span>
              </div>
              <button type="button" className="gx-btn" onClick={() => setPhase('intro')}>☰ {pick(FX_UI.menu)}</button>
            </div>

            {phase === 'play' && (
              <div className="gx-qbox" key={index}>
                <div className="gx-steps" aria-hidden="true">
                  {round.map((_, i) => (
                    <i key={i} className={i < index ? 'is-done' : i === index ? 'is-now' : ''} />
                  ))}
                </div>
                <TimeBar left={answered ? qLeft : qLeft} total={PER_Q} />
                <span className="gx-qno">
                  {index + 1} / {total}
                </span>
                <h2 className="gx-q">{pick(item.q.q)}</h2>
                <div className="gx-opts">
                  {item.order.map((optIdx, pos) => {
                    const isCorrect = pos === item.correctAt;
                    const cls = answered ? (isCorrect ? ' is-correct' : pos === chosen ? ' is-wrong' : ' is-dim') : '';
                    return (
                      <button key={optIdx} type="button" className={`gx-opt${cls}`} style={{ ['--i' as string]: pos }} onClick={(e) => answer(pos, e.currentTarget)} disabled={answered}>
                        <span className="gx-letter">{letters[pos]}</span>
                        <span>{pick(item.q.options[optIdx])}</span>
                      </button>
                    );
                  })}
                </div>
                {answered && (
                  <div className={`gx-feedback${chosen === item.correctAt ? ' ok' : ' no'}`} role="status" aria-live="polite">
                    <b>{chosen === item.correctAt ? `✓ ${ui('correct')}` : chosen === -1 ? `⏰ ${pick(FX_UI.timeUp)}` : `✗ ${ui('wrong')}`}</b>
                    {chosen !== item.correctAt && (
                      <p>
                        {ui('answerIs')} <b>{pick(item.q.options[0])}</b>
                      </p>
                    )}
                    <p>{pick(item.q.explain)}</p>
                    <button type="button" className="gx-btn is-primary" onClick={next}>
                      {index + 1 < total ? ui('next') : ui('finish')} →
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          <aside className="gx-side">
            <div className="gx-panel">
              <h2>🏆 {pick(BOARD_UI.title)}</h2>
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

      {phase === 'count' && <Countdown onDone={startPlay} />}

      {phase === 'done' && (
        <div className="gx-win" role="dialog" aria-live="polite">
          {score > 0 && (
            <div className="gx-confetti" aria-hidden="true">
              {CONFETTI.map((c, i) => (
                <i key={i} style={{ left: c.left, animationDelay: c.delay, background: `hsl(${c.hue} 85% 65%)`, rotate: `${c.rot}deg` }} />
              ))}
            </div>
          )}
          <div className="gx-win-box">
            <Stars n={stars} />
            <h2>{ui('done')}</h2>
            <div className="gx-win-points">
              {points.toLocaleString()}
              <small> {pick(BOARD_UI.points)}</small>
            </div>
            <p className="gx-win-stats">
              {ui('score')} <b>{score}/{total}</b> · ⏱ <b>{mm}</b> · 🔥 <b>x{maxStreak}</b>
            </p>
            <p className="gx-win-rank">{ui(rank)}</p>
            {isNewBest && <p className="gx-newbest">★ {ui('newBest')}</p>}
            <SaveScore
              game="quiz"
              payload={{ correct: score, seconds, combo: maxStreak }}
              onSaved={(r) => {
                board.setList(r.top);
                setMine(r.id);
              }}
            />
            <div className="gx-win-btns">
              <button type="button" className="gx-btn is-primary" onClick={begin}>{ui('again')}</button>
              <button type="button" className="gx-btn" onClick={() => setPhase('intro')}>☰ {pick(FX_UI.menu)}</button>
              <Link to="/game" className="gx-btn">🃏 {ui('other')}</Link>
            </div>
          </div>
        </div>
      )}

      <footer className="gx-foot">{ui('footnote')}</footer>
    </main>
  );
}
