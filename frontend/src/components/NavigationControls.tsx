import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { setQuality } from '@/store/exhibitionSlice';
import { LanguageSwitcher } from './LanguageSwitcher';
import { GameLink } from './GameLink';
import type { Quality } from '@/types';

interface Props {
  fps: number;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
}

export function NavigationControls({ fps, onToggleFullscreen, isFullscreen }: Props) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { exhibition, quality } = useAppSelector((s) => s.exhibition);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const isTouch = typeof window !== 'undefined' && 'ontouchstart' in window;

  return (
    <>
      <div className="breadcrumb">
        <span className="breadcrumb-title" title={exhibition?.title}>{exhibition?.title}</span>
      </div>

      <div className="control-bar">
        {/* การเลือกชั้น/โซนย้ายไปอยู่ที่ ZoneNavigator (แถบบนกลางจอ) */}
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? t('buttons.exitFullscreen') : t('buttons.fullscreen')}
        >
          {isFullscreen ? '🗗' : '⛶'}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setSettingsOpen((v) => !v)}
          aria-expanded={settingsOpen}
          aria-label={t('nav.settings')}
        >
          ⚙
        </button>
      </div>

      {settingsOpen && (
        <div className="settings-panel">
          <h3>{t('nav.settings')}</h3>

          <label className="setting-row">
            <span>{t('controls.quality')}</span>
            <select
              value={quality}
              onChange={(e) => dispatch(setQuality(e.target.value as Quality))}
            >
              <option value="low">{t('controls.qualityLow')}</option>
              <option value="medium">{t('controls.qualityMedium')}</option>
              <option value="high">{t('controls.qualityHigh')}</option>
            </select>
          </label>

          <div className="setting-row">
            <span>{t('language')}</span>
            <LanguageSwitcher />
          </div>

          <div className="setting-row">
            <GameLink withLabel />
          </div>

          <p className="fps-readout">FPS: {fps}</p>
        </div>
      )}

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
