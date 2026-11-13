import { z } from 'zod';
import { db } from '../config/db';
import { logger } from '../config/logger';

/**
 * เนื้อหาส่วน "ประวัติของศาลากลางหลังเก่า" บนหน้าแรก — Admin แก้ไขได้จากหน้า Admin (3 ภาษา)
 * ค่าเริ่มต้นด้านล่างอ้างอิงเฉพาะข้อมูลที่ตรวจสอบได้จากบอร์ดนิทรรศการ "เชียงรายในกาลเวลา จากรากอดีต... สู่อนาคตที่ยั่งยืน"
 * (ข้อมูลเฉพาะตัวอาคาร เช่น ปีที่ก่อสร้าง/ผู้ออกแบบ ให้ Admin เติมจากเอกสารทางการ — ระบบไม่คาดเดาให้)
 */

const KEY = 'home.history';

const l3 = z.object({ th: z.string().max(4000), en: z.string().max(4000).default(''), zh: z.string().max(4000).default('') });
export type L3 = z.infer<typeof l3>;

export const homeHistorySchema = z.object({
  title: l3,
  intro: l3,
  highlights: z
    .array(z.object({ icon: z.string().max(8).default('🏛️'), title: l3, text: l3 }))
    .max(6),
  timeline: z.array(z.object({ year: l3, title: l3, text: l3 })).max(24),
  source: l3,
});
export type HomeHistory = z.infer<typeof homeHistorySchema>;

const t = (th: string, en: string, zh: string): L3 => ({ th, en, zh });

