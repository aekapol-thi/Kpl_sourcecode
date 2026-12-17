import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { useLang } from '@/hooks/useLang';
import type { GameKey, LeaderEntry, L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/** ข้อความส่วนตารางคะแนน (ใช้ร่วมกันทั้งเกมจับคู่และเกมตอบคำถาม) */
export const BOARD_UI = {
  title: t('10 อันดับคะแนนสูงสุด', 'Top 10 high scores', '最高分前10名'),
  empty: t('ยังไม่มีคะแนน — เป็นคนแรกที่ขึ้นอันดับ!', 'No scores yet — be the first on the board!', '暂无成绩——成为第一个上榜的人！'),
  loading: t('กำลังโหลดอันดับ…', 'Loading the board…', '正在加载排行榜…'),
  offline: t('โหลดตารางคะแนนไม่ได้', 'Could not load the board', '无法加载排行榜'),
  points: t('คะแนน', 'pts', '分'),
  you: t('คุณ', 'You', '你'),
  yourScore: t('คะแนนของคุณ', 'Your score', '你的得分'),
  nameLabel: t('ชื่อที่จะแสดงในตารางคะแนน', 'Name for the leaderboard', '排行榜显示名称'),
  namePh: t('เช่น น้องมะลิ', 'e.g. Malee', '例如：小美'),
  save: t('บันทึกคะแนน', 'Save score', '保存成绩'),
  saving: t('กำลังบันทึก…', 'Saving…', '正在保存…'),
  saved: t('บันทึกแล้ว', 'Saved', '已保存'),
  rankIs: t('คุณได้อันดับที่', 'You placed', '你的名次'),
  notTop: t('ยังไม่ติด 10 อันดับ ลองอีกครั้งนะ!', 'Not in the top 10 yet — try again!', '还未进入前10名，再试一次！'),
  needName: t('กรุณาใส่ชื่อ', 'Please enter a name', '请输入名称'),
  sec: t('วิ', 's', '秒'),
  moves: t('ครั้ง', 'moves', '步'),
  correct: t('ถูก', 'correct', '正确'),
};

const NAME_KEY = 'rambhai-game-name';
export const readName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
};
const writeName = (n: string) => {
  try {
    localStorage.setItem(NAME_KEY, n);
  } catch {
    /* ไม่จำชื่อก็เล่นต่อได้ */
  }
};

const MEDAL = ['🥇', '🥈', '🥉'];

/** ตาราง 10 อันดับ — highlight แถวของผู้เล่นที่เพิ่งบันทึก */
export function LeaderboardTable({ list, mine, state }: { list: LeaderEntry[] | null; mine?: number | null; state: 'loading' | 'error' | 'ok' }) {
  const { ui } = useLang();
  if (state === 'loading') return <p className="gx-board-msg">{ui(BOARD_UI.loading)}</p>;
  if (state === 'error') return <p className="gx-board-msg">{ui(BOARD_UI.offline)}</p>;
  if (!list?.length) return <p className="gx-board-msg">🏆 {ui(BOARD_UI.empty)}</p>;
  return (
    <ol className="gx-board">
      {list.map((e) => (
        <li key={e.id} className={`${e.rank <= 3 ? `is-top is-top${e.rank}` : ''}${e.id === mine ? ' is-mine' : ''}`}>
          <span className="gx-rank">{MEDAL[e.rank - 1] ?? e.rank}</span>
          <span className="gx-name">
            {e.name}
            {e.id === mine && <em>{ui(BOARD_UI.you)}</em>}
          </span>
          <span className="gx-detail">
            {e.moves !== null ? `${e.moves} ${ui(BOARD_UI.moves)}` : `${e.correct ?? 0} ${ui(BOARD_UI.correct)}`} · {e.seconds} {ui(BOARD_UI.sec)}
          </span>
          <b className="gx-pts">{e.points.toLocaleString()}</b>
        </li>
      ))}
    </ol>
  );
}

/** โหลดตาราง 10 อันดับของเกม/ระดับ (โหลดใหม่เมื่อเปลี่ยนระดับ หรือเรียก reload) */
export function useLeaderboard(game: GameKey, level = '') {
  const [list, setList] = useState<LeaderEntry[] | null>(null);
  const [state, setState] = useState<'loading' | 'error' | 'ok'>('loading');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState('loading');
    api
      .getLeaderboard(game, level)
      .then((b) => {
        if (cancelled) return;
        setList(b.top);
        setState('ok');
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
    };
  }, [game, level, tick]);
  return { list, setList, state, reload: () => setTick((n) => n + 1) };
}

/** ฟอร์มบันทึกคะแนนหลังจบเกม → แสดงอันดับที่ได้ */
export function SaveScore({
  game,
  payload,
  onSaved,
}: {
  game: GameKey;
  payload: { level?: string; moves?: number; correct?: number; seconds: number; combo?: number };
  onSaved: (r: { points: number; rank: number | null; top: LeaderEntry[]; id: number | null }) => void;
}) {
  const { ui } = useLang();
  const [name, setName] = useState(readName);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ points: number; rank: number | null } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      setErr(ui(BOARD_UI.needName));
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const r = await api.submitScore(game, { ...payload, name: n });
      writeName(n);
      const mine = r.rank ? r.top[r.rank - 1]?.id ?? null : null;
      setDone({ points: r.points, rank: r.rank });
      onSaved({ ...r, id: mine });
    } catch (ex) {
      const msg = (ex as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setErr(msg || ui(BOARD_UI.offline));
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="gx-saved">
        <span className="gx-saved-pts">
          {done.points.toLocaleString()} <small>{ui(BOARD_UI.points)}</small>
        </span>
        <b>{done.rank ? `🏆 ${ui(BOARD_UI.rankIs)} ${done.rank}` : ui(BOARD_UI.notTop)}</b>
      </div>
    );

  return (
    <form className="gx-save" onSubmit={submit}>
      <label htmlFor="gx-name">{ui(BOARD_UI.nameLabel)}</label>
      <div className="gx-save-row">
        <input
          id="gx-name"
          value={name}
          maxLength={24}
          placeholder={ui(BOARD_UI.namePh)}
          onChange={(e) => {
            setName(e.target.value);
            setErr(null);
          }}
          autoComplete="nickname"
          autoFocus
        />
        <button type="submit" className="gx-btn is-primary" disabled={busy}>
          {busy ? ui(BOARD_UI.saving) : ui(BOARD_UI.save)}
        </button>
      </div>
      {err && <p className="gx-err">{err}</p>}
    </form>
  );
}
