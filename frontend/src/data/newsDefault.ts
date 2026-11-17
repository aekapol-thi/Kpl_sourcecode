import type { L3Text } from '@/types';

export interface NewsItem {
  id: string;
  category: string;
  title: L3Text;
  summary: L3Text;
  body: L3Text;
  image_url?: string | null;
  published_at?: string | null;
}

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/**
 * ข่าวตั้งต้นที่ฝังในหน้าเว็บ — แสดงเมื่อเซิร์ฟเวอร์ยังไม่มีข่าว หรือเชื่อมต่อไม่ได้
 * (ไม่ระบุวันที่ ให้เจ้าหน้าที่เพิ่มข่าวจริงลงตาราง news)
 */
export const DEFAULT_NEWS: NewsItem[] = [
  {
    id: 'launch',
    category: 'announcement',
    title: t(
      'เปิดให้ชมนิทรรศการเสมือนจริง เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี',
      'Virtual exhibition honouring Queen Rambhai Barni now open',
      '颂扬兰芭碧王后的虚拟展览现已开放'
    ),
    summary: t(
      'ชมนิทรรศการ 2 นิทรรศการ 9 โซน บน 2 ชั้น แบบ 3 มิติ ผ่านเว็บไซต์ได้ทันที',
      'Explore two exhibitions in nine zones across two floors in 3D, right from your browser.',
      '通过浏览器即可3D参观两个展览、九个展区，分布于两层。'
    ),
    body: t(
      'นิทรรศการเสมือนจริงเล่าพระราชประวัติ พระราชกรณียกิจ และพระราชจริยวัตรของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 เข้าชมได้จากหน้า "นิทรรศการเสมือน" รองรับภาษาไทย อังกฤษ และจีน',
      'The virtual exhibition tells the life, royal works and conduct of Queen Rambhai Barni, Queen Consort of King Rama VII. Open it from the “Virtual exhibition” page, in Thai, English or Chinese.',
      '虚拟展览讲述拉玛七世王后兰芭碧的生平、事迹与风范。可在“虚拟展览”页面参观，支持泰、英、中三种语言。'
    ),
  },
];