export const DEFAULT_HISTORY: HomeHistory = {
  title: t('ประวัติของศาลากลางหลังเก่า เชียงราย', 'History of the Old City Hall, Chiang Rai', '清莱府旧市政厅的历史'),
  intro: t(
    'ศาลากลางจังหวัดเชียงรายหลังเก่า คือศาลากลางจังหวัดเชียงรายหลังแรก และเป็นหนึ่งในสถานที่สำคัญของเมืองเชียงราย นิทรรศการเสมือนจริงนี้เล่าเรื่อง “เชียงรายในกาลเวลา จากรากอดีต... สู่อนาคตที่ยั่งยืน” ผ่านพื้นที่ของอาคาร ตั้งแต่พญามังรายสร้างเมืองเชียงราย ไปจนถึงเมืองสร้างสรรค์ด้านการออกแบบของ UNESCO',
    'The Old Chiang Rai City Hall is the first provincial hall of Chiang Rai and one of the city’s landmarks. This virtual exhibition tells the story “Chiang Rai Through Time — from its roots to a sustainable future” through the spaces of the building, from King Mangrai’s founding of Chiang Rai to today’s UNESCO Creative City of Design.',
    '清莱府旧市政厅是清莱府的第一座府政厅，也是清莱市的重要地标之一。本虚拟展览以建筑空间为舞台，讲述“时光中的清莱——从历史之根走向可持续的未来”，从孟莱王建立清莱城，一直到今天的联合国教科文组织“设计之都”。'
  ),
  highlights: [
    {
      icon: '🏛️',
      title: t('โถงซุ้มโค้งชั้นล่าง', 'Arched hall, ground floor', '底层拱廊大厅'),
      text: t(
        'นำเสนอยุคเริ่มต้นเมืองเชียงราย ตั้งแต่ชาติกำเนิดของพญามังรายจนถึงการสร้างเมืองสำคัญของล้านนา',
        'Presents the early days of Chiang Rai, from King Mangrai’s birth to the founding of Lan Na’s key cities.',
        '讲述清莱城的起源：从孟莱王的出生，到兰纳重要城市的建立。'
      ),
    },
    {
      icon: '🗡️',
      title: t('โถงบันได', 'Staircase hall', '楼梯大厅'),
      text: t(
        'นำเสนอเครื่องหมายแห่งอำนาจรัฐอย่างพระแสงราชศัสตรา และวัดสำคัญที่เป็นศูนย์รวมศรัทธาของเมืองเชียงราย',
        'Presents the symbols of state authority such as the royal sword, and the temples at the heart of Chiang Rai’s faith.',
        '展示国家权力的象征——御剑，以及清莱信仰中心的重要寺庙。'
      ),
    },
    {
      icon: '🎨',
      title: t('ห้องโถงชั้นบนใต้โครงหลังคาไม้', 'Upper hall under the timber roof', '木结构屋顶下的二楼大厅'),
      text: t(
        'นำเสนอเชียงรายในฐานะเมืองสร้างสรรค์ด้านการออกแบบ และกิจกรรมตามรอยประวัติศาสตร์สำหรับผู้มาเยือน',
        'Presents Chiang Rai as a Creative City of Design, with history-trail activities for visitors.',
        '展示作为“设计之都”的清莱，以及供游客参与的历史探访活动。'
      ),
    },
  ],
  timeline: [
    {
      year: t('พ.ศ. 1782', '1239 CE (B.E. 1782)', '公元1239年（佛历1782年）'),
      title: t('พระราชสมภพของพญามังราย', 'Birth of King Mangrai', '孟莱王诞生'),
      text: t(
        'ทรงเป็นพระราชโอรสของพญาลาวเม็ง กษัตริย์ผู้ครองหิรัญนครเงินยาง',
        'Son of King Lao Meng, ruler of Hiran Nakhon Ngoen Yang.',
        '孟莱王是兰纳前身“金城银阳”国王老孟之子。'
      ),
    },
    {
      year: t('พ.ศ. 1802', '1259 CE (B.E. 1802)', '公元1259年（佛历1802年）'),
      title: t('ขึ้นครองราชย์', 'Accession to the throne', '登基'),
      text: t(
        'ทรงขึ้นครองราชย์เป็นกษัตริย์องค์ที่ 25 แห่งราชวงศ์ลวจักราช และสถาปนา “ราชวงศ์มังราย” เพื่อเริ่มต้นยุคสมัยใหม่ของบ้านเมือง',
        'He became the 25th king of the Lawa Chakkarat dynasty and founded the “Mangrai dynasty”, opening a new era.',
        '孟莱王成为老恰克拉王朝第25位君主，并创立“孟莱王朝”，开启新的时代。'
      ),
    },
    {
      year: t('พ.ศ. 1805', '1262 CE (B.E. 1805)', '公元1262年（佛历1805年）'),
      title: t('สร้างเมืองเชียงราย', 'Founding of Chiang Rai', '建立清莱城'),
      text: t(
        'ทรงสร้างเมืองเชียงรายบนดอยทอง เป็นราชธานีแห่งใหม่แทนเมืองหิรัญนครเงินยาง',
        'He founded Chiang Rai on Doi Thong as the new capital, replacing Hiran Nakhon Ngoen Yang.',
        '孟莱王在金山上建立清莱城，作为取代“金城银阳”的新都城。'
      ),
    },
    {
      year: t('พ.ศ. 1829', '1286 CE (B.E. 1829)', '公元1286年（佛历1829年）'),
      title: t('สร้างเวียงกุมกาม', 'Founding of Wiang Kum Kam', '建立古姆甘城'),
      text: t(
        'สร้างขึ้นบริเวณลุ่มน้ำปิง เพื่อเป็นเมืองหลวงและศูนย์กลางการค้า',
        'Built in the Ping River basin as a capital and trading centre.',
        '建于宾河流域，作为都城和贸易中心。'
      ),
    },
    {
      year: t('พ.ศ. 1839', '1296 CE (B.E. 1839)', '公元1296年（佛历1839年）'),
      title: t('สถาปนาเมืองเชียงใหม่', 'Founding of Chiang Mai', '建立清迈'),
      text: t(
        'ร่วมกับพญางำเมืองและพ่อขุนรามคำแหง สถาปนา “นพบุรีศรีนครพิงค์เชียงใหม่” เป็นศูนย์กลางอาณาจักรล้านนา',
        'Together with King Ngam Muang and King Ramkhamhaeng, he founded Nopphaburi Si Nakhon Ping Chiang Mai as the centre of the Lan Na kingdom.',
        '与昂孟王和兰甘亨大帝共同建立“清迈”，成为兰纳王国的中心。'
      ),
    },
    {
      year: t('พ.ศ. 1854', '1311 CE (B.E. 1854)', '公元1311年（佛历1854年）'),
      title: t('การสวรรคต', 'Passing of King Mangrai', '孟莱王驾崩'),
      text: t(
        'สวรรคตที่เมืองเชียงใหม่ พระชนมายุ 72 พรรษา ปัจจุบันมีสถูปบรรจุพระอัฐิอยู่ที่วัดงำเมือง จังหวัดเชียงราย',
        'He died in Chiang Mai aged 72. A stupa holding his relics stands today at Wat Ngam Mueang in Chiang Rai.',
        '孟莱王在清迈驾崩，享年72岁。如今清莱昂孟寺内建有供奉其遗骨的佛塔。'
      ),
    },
    {
      year: t('พ.ศ. 2565–2566', '2022–2023 CE (B.E. 2565–2566)', '公元2022–2023年（佛历2565–2566年）'),
      title: t('เมืองสร้างสรรค์ด้านการออกแบบของ UNESCO', 'UNESCO Creative City of Design', '联合国教科文组织“设计之都”'),
      text: t(
        'พ.ศ. 2565 ผลักดันและเตรียมความพร้อม และในปี พ.ศ. 2566 (ค.ศ. 2023) เชียงรายได้รับการประกาศเป็นสมาชิกเครือข่ายเมืองสร้างสรรค์ของ UNESCO สาขาการออกแบบ',
        'Chiang Rai prepared its bid in 2022 and was announced as a member of the UNESCO Creative Cities Network in the field of Design in 2023.',
        '2022年积极筹备，2023年清莱被宣布加入联合国教科文组织创意城市网络，领域为“设计”。'
      ),
    },
  ],
  source: t(
    'ที่มา: บอร์ดนิทรรศการ “เชียงรายในกาลเวลา จากรากอดีต... สู่อนาคตที่ยั่งยืน”',
    'Source: exhibition boards “Chiang Rai Through Time — from its roots to a sustainable future”',
    '资料来源：展板《时光中的清莱——从历史之根走向可持续的未来》'
  ),
};

function parse(raw: string | null | undefined): HomeHistory | null {
  if (!raw) return null;
  try {
    const r = homeHistorySchema.safeParse(JSON.parse(raw));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** เนื้อหาที่ Admin บันทึกไว้ (ถ้าไม่มี ใช้ค่าเริ่มต้น) */
export async function getHomeHistory(): Promise<{ content: HomeHistory; custom: boolean }> {
  try {
    const row = await db('app_settings').where({ key: KEY }).first('value');
    const saved = parse(row?.value);
    if (saved) return { content: saved, custom: true };
  } catch (err) {
    logger.warn(`home history read failed: ${(err as Error).message}`);
  }
  return { content: DEFAULT_HISTORY, custom: false };
}

export async function saveHomeHistory(content: HomeHistory | null): Promise<void> {
  await db.transaction(async (trx) => {
    await trx('app_settings').where({ key: KEY }).del();
    // null = กลับไปใช้ค่าเริ่มต้น
    if (content) await trx('app_settings').insert({ key: KEY, value: JSON.stringify(content), updated_at: new Date() });
  });
}
