import { useEffect, useRef, useState } from 'react';
import { SceneManager } from '@/scenes/SceneManager';
import { useAppDispatch, useAppSelector } from '@/store';
import { openExhibit, setCurrentRoom, setLoadProgress } from '@/store/exhibitionSlice';
import { useTranslation } from 'react-i18next';
import type { Hotspot } from '@/types';
import { setSceneLang } from '@/scenes/sceneText';

interface SceneOptions {
  /** คลิกประตูในฉากเพื่อไปโซนอื่น */
  onDoorClick?: (roomId: string) => void;
  /** คลิกประตูปิดหน้าโซนเพื่อเปิดสไลด์ */
  onSlideDoorClick?: (roomId: string) => void;
  onGameClick?: (route: string) => void;
  onNearConnection?: (c: { id: string; toRoomId: string; kind: 'door' | 'portal' } | null) => void;
}

export function useScene(containerRef: React.RefObject<HTMLDivElement>, options: SceneOptions = {}) {
  const dispatch = useAppDispatch();
  const { t, i18n } = useTranslation();
  const viewRef = useRef<{ id: string; view: ReturnType<SceneManager['getView']> } | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const { exhibition, hotspots, exhibits, quality, currentFloor, wallBoards } = useAppSelector((s) => s.exhibition);

  const sceneRef = useRef<SceneManager | null>(null);
  const [ready, setReady] = useState(false);
  const [fps, setFps] = useState(60);
  const [hovered, setHovered] = useState<Hotspot | null>(null);
  const [webglError, setWebglError] = useState(false);

  // สร้าง scene เมื่อได้ข้อมูลนิทรรศการแล้ว (ครั้งเดียวต่อ exhibition)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !exhibition) return;

    // ป้าย/ข้อความบนผนังในฉากวาดตามภาษาตอนสร้าง — เปลี่ยนภาษา = ข้อมูลใหม่ (exhibition ใหม่) → สร้างฉากใหม่ แล้วคืนตำแหน่งที่ยืนอยู่
    setSceneLang(i18n.language);
    let manager: SceneManager;
    try {
      manager = new SceneManager(container, quality, {
        onProgress: (p) => dispatch(setLoadProgress(p)),
        onReady: () => setReady(true),
        onFps: setFps,
        onHotspotHover: setHovered,
        onHotspotClick: (h) => void dispatch(openExhibit(h.exhibit_id)),
        onFrameClick: (exhibitId) => void dispatch(openExhibit(exhibitId)),
        onRoomChange: (roomId) => dispatch(setCurrentRoom(roomId)),
        onDoorClick: (roomId) => optionsRef.current.onDoorClick?.(roomId),
        onSlideDoorClick: (roomId) => optionsRef.current.onSlideDoorClick?.(roomId),
        onGameClick: (route) => optionsRef.current.onGameClick?.(route),
        onNearConnection: (c) => optionsRef.current.onNearConnection?.(c),
      });
    } catch (err) {
      console.error('WebGL init failed', err);
      setWebglError(true);
      return;
    }

    sceneRef.current = manager;
    manager.start();
    builtExhibits.current = exhibits;
    const saved = viewRef.current?.id === exhibition.id ? viewRef.current.view : null;
    void manager.loadFloorPlan(exhibition.floor_plan_url, exhibition.rooms, exhibits).then(() => {
      if (saved) manager.setView(saved);
    });

    return () => {
      viewRef.current = { id: exhibition.id, view: manager.getView() };
      manager.dispose();
      sceneRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exhibition]);

  // ประตูไปโซนอื่น — สร้างใหม่เมื่อเปลี่ยนภาษา (ชื่อห้องบนป้ายเปลี่ยนตาม)
  useEffect(() => {
    if (!ready || !exhibition) return;
    sceneRef.current?.buildZoneDoors(exhibition.rooms, {
      caption: (from, to) =>
        to.floor_level > from.floor_level
          ? t('zone.upstairs', { floor: to.floor_level })
          : to.floor_level < from.floor_level
            ? t('zone.downstairs', { floor: to.floor_level })
            : t('zone.door'),
    });
  }, [ready, exhibition, t]);

  // เปลี่ยนภาษา: ข้อมูลชิ้นงานถูกดึงใหม่ตามภาษา (ภาพบอร์ดไทย/อังกฤษ/จีน) → สร้างบอร์ดในฉากใหม่ด้วยภาพภาษานั้น
  const builtExhibits = useRef(exhibits);
  useEffect(() => {
    if (!ready || !exhibition || builtExhibits.current === exhibits) return;
    builtExhibits.current = exhibits;
    sceneRef.current?.refreshExhibits(exhibits, exhibition.rooms);
  }, [ready, exhibition, exhibits]);

  // hotspot ของชั้นปัจจุบัน
  useEffect(() => {
    if (ready) sceneRef.current?.setHotspots(hotspots, currentFloor);
  }, [ready, hotspots, currentFloor]);

  useEffect(() => {
    sceneRef.current?.applyQuality(quality);
  }, [quality]);

  // ป้ายนิทรรศการบนผนัง: ปิดไว้ตามค่าเริ่มต้น ผู้ชมเปิดเองจากตั้งค่า (⚙)
  useEffect(() => {
    if (ready) sceneRef.current?.setWallBoards(wallBoards);
  }, [ready, wallBoards]);

  return { scene: sceneRef, ready, fps, hovered, webglError };
}
