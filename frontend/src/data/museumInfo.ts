import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/**
 * ข้อมูลพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว (หน้า /museum)
 * ใส่เฉพาะข้อมูลที่ยืนยันได้จากโครงการ (ชื่อหน่วยงาน ที่อยู่ ช่องทางติดต่อ)
 * เวลาเปิดทำการ/ค่าเข้าชม/ประวัติโดยละเอียด — ให้ทีมวิชาการของสถาบันฯ ตรวจและเติมก่อนเผยแพร่จริง
 */
export const MUSEUM_INFO = {
  kicker: t('KING PRAJADHIPOK MUSEUM', 'KING PRAJADHIPOK MUSEUM', '拉玛七世博物馆'),
  title: t('พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว', 'King Prajadhipok Museum', '拉玛七世（巴差提帕）博物馆'),
  intro: t(
    'พิพิธภัณฑ์ของสถาบันพระปกเกล้า จัดแสดงเรื่องราวของพระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว (รัชกาลที่ 7) และสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี รวมถึงพัฒนาการของการปกครองระบอบประชาธิปไตยของไทย',
    'The museum of King Prajadhipok’s Institute presents the story of King Prajadhipok (Rama VII) and Queen Rambhai Barni, together with the development of Thailand’s democratic governance.',
    '巴差提帕学院博物馆，展示拉玛七世国王与兰芭碧王后的事迹，以及泰国民主政治的发展历程。'
  ),
  sections: [
    {
      icon: '🏛️',
      title: t('เกี่ยวกับพิพิธภัณฑ์', 'About the museum', '关于博物馆'),
      text: t(
        'พิพิธภัณฑ์เป็นแหล่งเรียนรู้ของสถาบันพระปกเกล้า เผยแพร่พระราชประวัติ พระราชกรณียกิจ และเอกสารประวัติศาสตร์ให้ประชาชนทุกวัย',
        'The museum is a learning resource of King Prajadhipok’s Institute, sharing royal biographies, royal works and historical documents with visitors of all ages.',
        '博物馆是巴差提帕学院的学习资源，向各年龄层公众介绍王室生平、事迹与历史文献。'
      ),
    },
    {
      icon: '👑',
      title: t('พระราชประวัติและพระราชกรณียกิจ', 'Royal life and works', '王室生平与事迹'),
      text: t(
        'เรียนรู้พระราชประวัติของรัชกาลที่ 7 และสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ผ่านนิทรรศการและวัตถุจัดแสดง',
        'Explore the lives of King Rama VII and Queen Rambhai Barni through exhibitions and displayed objects.',
        '通过展览与展品了解拉玛七世与兰芭碧王后的生平。'
      ),
    },
    {
      icon: '🗳️',
      title: t('ประชาธิปไตยไทย', 'Thai democracy', '泰国民主'),
      text: t(
        'เรื่องราวการเปลี่ยนแปลงการปกครองและพัฒนาการของประชาธิปไตยไทย เพื่อสร้างความเข้าใจและความตระหนักรู้ในสังคม',
        'The story of the change of governance and the development of Thai democracy, fostering understanding and awareness.',
        '泰国政体变革与民主发展的故事，增进社会的理解与认识。'
      ),
    },
    {
      icon: '🌐',
      title: t('นิทรรศการเสมือนจริง', 'Virtual exhibition', '虚拟展览'),
      text: t(
        'เข้าชมนิทรรศการแบบ 3 มิติได้ทุกที่ทุกเวลา พร้อมผู้ช่วย AI และรองรับ 3 ภาษา (ไทย อังกฤษ จีน)',
        'Visit the exhibition in 3D anytime, anywhere, with an AI guide in three languages (Thai, English, Chinese).',
        '随时随地3D参观展览，配备三语（泰、英、中）AI导览。'
      ),
    },
  ],
  services: {
    title: t('พันธกิจและแหล่งเรียนรู้ของสถาบันพระปกเกล้า', 'Mission and learning resources of the Institute', '学院的使命与学习资源'),
    lead: t(
      'ผู้นำทางความคิดและการทำงาน เพื่อเผยแพร่ พัฒนาประชาธิปไตย ธรรมาภิบาล และสันติวิธี',
      'A thought and practice leader in promoting and developing democracy, good governance and peaceful means.',
      '推广与发展民主、善治与和平方式的思想与实践引领者。'
    ),
    items: [
      { icon: '📚', text: t('งานวิจัยและหนังสือ', 'Research and publications', '研究与出版') },
      { icon: '🎓', text: t('การจัดการศึกษาอบรม', 'Education and training', '教育培训') },
      { icon: '🏛️', text: t('พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว', 'King Prajadhipok Museum', '拉玛七世博物馆') },
      { icon: '📖', text: t('ห้องสมุดสถาบันพระปกเกล้า', 'Institute library', '学院图书馆') },
    ],
    link: t('เยี่ยมชมเว็บไซต์สถาบันพระปกเกล้า', 'Visit the Institute website', '访问学院网站'),
  },
  tech: {
    kicker: t('MODERN PLATFORM', 'MODERN PLATFORM', '现代化平台'),
    title: t('แพลตฟอร์มที่ทันสมัย', 'A modern platform', '现代化平台'),
    desc: t(
      'พิพิธภัณฑ์ที่เข้าถึงได้ทุกที่ ด้วยเทคโนโลยีที่ผู้ชมใช้ได้ทันทีผ่านเว็บเบราว์เซอร์',
      'A museum you can reach anywhere, built on technology that works instantly in your web browser.',
      '随时随地可达的博物馆，技术即开即用，无需安装。'
    ),
    items: [
      { icon: '🧊', title: t('เดินชม 3 มิติ', '3D walkthrough', '3D漫游'), text: t('เดินสำรวจห้องจัดแสดงแบบ 3 มิติ ด้วยคีย์บอร์ด เมาส์ หรือจอยสติ๊กบนมือถือ', 'Explore the halls in 3D with keyboard, mouse or a touch joystick on mobile.', '用键盘、鼠标或手机触控摇杆在3D展厅中漫游。') },
      { icon: '🤖', title: t('ผู้ช่วย AI นำชม', 'AI guide', 'AI导览'), text: t('ถามตอบเกี่ยวกับนิทรรศการ โดยตอบจากฐานความรู้ของสถาบันเท่านั้น', 'Ask questions about the exhibitions; answers draw only on the Institute’s knowledge base.', '就展览提问，回答仅基于学院知识库。') },
      { icon: '🌏', title: t('3 ภาษา', 'Three languages', '三种语言'), text: t('สลับไทย อังกฤษ จีน ได้ทันทีทั้งเว็บไซต์และเนื้อหา', 'Switch between Thai, English and Chinese across the whole site.', '全站可即时切换泰、英、中三种语言。') },
      { icon: '🧭', title: t('ทัวร์นำชมและแผนผัง', 'Guided tours and floor plan', '导览路线与平面图'), text: t('ทัวร์ตามโซน แผนที่ย่อ และผังอาคารที่กดเดินไปได้', 'Zone tours, a minimap and a clickable floor plan.', '分区导览、小地图与可点击的平面图。') },
      { icon: '📱', title: t('ติดตั้งเป็นแอปได้', 'Installable app', '可安装为应用'), text: t('รองรับ PWA ติดตั้งบนหน้าจอหลักและเปิดซ้ำได้รวดเร็ว', 'PWA support: install to your home screen and reopen quickly.', '支持PWA，可添加到主屏幕并快速打开。') },
      { icon: '🔗', title: t('แชร์ด้วย QR Code', 'Share by QR code', '二维码分享'), text: t('สร้าง QR Code เพื่อเปิดนิทรรศการต่อบนอุปกรณ์อื่น', 'Generate a QR code to continue on another device.', '生成二维码，在其他设备上继续参观。') },
      { icon: '🎮', title: t('เกมและแบบสอบถาม', 'Games and survey', '游戏与问卷'), text: t('เรียนรู้ผ่านเกมจับคู่และตอบคำถาม พร้อมแบบสอบถามความพึงพอใจ', 'Learn through matching and quiz games, plus a satisfaction survey.', '通过配对与问答游戏学习，并可填写满意度问卷。') },
    ],
  },
  visit: {
    title: t('ข้อมูลการเข้าชม', 'Visitor information', '参观信息'),
    address: t('ที่อยู่', 'Address', '地址'),
    hours: t('เวลาทำการ', 'Opening hours', '开放时间'),
    hoursValue: t('กรุณาติดต่อสอบถามสถาบันพระปกเกล้า', 'Please contact King Prajadhipok’s Institute', '请联系巴差提帕学院'),
    contact: t('ติดต่อ', 'Contact', '联系方式'),
  },
  cta: t('ชมนิทรรศการเสมือนจริง', 'Visit the virtual exhibition', '参观虚拟展览'),
} as const;
