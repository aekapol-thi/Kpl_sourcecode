import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';
import type { Room } from '@/types';

export interface NearConnection {
  id: string;
  toRoomId: string;
  kind: 'door' | 'portal';
}

interface Props {
  near: NearConnection | null;
  onGo: (room: Room) => void;
}

const touch = typeof window !== 'undefined' && 'ontouchstart' in window;

/** "โซน 1.1 · หม่อมเจ้าหญิงรำไพพรรณี — พระราชประวัติ" → ["โซน 1.1 · หม่อมเจ้าหญิงรำไพพรรณี", "พระราชประวัติ"] */
function splitName(name: string): [string, string | null] {
  const [head, ...rest] = name.split(/\s+[—–-]\s+/);
  return [head, rest.length ? rest.join(' — ') : null];
}

/**
 * การ์ดบอกปลายทางเมื่อผู้ชมเดินเข้าใกล้ประตู/ซุ้มทางเดิน — กดการ์ด หรือกดปุ่ม E เพื่อเดินไปห้องนั้น
 * (ฉาก 3 มิติแสดงวงแหวนทองบนพื้นและลูกศรลอยอยู่แล้ว การ์ดนี้เพิ่มข้อความให้ชัด)
 */
export function ConnectionPrompt({ near, onGo }: Props) {
  const { t } = useTranslation();
  const { exhibition, currentRoomId } = useAppSelector((s) => s.exhibition);
  const target = near ? exhibition?.rooms.find((r) => r.id === near.toRoomId) : undefined;
  const current = exhibition?.rooms.find((r) => r.id === currentRoomId);
  if (!near || !target) return null;

  const [title, subtitle] = splitName(target.name);
  const upward = current && target.floor_level > current.floor_level;
  const downward = current && target.floor_level < current.floor_level;

  return (
    <button type="button" className="conn-prompt" onClick={() => onGo(target)} key={near.id} aria-label={`${t('connect.goTo')} ${target.name}`}>
      <span className="conn-prompt-orn" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="44" height="44">
          <path d="M24 3 L45 24 L24 45 L3 24 Z" fill="#6e2b47" stroke="#f1b5c7" strokeWidth="2.4" />
          <path d="M24 9 L39 24 L24 39 L9 24 Z" fill="none" stroke="#f1b5c7" strokeWidth="1" opacity="0.7" />
          <path d="M16 27 L24 17 L32 27 M16 34 L24 24 L32 34" fill="none" stroke="#f1b5c7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="conn-prompt-text">
        <small>
          {near.kind === 'portal' ? t('connect.portal') : t('connect.door')} · {t('connect.goTo')}
          {upward ? ` · ${t('zone.upstairs', { floor: target.floor_level })}` : downward ? ` · ${t('zone.downstairs', { floor: target.floor_level })}` : ''}
        </small>
        <strong>{title}</strong>
        {subtitle && <em>{subtitle}</em>}
      </span>
      <span className="conn-prompt-key" aria-hidden="true">
        {touch ? (
          t('connect.tap')
        ) : (
          <>
            <kbd>E</kbd> {t('connect.press')}
          </>
        )}
      </span>
    </button>
  );
}
