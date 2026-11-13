import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { fetchTours, nextStep, previousStep, setPlaying, startTour, stopTour } from '@/store/tourSlice';
import type { Room } from '@/types';

interface Props {
  onNavigateToRoom: (room: Room) => void;
}

export function TourGuide({ onNavigateToRoom }: Props) {
  const { t } = useTranslation(['tours', 'common']);
  const dispatch = useAppDispatch();
  const exhibitionId = useAppSelector((s) => s.exhibition.exhibition?.id);
  const { tours, active, stepIndex, playing, loading } = useAppSelector((s) => s.tour);

  useEffect(() => {
    if (exhibitionId) void dispatch(fetchTours(exhibitionId));
  }, [exhibitionId, dispatch]);

  // ทุกครั้งที่เปลี่ยนจุด ให้พากล้องไปยังห้องของจุดนั้น
  const currentStep = active?.steps[stepIndex];
  useEffect(() => {
    if (playing && currentStep?.room) onNavigateToRoom(currentStep.room);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, currentStep?.room?.id]);

  if (loading) return null;

  if (!active) {
    if (!tours.length) return null;
    return (
      <div className="tour-list" aria-label={t('tours:title')}>
        <h3>{t('tours:title')}</h3>
        <ul>
          {tours.map((tour) => (
            <li key={tour.id}>
              <button type="button" className="tour-card" onClick={() => void dispatch(startTour(tour.id))}>
                <strong>{tour.name}</strong>
                <span>{t('tours:duration', { minutes: tour.duration_minutes })}</span>
                <span className="badge">{t(`tours:difficulty.${tour.difficulty}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const isLast = stepIndex >= active.steps.length - 1;

  return (
    <div className="tour-hud" aria-label={active.name}>
      <div className="tour-hud-head">
        <strong>{active.name}</strong>
        <span>{t('tours:step', { current: stepIndex + 1, total: active.steps.length })}</span>
      </div>

      {currentStep?.room && (
        <p className="tour-room">{t('tours:goTo', { room: currentStep.room.name })}</p>
      )}

      {currentStep && currentStep.exhibits.length > 0 && (
        <ul className="tour-exhibits">
          {currentStep.exhibits.map((e) => (
            <li key={e.id}>{e.title}</li>
          ))}
        </ul>
      )}

      <div className="tour-actions">
        <button type="button" onClick={() => dispatch(previousStep())} disabled={stepIndex === 0}>
          {t('common:buttons.previous')}
        </button>
        <button type="button" onClick={() => dispatch(setPlaying(!playing))}>
          {playing ? t('common:buttons.pause') : t('common:buttons.resume')}
        </button>
        <button type="button" onClick={() => dispatch(nextStep())} disabled={isLast}>
          {t('common:buttons.next')}
        </button>
        <button type="button" className="btn-danger" onClick={() => dispatch(stopTour())}>
          {t('tours:stop')}
        </button>
      </div>

      {isLast && <p className="tour-finished">{t('tours:finished')}</p>}
    </div>
  );
}
