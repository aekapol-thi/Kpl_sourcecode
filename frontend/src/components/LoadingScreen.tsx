import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface Props {
  progress: number;
  error?: string | null;
  onRetry?: () => void;
}

export function LoadingScreen({ progress, error, onRetry }: Props) {
  const { t } = useTranslation();
  const tips = t('loading.tips', { returnObjects: true }) as string[];
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTipIndex((i) => (i + 1) % tips.length), 4500);
    return () => clearInterval(id);
  }, [tips.length]);

  if (error) {
    return (
      <div className="loading-screen" role="alert">
        <h2>{t('errors.generic')}</h2>
        <p className="loading-tip">{error}</p>
        {onRetry && (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            {t('buttons.retry')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <h1 className="loading-title">{t('app.title')}</h1>
      <p className="loading-subtitle">{t('app.subtitle')}</p>

      <div className="progress-track" aria-label={t('loading.assets')}>
        <div className="progress-fill" style={{ width: `${Math.min(progress, 100)}%` }} />
      </div>
      <p className="progress-label">
        {progress >= 100 ? t('loading.ready') : t('loading.assets')} {Math.round(progress)}%
      </p>

      <p className="loading-tip" key={tipIndex}>
        💡 {tips[tipIndex]}
      </p>
    </div>
  );
}
