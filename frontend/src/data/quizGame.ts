import type { L3Text } from '@/types';

const t = (th: string, en: string, zh: string): L3Text => ({ th, en, zh });

/**
 * เกมตอบคำถามง่าย ๆ — สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7
 * คำตอบที่ถูกเรียบเรียงจากข้อเท็จจริงใน TOR เท่านั้น (ตัวเลือกที่ผิดเป็นตัวหลอก ไม่ใช่ข้อเท็จจริง)
 * options[0] คือคำตอบที่ถูก — หน้าเกมสุ่มลำดับตัวเลือกทุกครั้ง
 */
export interface QuizQuestion {
  id: string;
  q: L3Text;
  options: [L3Text, L3Text, L3Text];
  /** เฉลยสั้น ๆ + บอกว่าเรื่องนี้ดูเพิ่มได้ที่ไหน */
  explain: L3Text;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'birth-date',
    q: t('วันครบรอบ 120 ปี แห่งวันพระราชสมภพ ตรงกับวันที่เท่าใด?', 'On what date was the 120th anniversary of her birth?', '诞辰120周年是哪一天？'),
    options: [
      t('20 ธันวาคม 2567', '20 December 2024 (B.E. 2567)', '2024年12月20日（佛历2567年）'),
      t('25 กุมภาพันธ์ 2569', '25 February 2026 (B.E. 2569)', '2026年2月25日（佛历2569年）'),
      t('13 พฤศจิกายน 2568', '13 November 2025 (B.E. 2568)', '2025年11月13日（佛历2568年）'),
    ],
    explain: t(
      'ดูเพิ่มที่หน้าแรก ส่วน “เส้นเวลาวาระสำคัญ”',
      'See more on the home page, in the “Timeline of key milestones”.',
      '详见首页“重要时间线”。'
    ),
  },
  {
    id: 'investiture-date',
    q: t('วันครบรอบ 100 ปี แห่งวันสถาปนาเป็นสมเด็จพระบรมราชินี ตรงกับวันที่เท่าใด?', 'On what date was the 100th anniversary of her investiture as Queen Consort?', '册封王后100周年是哪一天？'),
    options: [
      t('25 กุมภาพันธ์ 2569', '25 February 2026 (B.E. 2569)', '2026年2月25日（佛历2569年）'),
      t('20 ธันวาคม 2567', '20 December 2024 (B.E. 2567)', '2024年12月20日（佛历2567年）'),
      t('13 พฤศจิกายน 2568', '13 November 2025 (B.E. 2568)', '2025年11月13日（佛历2568年）'),
    ],
    explain: t(
      'ดูเพิ่มที่หน้าแรก ส่วน “เส้นเวลาวาระสำคัญ”',
      'See more on the home page, in the “Timeline of key milestones”.',
      '详见首页“重要时间线”。'
    ),
  },
  {
    id: 'unesco-org',
    q: t('องค์การใดมีมติรับรองการประกาศยกย่องพระองค์เป็นบุคคลสำคัญของโลก?', 'Which organisation adopted the resolution honouring her as a world-significant figure?', '哪个组织通过决议，褒扬她为世界重要人物？'),
    options: [
      t('องค์การยูเนสโก (UNESCO)', 'UNESCO', '联合国教科文组织（UNESCO）'),
      t('องค์การอนามัยโลก (WHO)', 'The World Health Organization (WHO)', '世界卫生组织（WHO）'),
      t('องค์การการค้าโลก (WTO)', 'The World Trade Organization (WTO)', '世界贸易组织（WTO）'),
    ],
    explain: t(
      'ยูเนสโกมีมติเมื่อวันที่ 13 พฤศจิกายน 2568 — ดูที่หน้าแรก ส่วน “เส้นเวลาวาระสำคัญ”',
      'UNESCO adopted it on 13 November 2025 — see the home page timeline.',
      '联合国教科文组织于2025年11月13日通过——见首页时间线。'
    ),
  },
  {
    id: 'unesco-topics',
    q: t('ยูเนสโกยกย่องพระราชกรณียกิจด้านใดบ้าง?', 'For which fields did UNESCO honour her royal works?', '教科文组织褒扬了她哪些方面的事迹？'),
    options: [
      t('การศึกษา การพัฒนาสังคม และความเสมอภาคทางเพศ', 'Education, social development and gender equality', '教育、社会发展与性别平等'),
      t('การทหาร การค้า และการท่องเที่ยว', 'Military, trade and tourism', '军事、贸易与旅游'),
      t('กีฬา ดนตรี และศิลปะการแสดง', 'Sports, music and performing arts', '体育、音乐与表演艺术'),
    ],
    explain: t(
      'ดูนิทรรศการ “ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ” ทั้ง 3 โซน',
      'See the “UNESCO Honours Her Royal Works” exhibition, all three zones.',
      '请参观“联合国教科文组织褒扬王后事迹”展览的三个展区。'
    ),
  },
  {
    id: 'wwii-england',
    q: t('ช่วงสงครามโลกครั้งที่สอง พระองค์ประทับอยู่ที่ประเทศใด และยังพระราชทานทุนการศึกษาแก่ผู้เยาว์ชาวไทย?', 'During the Second World War, in which country did she live while still granting scholarships to young Thai people?', '二战期间，她旅居哪个国家，并仍向泰国青年提供奖学金？'),
    options: [
      t('อังกฤษ', 'England', '英国'),
      t('ญี่ปุ่น', 'Japan', '日本'),
      t('อียิปต์', 'Egypt', '埃及'),
    ],
    explain: t(
      'ดูนิทรรศการยูเนสโก โซนที่ 1 พระราชกรณียกิจด้านการศึกษา',
      'See the UNESCO exhibition, Zone 1: royal works in education.',
      '请参观教科文组织展览第一展区：教育事迹。'
    ),
  },
  {
    id: 'ban-kaeo-ministry',
    q: t('ทรงขายสวนบ้านแก้วในราคาย่อมเยาให้กระทรวงใด เพื่อตั้งวิทยาลัยครูจันทบุรี?', 'To which ministry did she sell Suan Ban Kaeo at a modest price to establish the Chanthaburi Teachers College?', '她以低廉价格把班乔花园出售给哪个部，用于创办尖竹汶师范学院？'),
    options: [
      t('กระทรวงศึกษาธิการ', 'The Ministry of Education', '教育部'),
      t('กระทรวงกลาโหม', 'The Ministry of Defence', '国防部'),
      t('กระทรวงคมนาคม', 'The Ministry of Transport', '交通部'),
    ],
    explain: t(
      'ดูนิทรรศการยูเนสโก โซนที่ 1 พระราชกรณียกิจด้านการศึกษา',
      'See the UNESCO exhibition, Zone 1: royal works in education.',
      '请参观教科文组织展览第一展区：教育事迹。'
    ),
  },
  {
    id: 'ban-kaeo-province',
    q: t('“สวนบ้านแก้ว” ที่ทรงประทับและทำสวนทำไร่ อยู่ในจังหวัดใด?', 'In which province is “Suan Ban Kaeo”, where she lived and farmed?', '她居住并耕种的“班乔花园”位于哪个府？'),
    options: [
      t('จันทบุรี', 'Chanthaburi', '尖竹汶'),
      t('เชียงราย', 'Chiang Rai', '清莱'),
      t('ภูเก็ต', 'Phuket', '普吉'),
    ],
    explain: t(
      'ดูนิทรรศการยูเนสโก โซนที่ 2 พระราชกรณียกิจด้านการพัฒนาสังคม',
      'See the UNESCO exhibition, Zone 2: royal works in social development.',
      '请参观教科文组织展览第二展区：社会发展事迹。'
    ),
  },
  {
    id: 'return-1949',
    q: t('ในปี พ.ศ. 2492 พระองค์ทรงทำสิ่งใด?', 'What did she do in B.E. 2492 (1949)?', '佛历2492年（1949年），她做了什么？'),
    options: [
      t('เสด็จนิวัตประเทศไทย', 'Returned to Thailand', '返回泰国'),
      t('ทรงสถาปนาเป็นสมเด็จพระบรมราชินี', 'Was invested as Queen Consort', '被册封为王后'),
      t('เสด็จเยือนญี่ปุ่นเป็นครั้งแรก', 'Visited Japan for the first time', '首次访问日本'),
    ],
    explain: t(
      'ดูนิทรรศการยูเนสโก โซนที่ 2 พระราชกรณียกิจด้านการพัฒนาสังคม',
      'See the UNESCO exhibition, Zone 2: royal works in social development.',
      '请参观教科文组织展览第二展区：社会发展事迹。'
    ),
  },
  {
    id: 'visit-countries',
    q: t('ตามเนื้อหานิทรรศการ ประเทศใดต่อไปนี้ที่ทรงเสด็จเยือนเคียงข้างพระบรมราชสวามี?', 'According to the exhibition, which of these countries did she visit beside the King?', '根据展览内容，下列哪个国家是她陪伴国王出访过的？'),
    options: [
      t('ฮังการี', 'Hungary', '匈牙利'),
      t('บราซิล', 'Brazil', '巴西'),
      t('แคนาดา', 'Canada', '加拿大'),
    ],
    explain: t(
      'ดูนิทรรศการยูเนสโก โซนที่ 3 ความเสมอภาคทางเพศ (อียิปต์ ฝรั่งเศส ฮังการี ญี่ปุ่น เวียดนาม)',
      'See the UNESCO exhibition, Zone 3: gender equality (Egypt, France, Hungary, Japan, Vietnam).',
      '请参观教科文组织展览第三展区：性别平等（埃及、法国、匈牙利、日本、越南）。'
    ),
  },
  {
    id: 'visits-movement',
    q: t('การเสด็จเยือนต่างประเทศสอดประสานกับความเคลื่อนไหวเรื่องใดของโลก?', 'Her visits abroad were in step with which worldwide movement?', '她的出访与世界上的哪项运动相呼应？'),
    options: [
      t('การเรียกร้องส่งเสริมสถานภาพสตรี', 'The movement to promote the status of women', '提升女性地位的运动'),
      t('การสำรวจอวกาศ', 'Space exploration', '太空探索'),
      t('การแข่งขันกีฬาโอลิมปิก', 'The Olympic Games', '奥林匹克运动会'),
    ],
    explain: t(
      'ดูนิทรรศการยูเนสโก โซนที่ 3 ความเสมอภาคทางเพศ',
      'See the UNESCO exhibition, Zone 3: gender equality.',
      '请参观教科文组织展览第三展区：性别平等。'
    ),
  },
  {
    id: 'first-investiture',
    q: t('พิธีสถาปนาพระบรมราชินีในพระราชพิธีบรมราชาภิเษก เป็นครั้งแรกในยุคใด?', 'In which period was the first investiture of a queen consort in a coronation ceremony?', '在加冕大典中首次册封王后，发生在哪个时期？'),
    options: [
      t('รัตนโกสินทร์', 'Rattanakosin', '曼谷王朝（拉达那哥欣）'),
      t('สุโขทัย', 'Sukhothai', '素可泰'),
      t('อยุธยา', 'Ayutthaya', '大城'),
    ],
    explain: t(
      'ดูนิทรรศการ “100 ปี สถาปนาบรมราชินี” โซนที่ 3',
      'See the “100 Years of the Queen Consort’s Investiture” exhibition, Zone 3.',
      '请参观“百年王后册封”展览第三展区。'
    ),
  },
  {
    id: 'reign',
    q: t('สมเด็จพระนางเจ้ารำไพพรรณี ทรงเป็นพระบรมราชินีในรัชกาลที่เท่าใด?', 'Queen Rambhai Barni was Queen Consort in which reign?', '兰芭碧王后是第几世国王的王后？'),
    options: [
      t('รัชกาลที่ 7', 'The reign of King Rama VII', '拉玛七世'),
      t('รัชกาลที่ 6', 'The reign of King Rama VI', '拉玛六世'),
      t('รัชกาลที่ 8', 'The reign of King Rama VIII', '拉玛八世'),
    ],
    explain: t(
      'ดูที่หน้าแรกของเว็บไซต์นี้',
      'See the home page of this website.',
      '见本网站首页。'
    ),
  },
];

