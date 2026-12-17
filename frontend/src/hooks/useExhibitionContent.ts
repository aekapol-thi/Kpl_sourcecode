import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { useLang } from '@/hooks/useLang';
import type { Exhibit, Room } from '@/types';
import { BASE } from '@/utils/base';

export interface ExhibitionContent {
  slug: string;
  rooms: Room[];
  exhibits: Exhibit[];
}

/**
 * เนื้อหานิทรรศการหลัก (ห้อง + ชิ้นงานทั้งหมด) สำหรับหน้าข้อมูล — โหลดใหม่เมื่อเปลี่ยนภาษา
 * โฮสต์ร่วมอาจใช้เวลาเริ่มระบบใหม่ 10–20 วินาที จึงลองซ้ำก่อนแจ้งว่าเชื่อมต่อไม่ได้
 */
export function useExhibitionContent() {
  const { lang } = useLang();
  const [data, setData] = useState<ExhibitionContent | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async (attempt: number) => {
      try {
        const list = await api.listExhibitions();
        const ex = list[0];
        if (!ex) {
          if (!cancelled) setData({ slug: '', rooms: [], exhibits: [] });
          return;
        }
        const [full, exhibits] = await Promise.all([api.getExhibition(ex.slug), api.getExhibitionExhibits(ex.id)]);
        if (cancelled) return;
        setFailed(false);
        setData({
          slug: ex.slug,
          rooms: [...(full.rooms ?? [])].sort((a, b) => a.display_order - b.display_order),
          exhibits: exhibits.filter((e) => !e.hidden_in_room).sort((a, b) => a.display_order - b.display_order),
        });
      } catch (err) {
        if (cancelled) return;
        const code = (err as { response?: { data?: { error?: { code?: string } } } })?.response?.data?.error?.code;
        if (code === 'NOT_INSTALLED') {
          window.location.assign(`${BASE}/install/`);
          return;
        }
        if (attempt < 6) timer = setTimeout(() => void load(attempt + 1), 3500);
        else setFailed(true);
      }
    };
    void load(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [lang]);

  return { data, failed };
}

/** บอร์ดหลักของห้อง (ไม่รวมภาพประกอบ) และภาพประกอบ */
/** ชิ้นงานของหัวข้อเรื่อง: ทั้งห้อง (บอร์ด + ภาพประกอบ) หรือเฉพาะที่ slug ตรง `pick` */
export function storyContent(story: { room: RegExp; pick?: RegExp }, rooms: Room[], exhibits: Exhibit[]) {
  const room = rooms.find((r) => story.room.test(r.slug));
  if (!room) return { room: undefined, boards: [] as Exhibit[], photos: [] as Exhibit[] };
  if (story.pick) return { room, boards: exhibits.filter((e) => story.pick!.test(e.slug)), photos: [] as Exhibit[] };
  return { room, ...splitRoom(exhibits, room.id) };
}

export function splitRoom(exhibits: Exhibit[], roomId: string) {
  const inRoom = exhibits.filter((e) => e.room_id === roomId);
  return {
    boards: inRoom.filter((e) => e.category !== 'photo'),
    photos: inRoom.filter((e) => e.category === 'photo'),
  };
}
