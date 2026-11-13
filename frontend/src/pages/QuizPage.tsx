import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { QUIZ_QUESTIONS, QUIZ_ROUND, QUIZ_UI } from '@/data/quizGame';
import type { L3Text } from '@/types';

const BEST_KEY = 'rambhai-quiz-best';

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

const readBest = (): number | null => {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
};

export function QuizPage() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const ui = (k: keyof typeof QUIZ_UI) => QUIZ_UI[k][lang] || QUIZ_UI[k].th;
  const pick = (v: L3Text) => v[lang] || v.th;

  const [round, setRound] = useState(newRound);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState<number | null>(readBest);
  const [isNewBest, setIsNewBest] = useState(false);

  const item = round[index];
  const answered = chosen !== null;
  const total = round.length;

  const answer = (pos: number) => {
    if (answered) return;
    setChosen(pos);
    if (pos === item.correctAt) setScore((s) => s + 1);
  };

  const next = () => {
    if (index + 1 < total) {
      setIndex(index + 1);
      setChosen(null);
      return;
    }
    const prev = readBest();
    if (prev === null || score > prev) {
      try {
        localStorage.setItem(BEST_KEY, String(score));
      } catch {
        /* เล่นต่อได้แม้เก็บสถิติไม่ได้ */
      }
      setBest(score);
      setIsNewBest(prev !== null);
    }
    setFinished(true);
  };

  const restart = () => {
    setRound(newRound());
    setIndex(0);
    setChosen(null);
    setScore(0);
    setFinished(false);
    setIsNewBest(false);
  };

  const rank = useMemo(() => {
    const r = score / total;
    return r >= 0.85 ? 'rank1' : r >= 0.55 ? 'rank2' : 'rank3';
  }, [score, total]);

  return (
    <main className="mg qz">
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

      {!finished ? (
        <section className="qz-box">
          <div className="qz-meta">
            <span>
              <b>{index + 1}</b> / {total}
            </span>
            <span>
              {ui('score')} <b>{score}</b>
            </span>
            {best !== null && (
              <span>
                {ui('best')} <b>{best}</b>
              </span>
            )}
          </div>
          <div className="qz-progress" aria-hidden="true">
            <i style={{ width: `${(index / total) * 100}%` }} />
          </div>

          <h2 className="qz-q">{pick(item.q.q)}</h2>

          <div className="qz-options">
            {item.order.map((optIdx, pos) => {
              const isCorrect = pos === item.correctAt;
              const cls = answered ? (isCorrect ? ' is-correct' : pos === chosen ? ' is-wrong' : ' is-dim') : '';
              return (
                <button key={optIdx} type="button" className={`qz-opt${cls}`} onClick={() => answer(pos)} disabled={answered}>
                  <span className="qz-letter">{(lang === 'th' ? ['ก', 'ข', 'ค'] : ['A', 'B', 'C'])[pos]}</span>
                  <span>{pick(item.q.options[optIdx])}</span>
                </button>
              );
            })}
          </div>

          {answered && (
            <div className={`qz-feedback${chosen === item.correctAt ? ' ok' : ' no'}`} role="status" aria-live="polite">
              <b>{chosen === item.correctAt ? `✓ ${ui('correct')}` : `✗ ${ui('wrong')}`}</b>
              {chosen !== item.correctAt && (
                <p>
                  {ui('answerIs')} <b>{pick(item.q.options[0])}</b>
                </p>
              )}
              <p>{pick(item.q.explain)}</p>
              <button type="button" className="mg-chip is-on" onClick={next}>
                {index + 1 < total ? ui('next') : ui('finish')} →
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="qz-box qz-result">
          <h2>{ui('done')}</h2>
          <div className="qz-big">
            {score}
            <small> / {total}</small>
          </div>
          <p className="qz-rank">{ui(rank)}</p>
          {isNewBest && <p className="mg-newbest">★ {ui('newBest')}</p>}
          <div className="mg-win-btns">
            <button type="button" className="mg-chip is-on" onClick={restart}>
              {ui('again')}
            </button>
            <Link to="/game" className="mg-chip">
              {ui('other')}
            </Link>
            <Link to="/" className="mg-chip">
              {ui('home')}
            </Link>
          </div>
        </section>
      )}

      <footer className="mg-foot">{ui('footnote')}</footer>
    </main>
  );
}
