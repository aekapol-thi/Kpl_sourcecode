import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { api } from '@/services/api';
import { SURVEY_UI } from '@/data/surveyUi';
import type { L3Text, Survey, SurveyAnswers, SurveyQuestion } from '@/types';

const DONE_KEY = 'rambhai-survey-done';

const readDone = (): string | null => {
  try {
    return localStorage.getItem(DONE_KEY);
  } catch {
    return null;
  }
};

const isAnswered = (q: SurveyQuestion, v: SurveyAnswers[string] | undefined) => {
  if (v === undefined || v === null) return false;
  if (q.type === 'text') return typeof v === 'string' && v.trim().length > 0;
  if (q.type === 'multi') return Array.isArray(v) && v.length > 0;
  return true; // rating / single / yesno (false ก็นับว่าตอบแล้ว)
};

/** หน้าตอบแบบสอบถาม (/survey) — ไม่ระบุตัวตน ไม่เก็บข้อมูลส่วนตัว */
export function SurveyPage() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const pick = (v: L3Text) => v[lang] || v.th;
  const ui = (k: keyof typeof SURVEY_UI) => SURVEY_UI[k][lang] || SURVEY_UI[k].th;

  const [survey, setSurvey] = useState<Survey | null>(null);
  const [closed, setClosed] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMissing, setShowMissing] = useState(false);
  const [done, setDone] = useState(false);
  const [doneBefore, setDoneBefore] = useState<string | null>(readDone());

  useEffect(() => {
    let cancelled = false;
    api
      .getSurvey()
      .then((s) => {
        if (cancelled) return;
        if ('questions' in s) setSurvey(s);
        else setClosed(true);
      })
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const missing = useMemo(
    () => (survey ? survey.questions.filter((q) => q.required && !isAnswered(q, answers[q.id])).map((q) => q.id) : []),
    [survey, answers]
  );
  const answeredCount = survey ? survey.questions.filter((q) => isAnswered(q, answers[q.id])).length : 0;

  const set = (id: string, v: SurveyAnswers[string] | undefined) =>
    setAnswers((a) => {
      const next = { ...a };
      if (v === undefined) delete next[id];
      else next[id] = v;
      return next;
    });

  const submit = async () => {
    if (!survey || sending) return;
    if (missing.length) {
      setShowMissing(true);
      document.getElementById(`sv-q-${missing[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // ส่งเฉพาะข้อที่ตอบจริง
    const payload: SurveyAnswers = {};
    for (const q of survey.questions) {
      const v = answers[q.id];
      if (isAnswered(q, v)) payload[q.id] = q.type === 'text' ? String(v).trim() : v!;
    }
    setSending(true);
    setError(null);
    try {
      await api.submitSurvey(payload, lang);
      try {
        localStorage.setItem(DONE_KEY, new Date().toISOString());
      } catch {
        /* ไม่เป็นไร */
      }
      setDone(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError(status === 429 ? ui('limited') : ui('error'));
    } finally {
      setSending(false);
    }
  };

  const restart = () => {
    setAnswers({});
    setDone(false);
    setShowMissing(false);
    setError(null);
    setDoneBefore(readDone());
  };

  return (
    <main className="sv">
      <div className="sv-top">
        <Link to="/" className="mg-back">
          ← {ui('home')}
        </Link>
        <LanguageSwitcher />
      </div>

      {loadError && <p className="sv-note">{ui('error')}</p>}
      {!survey && !closed && !loadError && <p className="sv-note">{ui('loading')}</p>}

      {closed && (
        <section className="sv-card sv-center">
          <h1>{ui('closedTitle')}</h1>
          <Link to="/" className="sv-btn sv-btn-main">
            {ui('home')}
          </Link>
        </section>
      )}

      {survey && done && (
        <section className="sv-card sv-center">
          <div className="sv-check" aria-hidden="true">✓</div>
          <h1>{ui('doneTitle')}</h1>
          <p className="sv-intro">{pick(survey.thanks)}</p>
          <div className="sv-actions">
            <Link to="/" className="sv-btn sv-btn-main">
              {ui('home')}
            </Link>
            <button type="button" className="sv-btn" onClick={restart}>
              {ui('again')}
            </button>
          </div>
        </section>
      )}

      {survey && !done && (
        <>
          <header className="sv-head">
            <h1>{pick(survey.title)}</h1>
            {pick(survey.intro) && <p className="sv-intro">{pick(survey.intro)}</p>}
            <p className="sv-meta">
              🔒 {ui('anon')} · {ui('progress')} {answeredCount}/{survey.questions.length}
            </p>
            {doneBefore && <p className="sv-note sv-note-soft">✔ {ui('answeredBefore')}</p>}
            <div className="sv-bar" aria-hidden="true">
              <i style={{ width: `${(answeredCount / survey.questions.length) * 100}%` }} />
            </div>
          </header>

          <form
            className="sv-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            noValidate
          >
            {survey.questions.map((q, i) => {
              const v = answers[q.id];
              const bad = showMissing && missing.includes(q.id);
              return (
                <fieldset className={`sv-q${bad ? ' is-missing' : ''}`} id={`sv-q-${q.id}`} key={q.id}>
                  <legend>
                    <span className="sv-no">{i + 1}</span>
                    <span>{pick(q.text)}</span>
                    <small className={q.required ? 'is-req' : ''}>{q.required ? `* ${ui('required')}` : ui('optional')}</small>
                  </legend>

                  {q.type === 'rating' && (
                    <div className="sv-rating" role="radiogroup" aria-label={pick(q.text)}>
                      <span className="sv-rate-end">{ui('ratingLow')}</span>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          type="button"
                          key={n}
                          role="radio"
                          aria-checked={v === n}
                          aria-label={`${n}`}
                          className={`sv-star${typeof v === 'number' && n <= v ? ' is-on' : ''}`}
                          onClick={() => set(q.id, n)}
                        >
                          ★
                        </button>
                      ))}
                      <span className="sv-rate-end">{ui('ratingHigh')}</span>
                    </div>
                  )}

                  {q.type === 'single' && (
                    <div className="sv-choices" role="radiogroup">
                      {q.options.map((o) => (
                        <button
                          type="button"
                          key={o.id}
                          role="radio"
                          aria-checked={v === o.id}
                          className={`sv-choice${v === o.id ? ' is-on' : ''}`}
                          onClick={() => set(q.id, o.id)}
                        >
                          <i aria-hidden="true" />
                          {pick(o.text)}
                        </button>
                      ))}
                    </div>
                  )}

                  {q.type === 'multi' && (
                    <>
                      <p className="sv-hint">{ui('multiHint')}</p>
                      <div className="sv-choices">
                        {q.options.map((o) => {
                          const list = Array.isArray(v) ? v : [];
                          const on = list.includes(o.id);
                          return (
                            <button
                              type="button"
                              key={o.id}
                              role="checkbox"
                              aria-checked={on}
                              className={`sv-choice sv-choice-box${on ? ' is-on' : ''}`}
                              onClick={() => {
                                const next = on ? list.filter((x) => x !== o.id) : [...list, o.id];
                                set(q.id, next.length ? next : undefined);
                              }}
                            >
                              <i aria-hidden="true" />
                              {pick(o.text)}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {q.type === 'yesno' && (
                    <div className="sv-choices sv-yesno" role="radiogroup">
                      {[true, false].map((b) => (
                        <button
                          type="button"
                          key={String(b)}
                          role="radio"
                          aria-checked={v === b}
                          className={`sv-choice${v === b ? ' is-on' : ''}`}
                          onClick={() => set(q.id, b)}
                        >
                          <i aria-hidden="true" />
                          {b ? ui('yes') : ui('no')}
                        </button>
                      ))}
                    </div>
                  )}

                  {q.type === 'text' && (
                    <>
                      <textarea
                        className="sv-text"
                        rows={4}
                        maxLength={1000}
                        value={typeof v === 'string' ? v : ''}
                        placeholder={ui('textPlaceholder')}
                        onChange={(e) => set(q.id, e.target.value || undefined)}
                      />
                      <small className="sv-count">{typeof v === 'string' ? v.length : 0} / 1000</small>
                    </>
                  )}
                </fieldset>
              );
            })}

            {showMissing && missing.length > 0 && <p className="sv-note sv-note-err">⚠ {ui('missing')}</p>}
            {error && <p className="sv-note sv-note-err">⚠ {error}</p>}

            <button type="submit" className="sv-btn sv-btn-main sv-submit" disabled={sending}>
              {sending ? ui('sending') : ui('submit')}
            </button>
          </form>
        </>
      )}
    </main>
  );
}
