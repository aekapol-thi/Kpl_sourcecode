import { useTranslation } from 'react-i18next';

/** ลิงก์ไปเกมส์ไขปริศนาทางประวัติศาสตร์ (เว็บแยก) */
export const GAME_URL = 'https://ar.thcodecraft.com';

/** ปุ่มไอคอนจิ๊กซอว์ — วางข้างปุ่มเปลี่ยนภาษา เปิดในแท็บใหม่ */
export function GameLink({ withLabel = false }: { withLabel?: boolean }) {
  const { t } = useTranslation();
  const label = t('nav.game');
  return (
    <a
      className={withLabel ? 'game-link game-link-labeled' : 'game-link'}
      href={GAME_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      data-tip={label}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 3.5a2 2 0 1 1 4 0V5h3.2c.5 0 .8.3.8.8V9h1.5a2 2 0 1 1 0 4H18v3.2c0 .5-.3.8-.8.8H14v-1.5a2 2 0 1 0-4 0V17H6.8c-.5 0-.8-.3-.8-.8V13H4.5a2 2 0 1 1 0-4H6V5.8c0-.5.3-.8.8-.8H10Z" />
      </svg>
      {withLabel && <span>{label}</span>}
    </a>
  );
}
