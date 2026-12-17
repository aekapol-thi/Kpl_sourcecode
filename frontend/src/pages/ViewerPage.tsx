import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAppDispatch, useAppSelector } from '@/store';
import { fetchExhibition } from '@/store/exhibitionSlice';
import { useScene } from '@/hooks/useScene';
import { LoadingScreen } from '@/components/LoadingScreen';
import { MapBubble, Minimap } from '@/components/Minimap';
import { ExhibitInfoPanel } from '@/components/ExhibitInfoPanel';
import { NavigationControls } from '@/components/NavigationControls';
import { SlidePresentation } from '@/components/SlidePresentation';
import { TouchJoystick } from '@/components/TouchJoystick';
import { ZoneBanner, ZoneNavigator } from '@/components/ZoneNavigator';
import { ViewerToolbar } from '@/components/ViewerToolbar';
import { FloorPlanModal } from '@/components/FloorPlanModal';
import { ConnectionPrompt, type NearConnection } from '@/components/ConnectionPrompt';
import { openExhibit } from '@/store/exhibitionSlice';
import type { Room } from '@/types';

const DEFAULT_EXHIBITION = 'rambhai-exhibition';

export function ViewerPage() {
  const { t } = useTranslation();
  const { slug } = useParams();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);

  const { exhibition, loading, loadProgress, error } = useAppSelector((s) => s.exhibition);
  const [fading, setFading] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  // แผนผังชั้นเริ่มแบบหุบเป็นฟองกลม (bubble) มุมขวาล่าง — คลิกฟองเพื่อกางแผนผัง
  const [panelOpen, setPanelOpen] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [near, setNear] = useState<NearConnection | null>(null);
  const nearRef = useRef<NearConnection | null>(null);
  nearRef.current = near;
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sceneApi = useRef<ReturnType<typeof useScene>['scene'] | null>(null);

  /** เปลี่ยนโซน: จอมืดลงสั้น ๆ → ย้ายเข้าห้องใหม่ → สว่างขึ้น (ไม่บินทะลุกำแพงให้งง) */
  const goToRoom = useCallback((room: Room) => {
    if (fadeTimer.current) clearTimeout(fadeTimer.current);
    setFading(true);
    fadeTimer.current = setTimeout(() => {
      sceneApi.current?.current?.enterRoom(room);
      fadeTimer.current = setTimeout(() => setFading(false), 120);
    }, 280);
  }, []);

  const [doorDeck, setDoorDeck] = useState<string | null>(null);
  const { scene, ready, fps, hovered, webglError } = useScene(containerRef, {
    onDoorClick: (roomId) => {
      const room = exhibition?.rooms.find((r) => r.id === roomId);
      if (room) goToRoom(room);
    },
    onSlideDoorClick: (roomId) => setDoorDeck(exhibition?.rooms.find((r) => r.id === roomId)?.slug ?? null),
    onGameClick: (route) => navigate(route),
    onNearConnection: setNear,
  });
  sceneApi.current = scene;

  /** ปิดสไลด์: ถ้าอยู่ในห้องโซน 1/2 (เข้าจากแถบเลือกโซน/แผนผัง) ให้กลับห้องแสดงหลัก */
  const currentRoomId = useAppSelector((s) => s.exhibition.currentRoomId);
  const closeDeck = () => {
    setDoorDeck(null);
    const here = exhibition?.rooms.find((r) => r.id === currentRoomId);
    const hall = exhibition?.rooms.find((r) => /zone-intro/.test(r.slug));
    if (hall && here && /^zone-[12]-/.test(here.slug)) goToRoom(hall);
  };

  useEffect(() => () => {
    if (fadeTimer.current) clearTimeout(fadeTimer.current);
  }, []);

  // กด M เพื่อเปิด/ปิดผังอาคาร (ไม่ทำงานตอนพิมพ์ในช่องข้อความ)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey) setPlanOpen((v) => !v);
      // E = เดินผ่านจุดเชื่อมที่อยู่ใกล้ (ประตู / ซุ้มทางเดิน)
      if (e.code === 'KeyE' && !e.ctrlKey && !e.metaKey && !e.altKey && nearRef.current) {
        const target = exhibitionRef.current?.rooms.find((r) => r.id === nearRef.current!.toRoomId);
        if (target) goToRoomRef.current(target);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const exhibitionRef = useRef(exhibition);
  exhibitionRef.current = exhibition;
  const goToRoomRef = useRef(goToRoom);
  goToRoomRef.current = goToRoom;

  const [cameraPose, setCameraPose] = useState({ x: 0, z: 0, yaw: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);

  const exhibitionKey = slug ?? DEFAULT_EXHIBITION;

  useEffect(() => {
    void dispatch(fetchExhibition(exhibitionKey));
  }, [exhibitionKey, dispatch]);

  // อัปเดตตำแหน่งบนมินิแมป 5 ครั้ง/วินาที — ไม่ต้องถี่เท่าเฟรมเรต
  useEffect(() => {
    if (!ready) return;
    const id = setInterval(() => {
      const cam = scene.current?.camera;
      if (cam) setCameraPose({ x: cam.position.x, z: cam.position.z, yaw: cam.rotation.y });
    }, 200);
    return () => clearInterval(id);
  }, [ready, scene]);

  useEffect(() => {
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void containerRef.current?.parentElement?.requestFullscreen();
  }, []);

  const handleJoystick = useCallback(
    (x: number, y: number) => scene.current?.controls.setTouchMove(x, y),
    [scene]
  );

  if (webglError) {
    return <LoadingScreen progress={0} error={t('errors.webgl')} />;
  }

  return (
    <div className="viewer">
      <div ref={containerRef} className="viewer-canvas" />
      {/* บรรยากาศย้อนยุค: ขอบมืดแบบฟิล์มเก่า + เม็ดฟิล์มจาง ๆ */}
      <div className="viewer-vintage" aria-hidden="true" />

      {(loading || !ready) && (
        <LoadingScreen
          progress={loadProgress}
          error={error}
          onRetry={() => void dispatch(fetchExhibition(exhibitionKey))}
        />
      )}

      {/* อยู่นอกเงื่อนไข ready: เปลี่ยนภาษาแล้วฉากสร้างใหม่ สไลด์ยังอยู่หน้าเดิม */}
      {exhibition && <SlidePresentation doorSlug={doorDeck} onClose={closeDeck} />}

      {ready && exhibition && (
        <>
          <NavigationControls
            fps={fps}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
          />
          <ZoneNavigator onGoToRoom={goToRoom} />
          <ZoneBanner />
          <ConnectionPrompt near={near} onGo={goToRoom} />
          {panelOpen ? (
            <Minimap
              onTeleport={goToRoom}
              cameraPosition={cameraPose}
              onOpenPlan={() => setPlanOpen(true)}
              onClose={() => setPanelOpen(false)}
            />
          ) : (
            <MapBubble onOpen={() => setPanelOpen(true)} />
          )}
          <ViewerToolbar
            controls={() => scene.current?.controls}
            onHome={() => {
              scene.current?.controls.resetView();
              setAutoRotate(false);
              const first = exhibition.rooms[0];
              if (first) goToRoom(first);
            }}
            autoRotate={autoRotate}
            onAutoRotate={setAutoRotate}
            planOpen={panelOpen}
            onTogglePlan={() => setPanelOpen((v) => !v)}
          />
          <ExhibitInfoPanel />
          {planOpen && (
            <FloorPlanModal
              camera={cameraPose}
              onClose={() => setPlanOpen(false)}
              onGoToRoom={goToRoom}
              onOpenExhibit={(id) => void dispatch(openExhibit(id))}
            />
          )}

          {hovered && <div className="hover-label">{hovered.title}</div>}
          {'ontouchstart' in window && <TouchJoystick onMove={handleJoystick} />}
        </>
      )}

      <div className={fading ? 'zone-fade is-on' : 'zone-fade'} aria-hidden="true" />

      {offline && <div className="offline-banner">{t('status.offline')}</div>}
    </div>
  );
}