export const QUIZ_ROUND = 8;

/** ข้อความของหน้าเกม (3 ภาษา) */
export const QUIZ_UI = {
  title: t('เกมตอบคำถามง่าย ๆ', 'Simple Quiz', '简易问答'),
  subtitle: t(
    'ตอบคำถามเกี่ยวกับสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 ข้อละ 3 ตัวเลือก',
    'Questions about Queen Rambhai Barni, Queen Consort of King Rama VII — three choices each',
    '关于拉玛七世王后兰芭碧的问题，每题三个选项'
  ),
  score: t('คะแนน', 'Score', '得分'),
  correct: t('ถูกต้อง!', 'Correct!', '回答正确！'),
  wrong: t('ยังไม่ถูก', 'Not quite', '答错了'),
  answerIs: t('คำตอบที่ถูกคือ', 'The answer is', '正确答案是'),
  next: t('ข้อต่อไป', 'Next', '下一题'),
  finish: t('ดูผลคะแนน', 'See my score', '查看得分'),
  done: t('จบแล้ว!', 'All done!', '完成！'),
  best: t('คะแนนดีที่สุด', 'Best score', '最高分'),
  newBest: t('สถิติใหม่!', 'New best!', '新纪录！'),
  again: t('เล่นอีกครั้ง', 'Play again', '再玩一次'),
  home: t('กลับหน้าแรก', 'Back to home', '返回首页'),
  other: t('เล่นเกมจับคู่', 'Play the matching game', '玩配对游戏'),
  rank1: t('ผู้รู้ใจ — ตอบถูกเกือบทุกข้อ', 'An expert — almost every answer right', '行家——几乎全部答对'),
  rank2: t('นักเรียนรู้ — ทำได้ดีมาก', 'A keen learner — very good', '好学者——表现很好'),
  rank3: t('ผู้เริ่มต้น — ลองชมนิทรรศการแล้วกลับมาเล่นใหม่', 'A beginner — visit the exhibition and try again', '入门者——参观展览后再来试试'),
  footnote: t(
    'เนื้อหาเรียบเรียงจากข้อกำหนดขอบเขตงาน (TOR) โครงการนิทรรศการหมุนเวียน พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว',
    'Content is based on the Terms of Reference (TOR) of the travelling exhibition project, King Prajadhipok Museum',
    '内容依据拉玛七世博物馆巡回展览项目职责范围（TOR）编写'
  ),
} as const;
