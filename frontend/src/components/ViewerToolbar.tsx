import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { FirstPersonControls } from '@/scenes/FirstPersonControls';

interface Props {
  controls: () => FirstPersonControls | undefined;
  onHome: () => void;
  autoRotate: boolean;
  onAutoRotate: (on: boolean) => void;
  planOpen: boolean;
  onTogglePlan: () => void;
}

const ico = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

/**
 * แถบปุ่มควบคุมด้านล่างกลางจอ (แบบ KPI Virtual Museum):
 * ซูมเข้า/ออก · เงย/ก้ม/หันซ้าย/หันขวา (กดค้างได้) · กลับจุดเริ่มต้น · หมุนอัตโนมัติ · แผนผังชั้น
 */
export function ViewerToolbar({ controls, onHome, autoRotate, onAutoRotate, planOpen, onTogglePlan }: Props) {
  const { t } = useTranslation();
  const zoomTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const lookStart = useRef(0);
  const lookStop = useRef<ReturnType<typeof setTimeout> | null>(null);
  // กดสั้น ๆ ก็หมุนได้ชัด (อย่างน้อย 350 ms) กดค้างหมุนต่อเนื่อง
  const endLook = () => {
    const wait = Math.max(0, 350 - (performance.now() - lookStart.current));
    if (lookStop.current) clearTimeout(lookStop.current);
    lookStop.current = setTimeout(() => controls()?.setLookInput(0, 0), wait);
  };
  const holdLook = (x: number, y: number) => ({
    onPointerDown: (e: React.PointerEvent) => {
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      if (lookStop.current) clearTimeout(lookStop.current);
      lookStart.current = performance.now();
      controls()?.setLookInput(x, y);
    },
    onPointerUp: endLook,
    onPointerCancel: endLook,
  });
  const holdZoom = (factor: number) => ({
    onPointerDown: () => {
      controls()?.zoomBy(factor);
      if (zoomTimer.current) clearInterval(zoomTimer.current);
      zoomTimer.current = setInterval(() => controls()?.zoomBy(factor), 90);
    },
    onPointerUp: () => zoomTimer.current && clearInterval(zoomTimer.current),
    onPointerLeave: () => zoomTimer.current && clearInterval(zoomTimer.current),
    onPointerCancel: () => zoomTimer.current && clearInterval(zoomTimer.current),
  });

  return (
    <div className="vbar" role="toolbar" aria-label={t('controls.title')}>
      <button type="button" title={t('vbar.zoomIn')} aria-label={t('vbar.zoomIn')} {...holdZoom(1.06)}>
        {ico(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></>)}
      </button>
      <button type="button" title={t('vbar.zoomOut')} aria-label={t('vbar.zoomOut')} {...holdZoom(1 / 1.06)}>
        {ico(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M8 11h6" /></>)}
      </button>
      <button type="button" title={t('vbar.up')} aria-label={t('vbar.up')} {...holdLook(0, 1)}>
        {ico(<path d="M12 19V5M5 12l7-7 7 7" />)}
      </button>
      <button type="button" title={t('vbar.down')} aria-label={t('vbar.down')} {...holdLook(0, -1)}>
        {ico(<path d="M12 5v14M5 12l7 7 7-7" />)}
      </button>
      <button type="button" title={t('vbar.left')} aria-label={t('vbar.left')} {...holdLook(-1, 0)}>
        {ico(<path d="M19 12H5M12 5l-7 7 7 7" />)}
      </button>
      <button type="button" title={t('vbar.right')} aria-label={t('vbar.right')} {...holdLook(1, 0)}>
        {ico(<path d="M5 12h14M12 5l7 7-7 7" />)}
      </button>
      <button type="button" title={t('vbar.home')} aria-label={t('vbar.home')} onClick={onHome}>
        {ico(<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />)}
      </button>
      <button
        type="button"
        className={autoRotate ? 'is-on' : ''}
        aria-pressed={autoRotate}
        title={t('vbar.auto')}
        aria-label={t('vbar.auto')}
        onClick={() => {
          const c = controls();
          if (c) c.autoRotate = !autoRotate;
          onAutoRotate(!autoRotate);
        }}
      >
        {ico(<path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4" />)}
      </button>
      <button
        type="button"
        className={planOpen ? 'is-on' : ''}
        aria-pressed={planOpen}
        title={t('vbar.plan')}
        aria-label={t('vbar.plan')}
        onClick={onTogglePlan}
      >
        {ico(<path d="M4 4h16v16H4zM4 12h8v8M12 4v8h8" />)}
      </button>
    </div>
  );
}
