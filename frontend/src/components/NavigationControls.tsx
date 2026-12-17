import { useTranslation } from 'react-i18next';
import { useAppSelector } from '@/store';

interface Props {
  fps: number;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
}

export function NavigationControls(_props: Props) {
  const { t } = useTranslation();
  const { exhibition } = useAppSelector((s) => s.exhibition);
  
  const isTouch = typeof window !== 'undefined' && 'ontouchstart' in window;

  return (
    <>
      <div className="breadcrumb">
        <span className="breadcrumb-title" title={exhibition?.title}>{exhibition?.title}</span>
      </div>

      <div className="control-hints">
        <strong>{t('controls.title')}</strong>
        {isTouch ? (
          <span>{t('controls.touchHint')}</span>
        ) : (
          <>
            <span>
              <kbd>W</kbd>
              <kbd>A</kbd>
              <kbd>S</kbd>
              <kbd>D</kbd> {t('controls.move')}
            </span>
            <span>{t('controls.lookHint')}</span>
            <span>{t('controls.interactHint')}</span>
          </>
        )}
      </div>
    </>
  );
}
