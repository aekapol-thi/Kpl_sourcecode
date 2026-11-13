import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GAME_UI } from '@/data/matchGame';
import { QUIZ_UI } from '@/data/quizGame';
import { GAME_URL } from '@/components/GameLink';
import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

const MENU_LABEL = t('เกมประวัติศาสตร์', 'History games', '历史游戏');

interface Item {
  key: string;
  to?: string;
  href?: string;
  icon: string;
  title: L3Text;
}

const ITEMS: Item[] = [
  {
    key: 'match',
    to: '/game',
    icon: '🎴',
    title: GAME_UI.title,
  },
  {
    key: 'quiz',
    to: '/quiz',
    icon: '❓',
    title: QUIZ_UI.title,
  },
  {
    key: 'puzzle',
    href: GAME_URL,
    icon: '🧩',
    title: t('เกมส์ไขปริศนาทางประวัติศาสตร์', 'Historical puzzle game', '历史解谜游戏'),
  },
];

/** เมนูดรอปดาวน์รวมเกมประวัติศาสตร์ (หน้าแรก) — ปิดเมื่อคลิกนอกเมนู / กด Esc */
export function GamesMenu() {
  const { i18n } = useTranslation();
  const lang = (['th', 'en', 'zh'].includes(i18n.language) ? i18n.language : 'th') as keyof L3Text;
  const pick = (v: L3Text) => v[lang] || v.th;
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={`gm${open ? ' is-open' : ''}`} ref={wrap}>
      <button type="button" className="gm-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="gm-btn-ico" aria-hidden="true">🎮</span>
        <span>{pick(MENU_LABEL)}</span>
        <i className="gm-caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="gm-menu" role="menu">
          {ITEMS.map((it) => {
            const body = (
              <>
                <span className="gm-ico" aria-hidden="true">{it.icon}</span>
                <span className="gm-text">
                  <b>{pick(it.title)}</b>
                </span>
                <span className="gm-go" aria-hidden="true">{it.href ? '↗' : '→'}</span>
              </>
            );
            return it.to ? (
              <Link key={it.key} to={it.to} className="gm-item" role="menuitem" onClick={() => setOpen(false)}>
                {body}
              </Link>
            ) : (
              <a key={it.key} href={it.href} className="gm-item" role="menuitem" target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
                {body}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
