import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/** ข้อความส่วนต่าง ๆ ของหน้าแรก (เมนูบน, ห้องจัดแสดง, เกม, ท้ายหน้า) — เนื้อหาอ้างอิง TOR เท่านั้น */
export const HOME_UI = {
  brandSub: t('เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี', 'In honour of Queen Rambhai Barni', '颂扬兰芭碧王后'),
  nav: {
    home: t('หน้าแรก', 'Home', '首页'),
    viewer: t('ชมนิทรรศการ 3D', '3D exhibition', '3D展览'),
    halls: t('ห้องนิทรรศการ', 'Exhibition halls', '展厅'),
    milestones: t('วาระสำคัญ', 'Milestones', '重要时刻'),
    admin: t('สำหรับผู้ดูแลระบบ', 'Administrator', '管理员'),
    museum: t('พิพิธภัณฑ์พระปกเกล้า', 'King Prajadhipok Museum', '拉玛七世博物馆'),
    news: t('ข่าวสาร', 'News', '新闻'),
    virtual: t('นิทรรศการเสมือน', 'Virtual exhibition', '虚拟展览'),
  },
  news: {
    title: t('ข่าวสารและกิจกรรม', 'News & activities', '新闻与活动'),
    desc: t('ติดตามข่าวสารล่าสุดของพิพิธภัณฑ์และนิทรรศการ', 'Latest news from the museum and exhibitions.', '博物馆与展览的最新动态。'),
    read: t('อ่านต่อ', 'Read more', '阅读全文'),
    back: t('กลับไปหน้าข่าวสาร', 'Back to news', '返回新闻'),
    notFound: t('ไม่พบข่าวนี้', 'News item not found', '未找到该新闻'),
  },
  virtual: {
    kicker: t('VIRTUAL EXHIBITION', 'VIRTUAL EXHIBITION', '虚拟展览'),
    title: t('นิทรรศการเสมือนจริง', 'Virtual exhibition', '虚拟展览'),
    desc: t(
      'เดินชมทุกโซนต่อเนื่องแบบ 3 มิติ หรือเลือกดูตัวอย่างแต่ละโซนด้านล่าง',
      'Walk through every zone in 3D, or preview each zone below.',
      '以3D方式连续参观所有展区，或在下方浏览各展区。'
    ),
    rooms: t('ห้อง', 'rooms', '个展厅'),
    empty: t('ยังไม่มีนิทรรศการที่เปิดให้ชม', 'No exhibitions are open yet.', '暂无开放的展览。'),
    error: t('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง', 'Cannot reach the server. Please try again.', '无法连接服务器，请重试。'),
  },
  online: t('ระบบออนไลน์พร้อมใช้งาน', 'System online', '系统在线'),
  halls: {
    kicker: t('ZONES & HIGHLIGHTS', 'ZONES & HIGHLIGHTS', '展区与亮点'),
    title: t('โซนจัดแสดงและไฮไลต์', 'Exhibition zones and highlights', '展区与亮点'),
    desc: t(
      'นิทรรศการเสมือนจริง 2 ชั้น 2 นิทรรศการ 10 โซน เล่าพระราชประวัติ พระราชกรณียกิจ และพระราชจริยวัตร ของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7',
      'A two-floor virtual exhibition with two exhibitions in ten zones telling the life, royal works and conduct of Queen Rambhai Barni, Queen Consort of King Rama VII.',
      '两层虚拟展览、两个展览、十个展区，讲述拉玛七世王后兰芭碧的生平、事迹与风范。'
    ),
    total: t('ห้องจัดแสดงทั้งหมด', 'Halls in total', '展厅总数'),
    zone: t('ZONE', 'ZONE', '展区'),
    boards: t('บอร์ด', 'boards', '块展板'),
    enter: t('เข้าชมแบบ 3 มิติ', 'Enter in 3D', '3D参观'),
    all: t('ทั้งหมด', 'All', '全部'),
    more: t('ดูภาพเพิ่ม', 'Show more', '显示更多'),
    close: t('ปิด', 'Close', '关闭'),
  },
  games: {
    kicker: t('LEARN BY PLAYING', 'LEARN BY PLAYING', '寓教于乐'),
    title: t('เรียนรู้ประวัติศาสตร์ผ่านเกม', 'Learn history through games', '在游戏中学历史'),
    desc: t(
      'เปิดการ์ดจับคู่หัวข้อกับคำอธิบาย หรือตอบคำถามสั้น ๆ 8 ข้อ ทบทวนสิ่งที่ได้เรียนรู้จากนิทรรศการ',
      'Flip cards to match topics with descriptions, or answer eight short questions to review what you learned.',
      '翻牌配对主题与说明，或回答8道小问题，温习展览内容。'
    ),
    match: t('เล่นเกมจับคู่', 'Play the matching game', '玩配对游戏'),
    quiz: t('เล่นเกมตอบคำถาม', 'Play the quiz', '玩问答游戏'),
  },
  footer: {
    about: t(
      'นิทรรศการหมุนเวียนออนไลน์ เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 โดยพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว สถาบันพระปกเกล้า',
      'An online travelling exhibition in honour of Queen Rambhai Barni, Queen Consort of King Rama VII, by the King Prajadhipok Museum, King Prajadhipok’s Institute.',
      '拉玛七世博物馆（巴差提帕学院）举办的线上巡回展览，颂扬拉玛七世王后兰芭碧。'
    ),
    visitors: t('ผู้เข้าชมทั้งหมด', 'Total visitors', '累计访客'),
    exhibitions: t('นิทรรศการ', 'Exhibitions', '展览'),
    contact: t('ติดต่อ', 'Contact', '联系方式'),
    address: t(
      'สถาบันพระปกเกล้า ศูนย์ราชการเฉลิมพระเกียรติ 80 พรรษาฯ อาคารรัฐประศาสนภักดี ชั้น 5 (โซนทิศใต้) เลขที่ 120 หมู่ 3 ถนนแจ้งวัฒนะ แขวงทุ่งสองห้อง เขตหลักสี่ กรุงเทพฯ 10210',
      'King Prajadhipok’s Institute, The Government Complex Commemorating His Majesty’s 80th Birthday Anniversary, Ratthaprasasanabhakti Building, 5th floor (Southern Zone), 120 Moo 3 Chaengwattana Road, Thung Song Hong, Laksi, Bangkok 10210',
      '巴差提帕学院，曼谷拉西区通松洪街道，Chaengwattana路120号3村，政府综合大楼 Ratthaprasasanabhakti 楼5层（南区），邮编10210'
    ),
    // ข้อความนำหน้าเครดิตผู้พัฒนา — ชื่อ ThCodeCraft ต่อท้ายเสมอ (ใส่ในหน้าเว็บ)
    creditPrefix: t('ออกแบบและพัฒนาระบบโดย', 'Designed & developed by', '设计与开发：'),
    rights: t(
      'พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว สถาบันพระปกเกล้า',
      'King Prajadhipok Museum, King Prajadhipok’s Institute',
      '拉玛七世博物馆 · 巴差提帕学院'
    ),
  },
} as const;

export const KPI_CONTACT = { tel: '0-2141-9600', fax: '0-2143-8181', web: 'www.kpi.ac.th', webUrl: 'http://www.kpi.ac.th' };
