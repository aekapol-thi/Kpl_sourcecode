import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearHistory, loadHistory, sendMessage, toggleChat, toggleMinimize } from '@/store/chatSlice';
import { api } from '@/services/api';

export function AIChat() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { open, minimized, messages, suggestions, sending, error } = useAppSelector((s) => s.chat);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  // ผู้ดูแลปิดผู้ช่วย AI ได้จาก Admin Portal — ถ้าปิดอยู่ ไม่แสดงปุ่มแชทเลย
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    api
      .getChatConfig()
      .then((c) => setEnabled(c.enabled))
      .catch(() => setEnabled(true));
  }, []);

  useEffect(() => {
    if (open && messages.length === 0) void dispatch(loadHistory());
  }, [open, messages.length, dispatch]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const submit = (text: string) => {
    const value = text.trim();
    if (!value || sending) return;
    setDraft('');
    void dispatch(sendMessage(value));
  };

  if (!enabled) return null;

  if (!open) {
    return (
      <button
        type="button"
        className="chat-fab"
        onClick={() => dispatch(toggleChat(true))}
        aria-label={t('nav.chat')}
      >
        💬
      </button>
    );
  }

  return (
    <section className={`chat-panel${minimized ? ' is-minimized' : ''}`} aria-label={t('chat.title')}>
      <header className="chat-header">
        <h3>{t('chat.title')}</h3>
        <div className="chat-header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => dispatch(toggleMinimize())}
            aria-label={minimized ? t('buttons.maximize') : t('buttons.minimize')}
          >
            {minimized ? '▲' : '▼'}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => void dispatch(clearHistory())}
            aria-label={t('buttons.clear')}
          >
            🗑
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => dispatch(toggleChat(false))}
            aria-label={t('buttons.close')}
          >
            ✕
          </button>
        </div>
      </header>

      {!minimized && (
        <>
          <div className="chat-messages" ref={listRef} aria-live="polite">
            {messages.length === 0 && <p className="chat-welcome">{t('chat.welcome')}</p>}
            {messages.map((m) => (
              <div key={m.id} className={`chat-bubble is-${m.role}${m.failed ? ' is-failed' : ''}`}>
                {m.content}
              </div>
            ))}
            {sending && <div className="chat-bubble is-assistant is-thinking">{t('chat.thinking')}</div>}
            {error && <p className="chat-error">{t('chat.error')}</p>}
          </div>

          {suggestions.length > 0 && !sending && (
            <div className="chat-suggestions" aria-label={t('chat.suggestions')}>
              {suggestions.map((s) => (
                <button key={s} type="button" className="chip" onClick={() => submit(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          <form
            className="chat-input"
            onSubmit={(e) => {
              e.preventDefault();
              submit(draft);
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('chat.placeholder')}
              maxLength={1000}
              aria-label={t('chat.placeholder')}
            />
            <button type="submit" className="btn btn-primary" disabled={sending || !draft.trim()}>
              {t('buttons.send')}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
