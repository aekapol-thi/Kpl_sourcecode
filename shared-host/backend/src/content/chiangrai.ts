import type { Knex } from 'knex';
import { v4 as uuidv4 } from 'uuid';

type Tr = { id: string; entity_type: string; entity_id: string; language: string; field: string; value: string };
type L3 = { th: string; en: string; zh: string };

const IMG = '/images/exhibits/chiangrai';

/**
 * เวอร์ชันของเนื้อหานิทรรศการ — เพิ่มเลขนี้ทุกครั้งที่แก้ข้อความ/ภาพ/การจัดห้องในไฟล์นี้
 * แล้วอัปโหลด dist ใหม่ + Restart App ระบบจะอัปเดตข้อมูลให้เองโดยไม่ต้องติดตั้งใหม่ (ดู contentSync.ts)
 */
export const CHIANGRAI_SLUG = 'chiangrai-old-city-hall';
export const CHIANGRAI_CONTENT_VERSION = 4;

/**
 * นิทรรศการหลัก: ศาลากลางหลังเก่า จังหวัดเชียงราย
 * ภาพบอร์ดนิทรรศการ + ภาพจำลองบรรยากาศห้องจัดแสดง (mockup) อยู่ใน frontend/public/images/exhibits/chiangrai/
 * ข้อความภาษาไทยถอดจากบอร์ดจริง — ภาษาอังกฤษ/จีนแปลตามเนื้อหาเดียวกัน
 */
export async function applyChiangRaiContent(knex: Knex): Promise<void> {
  // เก็บ id นิทรรศการเดิมไว้ (ถ้ามี) — Knowledge Base ที่ผูกกับนิทรรศการนี้จะไม่หาย
  const existing = await knex('exhibitions').where({ slug: CHIANGRAI_SLUG }).first('id');
  const preserved = existing ? await snapshotCustomExhibits(knex, existing.id) : null;
  const preservedRooms = existing ? await snapshotCustomRooms(knex, existing.id) : null;
  if (existing) await removeExhibitionContent(knex, existing.id);

  const translations: Tr[] = [];
  const addTr = (entity_type: string, entity_id: string, field: string, values: L3) => {
    (['th', 'en', 'zh'] as const).forEach((language) =>
      translations.push({ id: uuidv4(), entity_type, entity_id, language, field, value: values[language] })
    );
  };

  // ---------- exhibition ----------
  const exhibitionId: string = existing?.id ?? uuidv4();
  const exTitle: L3 = {
    th: 'นิทรรศการเสมือนจริง ศาลากลางหลังเก่า จังหวัดเชียงราย',
    en: 'Old Chiang Rai City Hall Virtual Exhibition',
    zh: '清莱府旧市政厅虚拟展览',
  };
  const exDesc: L3 = {
    th: 'เชียงรายในกาลเวลา จากรากอดีต... สู่อนาคตที่ยั่งยืน — ตามรอยประวัติศาสตร์เมืองเชียงรายผ่านศาลากลางจังหวัดเชียงรายหลังแรก ตั้งแต่พญามังรายสร้างเมือง จนถึงการเป็นเมืองสร้างสรรค์ด้านการออกแบบของ UNESCO',
    en: 'Chiang Rai through time, from its roots to a sustainable future — follow the history of the city through its first provincial hall, from the founding by King Mangrai to its designation as a UNESCO Creative City of Design.',
    zh: '时光中的清莱：从历史根源走向可持续的未来——透过清莱府第一座市政厅，追溯从孟莱王建城到成为联合国教科文组织“设计之都”的城市历史。',
  };
  const exhibitionRow = {
    slug: CHIANGRAI_SLUG,
    title: exTitle.th,
    description: exDesc.th,
    floor_plan_url: '/models/floorplan.glb',
    is_published: true,
    created_at: new Date('2026-01-01T00:00:00Z'), // นิทรรศการแรกบนหน้าแรก
  };
  if (existing) {
    // คงสถานะเปิด/ปิดที่ผู้ดูแลตั้งไว้ใน Admin Portal — อัปเดตเนื้อหาไม่ทำให้นิทรรศการที่ซ่อนไว้กลับมาแสดง
    const { is_published: _keep, ...contentOnly } = exhibitionRow;
    await knex('exhibitions').where({ id: exhibitionId }).update(contentOnly);
  }
  else await knex('exhibitions').insert({ id: exhibitionId, ...exhibitionRow });
  addTr('exhibition', exhibitionId, 'title', exTitle);
  addTr('exhibition', exhibitionId, 'description', exDesc);

  // ---------- rooms ----------
  // ห้องละ 3 ชิ้น เรียงบนผนังด้านหลังตาม display_order (ดู ExhibitFrameLayer)
  const ROOM_W = 16;
  const ROOM_H = 12;
  const roomDefs = [
    {
      id: uuidv4(),
      slug: 'arched-hall',
      floor_level: 1,
      position_x: 0,
      position_z: 0,
      mockup: 'mockup-arched-hall.jpg',
      tr: {
        th: 'โถง 1 · ซุ้มโค้ง — ประวัติศาสตร์เมืองเชียงราย',
        en: 'Hall 1 · Arched Hall — History of Chiang Rai',
        zh: '第一展厅 · 拱廊大厅——清莱城市历史',
      },
    },
    {
      id: uuidv4(),
      slug: 'staircase-hall',
      floor_level: 1,
      position_x: 20,
      position_z: 0,
      mockup: 'mockup-staircase-hall.jpg',
      tr: {
        th: 'โถง 2 · บันได — เชียงรายร่วมสมัย',
        en: 'Hall 2 · Staircase Hall — Chiang Rai Today',
        zh: '第二展厅 · 楼梯大厅——当代清莱',
      },
    },
  ];

  await knex('rooms').insert(
    roomDefs.map((r, i) => ({
      id: r.id,
      exhibition_id: exhibitionId,
      slug: r.slug,
      name: r.tr.th,
      floor_level: r.floor_level,
      position_x: r.position_x,
      position_y: 0,
      position_z: r.position_z,
      size_width: ROOM_W,
      size_height: ROOM_H,
      display_order: i + 1,
      thumbnail_url: `${IMG}/${r.mockup}`,
    }))
  );
  roomDefs.forEach((room) => addTr('room', room.id, 'name', room.tr));

  // ---------- exhibits ----------
  type ExDef = { roomIdx: number; slug: string; category: string; images: string[]; title: L3; description: L3 };
  const exhibitDefs: ExDef[] = [
    // ===== โถง 1: ประวัติศาสตร์ (หลัง → ซ้าย → ขวา → หน้า) =====
    {
      roomIdx: 0,
      slug: 'mangrai-origin',
      category: 'history',
      images: ['mangrai-origin.jpg'],
      title: {
        th: 'พญามังราย: ชาติกำเนิดและการก้าวสู่ราชบัลลังก์',
        en: 'King Mangrai: Birth and Accession to the Throne',
        zh: '孟莱王：出身与登基',
      },
      description: {
        th: 'พระราชสมภพ พ.ศ. 1782 (วันอาทิตย์ แรม 9 ค่ำ เดือน 3 ปีจอ)\n\nสายพระโลหิต: ทรงเป็นพระราชโอรสของพญาลาวเม็ง (กษัตริย์ผู้ครองหิรัญนครเงินยาง) และพระนางเทพคำขยาย (หรือพระนางอั้วมิ่งจอมเมือง พระราชธิดาท้าวรุ่งแก่นชาย ผู้ครองเมืองเชียงรุ่ง)\n\nการขึ้นครองราชย์: ในปี พ.ศ. 1802 ทรงขึ้นครองราชย์เป็นกษัตริย์องค์ที่ 25 แห่งราชวงศ์ลวจักราช (หิรัญนครเงินยางเชียงลาว) และทรงสถาปนา "ราชวงศ์มังราย" ขึ้น เพื่อเริ่มต้นยุคสมัยใหม่ของบ้านเมือง',
        en: 'Born in 1239 CE (B.E. 1782), on a Sunday, the 9th waning day of the 3rd month, Year of the Dog.\n\nLineage: son of King Lao Meng, ruler of Hiran Nakhon Ngoen Yang, and Queen Thep Kham Khayai (also known as Ua Ming Chom Mueang), daughter of Thao Rung Kaen Chai, ruler of Chiang Rung.\n\nAccession: in 1259 CE (B.E. 1802) he ascended the throne as the 25th king of the Lavachakkaraj dynasty (Hiran Nakhon Ngoen Yang Chiang Lao) and founded the Mangrai dynasty, opening a new era for the land.',
        zh: '生于佛历1782年（公元1239年），狗年三月下弦初九，星期日。\n\n血统：昔兰那空银扬国王老孟之子，母亲为德康凯艾王后（又称阿明宗勐），是景洪城主陶龙坎猜之女。\n\n登基：佛历1802年（公元1259年）即位，成为拉瓦扎卡拉王朝（昔兰那空银扬清老）第25代君主，并创立“孟莱王朝”，开启新的时代。',
      },
    },
    {
      roomIdx: 0,
      slug: 'chiangrai-wiangkumkam-chiangmai',
      category: 'history',
      images: ['chiangrai-wiangkumkam-chiangmai.jpg'],
      title: {
        th: 'เชียงราย – เวียงกุมกาม – เชียงใหม่: กษัตริย์นักสร้างเมืองและการสวรรคต',
        en: 'Chiang Rai – Wiang Kum Kam – Chiang Mai: The City-Builder King',
        zh: '清莱—温公甘—清迈：建城之王与驾崩',
      },
      description: {
        th: 'พญามังรายทรงมีวิสัยทัศน์กว้างไกลในการเลือกชัยภูมิและสร้างเมืองสำคัญที่เป็นรากฐานมาจนถึงปัจจุบัน\n\n1. สร้างเมืองเชียงราย (พ.ศ. 1805) — ทรงสร้างขึ้นบนดอยทอง เพื่อเป็นราชธานีแห่งใหม่แทนเมืองหิรัญนครเงินยาง\n\n2. สร้างเวียงกุมกาม (พ.ศ. 1829) — ทรงสร้างขึ้นบริเวณลุ่มน้ำปิง (ปัจจุบันอยู่ใน อ.สารภี จ.เชียงใหม่) เพื่อเป็นเมืองหลวงและศูนย์กลางการค้า\n\n3. สร้างเมืองเชียงใหม่ (พ.ศ. 1839) — ทรงร่วมกับพญางำเมืองและพ่อขุนรามคำแหง สถาปนา "นพบุรีศรีนครพิงค์เชียงใหม่" เป็นศูนย์กลางอาณาจักรล้านนา\n\n4. การสวรรคต (พ.ศ. 1854) — ทรงสวรรคต ณ เมืองเชียงใหม่ ขณะมีพระชนมายุได้ 72 พรรษา เนื่องจากถูกอสนีบาต (ฟ้าผ่า) ตกต้องพระองค์กลางตลาดเมืองเชียงใหม่ ปัจจุบันมีสถูปบรรจุพระอัฐิอยู่ที่วัดงำเมือง จ.เชียงราย',
        en: 'King Mangrai showed great vision in choosing strategic sites and building cities that remain foundations to this day.\n\n1. Founding Chiang Rai (1262 CE) — built on Doi Thong as the new capital, replacing Hiran Nakhon Ngoen Yang.\n\n2. Building Wiang Kum Kam (1286 CE) — built in the Ping River basin (today Saraphi district, Chiang Mai) as a capital and trading centre.\n\n3. Founding Chiang Mai (1296 CE) — together with King Ngam Mueang and King Ramkhamhaeng he established "Nopphaburi Si Nakhon Ping Chiang Mai" as the centre of the Lanna kingdom.\n\n4. His death (1311 CE) — he died in Chiang Mai aged 72, struck by lightning in the middle of the city market. A stupa holding his relics stands today at Wat Ngam Mueang, Chiang Rai.',
        zh: '孟莱王目光远大，善择形胜之地，所建城市至今仍是重要根基。\n\n1. 建清莱城（佛历1805年）——建于通山之上，作为取代昔兰那空银扬的新都。\n\n2. 建温公甘城（佛历1829年）——建于滨河流域（今清迈府沙拉披县），作为都城与商贸中心。\n\n3. 建清迈城（佛历1839年）——与南勐王及兰甘亨大帝共同建立“清迈”，成为兰纳王国的中心。\n\n4. 驾崩（佛历1854年）——于清迈城中市集遭雷击驾崩，享年72岁。今清莱府昂勐寺内建有供奉其遗骨的佛塔。',
      },
    },
    {
      roomIdx: 0,
      slug: 'phra-saeng-ratchasattra',
      category: 'artifact',
      images: ['phra-saeng-ratchasattra.jpg'],
      title: {
        th: 'ความหมายและบทบาทของพระแสงราชศัสตรา',
        en: 'The Royal Sword of Authority (Phra Saeng Ratchasattra)',
        zh: '御赐权剑的意义与作用',
      },
      description: {
        th: 'พระแสงราชศัสตราในฐานะเครื่องราชศาสตราวุธที่มีความหมายเชิงสัญลักษณ์ต่ออำนาจรัฐและเมือง (ประวัติ เงื่อนไขการใช้ และพิธีกรรม ควรยึดเอกสารทางการ)\n\nความหมายเชิงสัญลักษณ์: สื่อถึงพระราชอำนาจในหัวเมือง · เชื่อมโยงพระมหากษัตริย์ รัฐ เมือง และผู้ปกครอง · ปรากฏในธรรมเนียมและพระราชพิธีสำคัญ · เป็นเครื่องหมายสำคัญของเมืองที่ได้รับพระราชทาน\n\nประวัติความเป็นมา: พระแสงราชศัสตราปรากฏในประวัติศาสตร์ของเมืองในฐานะเครื่องราชศาสตราวุธ ที่เชื่อมโยงกับการตั้งเมือง การสถาปนาอำนาจรัฐ และการปกครองหัวเมืองในแต่ละยุคสมัย\n\nเงื่อนไขการใช้: การใช้พระแสงราชศัสตรามีเงื่อนไขตามธรรมเนียมและกฎหมาย เป็นสิทธิ์เฉพาะในราชวงศ์หรือผู้ได้รับพระราชทาน ตามลำดับฐานะและโอกาสสำคัญ\n\nพิธีกรรมและธรรมเนียม: มีบทบาทในพระราชพิธีและพิธีกรรมสำคัญของรัฐ เช่น พิธีเฉลิมพระราชอำนาจ พิธีสถาปนาเมือง และพิธีรับ-ส่งพระราชศัสตรา โดยยึดตามเอกสารทางการ',
        en: 'The royal sword as a regalia weapon symbolising the authority of the state over the city (its history, conditions of use and rites should follow official records).\n\nSymbolism: royal authority over provincial cities · a link between the monarch, the state, the city and its governor · present in major customs and royal ceremonies · a mark of honour for the city that receives it.\n\nHistory: the sword appears in the city’s history as royal regalia connected with founding the city, establishing state authority and governing provincial towns in each era.\n\nConditions of use: its use is governed by custom and law — a right reserved for royalty or those granted it, according to rank and occasion.\n\nCeremonies: it plays a role in royal and state ceremonies such as the affirmation of royal authority, city-founding rites and the formal receiving and returning of the sword, following official records.',
        zh: '御赐权剑作为王室兵器，象征国家对城市的统治权（其历史、使用条件及仪式应以官方文献为准）。\n\n象征意义：代表国王对地方城市的王权 · 联结国王、国家、城市与统治者 · 出现在重要习俗与王室典礼中 · 是获赐城市的重要标志。\n\n历史沿革：御赐权剑在城市历史中作为王室兵器出现，与建城、确立国家权力及各时代的地方治理紧密相关。\n\n使用条件：依习俗与法律使用，仅限王室成员或获赐者，并按身份等级与重要场合使用。\n\n仪式与传统：在王室及国家重要典礼中发挥作用，如王权颂扬仪式、建城仪式及权剑交接仪式，均以官方文献为准。',
      },
    },
    {
      roomIdx: 0,
      slug: 'temples-city-wall',
      category: 'history',
      images: ['temples-city-wall.jpg'],
      title: {
        th: 'วัดและกำแพงเมือง: โครงสร้างศรัทธาและเมือง',
        en: 'Temples and City Walls: Structures of Faith and City',
        zh: '寺庙与城墙：信仰与城市的结构',
      },
      description: {
        th: 'ศูนย์รวมจิตวิญญาณแห่งเวียงเชียงราย\n\nวัดกลางเวียง — บูรณะสะดือเมืองเชียงราย ปรับปรุงวัดจันทโลกเดิมให้เป็นศูนย์กลางใจเมือง\n\nวัดงำเมือง — ปรับปรุงภูมิทัศน์ดอยงำเมือง และบูรณะสถูปกู่พญามังราย เพื่อแสดงกตเวทิตาคุณต่อปฐมกษัตริย์\n\nวัดเชตวัน — บูรณะวัดนอกกำแพงเมืองทิศตะวันออก รองรับกลุ่มราษฎรที่ขยายตัวอยู่นอกเวียง',
        en: 'The spiritual heart of Wiang Chiang Rai.\n\nWat Klang Wiang — restoration of the city navel pillar; the former Wat Chanthalok was renewed as the centre of the city.\n\nWat Ngam Mueang — landscaping of Doi Ngam Mueang and restoration of the stupa of King Mangrai, in gratitude to the founding king.\n\nWat Chetawan — restoration of the temple outside the eastern city wall, serving communities that grew beyond the walls.',
        zh: '清莱古城的精神中心。\n\n中城寺——修复清莱城脐柱，将原占塔洛寺改建为城市中心。\n\n昂勐寺——整治昂勐山景观，修复孟莱王灵塔，以感念开国君主之恩。\n\n切达湾寺——修复东城墙外的寺庙，服务于城外不断扩展的居民社区。',
      },
    },
    // ===== โถง 2: เชียงรายร่วมสมัย + ภาพแนวคิดการจัดแสดง =====
    {
      roomIdx: 1,
      slug: 'unesco-creative-city',
      category: 'multimedia',
      images: ['unesco-creative-city.jpg'],
      title: {
        th: 'เชียงรายกับเครือข่ายเมืองสร้างสรรค์ UNESCO',
        en: 'Chiang Rai and the UNESCO Creative Cities Network',
        zh: '清莱与联合国教科文组织创意城市网络',
      },
      description: {
        th: 'เชียงรายมีการผลักดันงานสร้างสรรค์และการออกแบบเป็นฐานการพัฒนา เพื่อยกระดับคุณภาพชีวิตของผู้คน สร้างโอกาสทางเศรษฐกิจ และอนุรักษ์อัตลักษณ์ท้องถิ่น ควบคู่กับการดูแลสิ่งแวดล้อม\n\nสถานะในเครือข่าย UNESCO: เชียงรายเป็นสมาชิกเครือข่ายเมืองสร้างสรรค์ขององค์การยูเนสโก (UNESCO Creative Cities Network: UCCN) ในสาขา "เมืองสร้างสรรค์ด้านการออกแบบ" (Design)\n\nปีที่เข้าร่วม: ได้รับการประกาศเป็นสมาชิกในปี ค.ศ. 2023 (พ.ศ. 2566)\n\nการออกแบบเพื่อเมืองและคุณภาพชีวิต: ใช้การออกแบบเพื่อรับมือความท้าทายด้านสิ่งแวดล้อม · เพิ่มคุณค่าผลิตภัณฑ์และบริการจากภาคเกษตร · ส่งเสริมเยาวชนและบุคลากรในอุตสาหกรรมการออกแบบ · สนับสนุนโครงการพื้นที่สร้างสรรค์และความร่วมมือในระดับท้องถิ่น\n\nเครือข่ายและกิจกรรม: ทำงานร่วมกับเครือข่ายทั้งในประเทศและนานาชาติ หนึ่งในกิจกรรมสำคัญคือ Chiang Rai Sustainable Design Week ที่เชื่อมโยงนักออกแบบ ชุมชน ภาครัฐ และเยาวชน\n\nเส้นเวลา: พ.ศ. 2565 ผลักดันและเตรียมความพร้อม → พ.ศ. 2566 ได้รับการประกาศเป็นสมาชิก → ปัจจุบัน ขับเคลื่อนเมืองด้วยการออกแบบอย่างต่อเนื่อง',
        en: 'Chiang Rai uses creativity and design as a foundation for development — improving quality of life, creating economic opportunities and preserving local identity while caring for the environment.\n\nUNESCO status: Chiang Rai is a member of the UNESCO Creative Cities Network (UCCN) in the field of Design.\n\nYear joined: designated in 2023 (B.E. 2566).\n\nDesign for the city and quality of life: tackling environmental challenges through design · adding value to agricultural products and services · developing young people and talent in the design industry · supporting creative spaces and local collaboration.\n\nNetworks and activities: working with partners at home and abroad; a highlight is Chiang Rai Sustainable Design Week, which connects designers, communities, government and youth.\n\nTimeline: 2022 preparation and bid → 2023 designated a member → today, continuing to drive the city through design.',
        zh: '清莱以创意与设计作为发展基础，提升人民生活质量、创造经济机会、保护地方特色，并兼顾环境保护。\n\n网络地位：清莱是联合国教科文组织创意城市网络（UCCN）“设计之都”成员。\n\n加入年份：于2023年（佛历2566年）获正式宣布入选。\n\n以设计服务城市与生活：以设计应对环境挑战 · 提升农产品与服务价值 · 培养设计产业的青年与人才 · 支持创意空间与地方合作。\n\n网络与活动：与国内外伙伴合作，其中重要活动为“清莱可持续设计周”，联结设计师、社区、政府与青年。\n\n时间线：2022年推动与筹备 → 2023年正式入选 → 至今持续以设计推动城市发展。',
      },
    },
    {
      roomIdx: 1,
      slug: 'historical-trail-passport',
      category: 'document',
      images: ['historical-trail-passport.jpg'],
      title: {
        th: 'Chiang Rai Historical Trail Passport: เชียงรายในกาลเวลา',
        en: 'Chiang Rai Historical Trail Passport',
        zh: '清莱历史足迹护照',
      },
      description: {
        th: 'สมุดสะสมตราประทับการเดินทาง "เชียงรายในกาลเวลา จากรากอดีต... สู่อนาคตที่ยั่งยืน" ชวนผู้ชมตามรอยประวัติศาสตร์เมืองเชียงรายผ่านศาลากลางจังหวัดเชียงรายหลังแรก และเส้นทาง 3 ยุคสมัยสู่การเปลี่ยนแปลงของเมือง\n\nสะสมตราประทับ 6 ยุค: 01 ยุคเริ่มต้นเมือง · 02 ยุคล้านนา · 03 ยุคราชาธิราช · 04 ยุคการเปลี่ยนแปลง · 05 ยุคพัฒนา · 06 สู่อนาคตเชียงราย\n\nมี QR Code สำหรับดูข้อมูลกิจกรรม เส้นทางท่องเที่ยว แผนที่ และข่าวสาร\n\nออกแบบไว้ 3 แบบ: แบบที่ 1 เรียบหรู สื่อถึงความสง่างามของประวัติศาสตร์เชียงราย · แบบที่ 2 เป็นทางการ ชัดเจน เหมาะกับการท่องเที่ยวเชิงประวัติศาสตร์ · แบบที่ 3 เข้าถึงเด็กได้ง่าย น่ารัก สดใส สนุกกับการเรียนรู้ประวัติศาสตร์',
        en: 'A travel stamp book — "Chiang Rai Through Time: from its roots to a sustainable future" — invites visitors to trace the city’s history through the first Chiang Rai provincial hall and a route across three eras of change.\n\nCollect six stamps: 01 Founding Era · 02 Lanna Era · 03 Royal Era · 04 Era of Change · 05 Development Era · 06 Chiang Rai’s Future.\n\nA QR code links to activities, trails, maps and news.\n\nThree designs: (1) elegant, reflecting the grandeur of Chiang Rai’s history; (2) formal and clear, for heritage tourism; (3) child-friendly — cute, bright and fun for learning history.',
        zh: '旅行印章册《时光中的清莱：从历史根源走向可持续的未来》，邀请观众透过清莱府第一座市政厅及“三个时代”路线，追寻城市变迁的历史。\n\n收集六枚印章：01 建城时代 · 02 兰纳时代 · 03 王权时代 · 04 变革时代 · 05 发展时代 · 06 走向清莱的未来。\n\n附二维码，可查看活动、旅游路线、地图与资讯。\n\n共三种设计：一、典雅风格，展现清莱历史的庄严；二、正式风格，清晰有条理，适合历史文化旅游；三、儿童友好风格，可爱明快，让学习历史更有趣。',
      },
    },
    {
      roomIdx: 1,
      slug: 'arched-hall-mockup',
      category: 'photo',
      images: ['mockup-arched-hall.jpg'],
      title: {
        th: 'ภาพแนวคิดการจัดแสดง: โถงซุ้มโค้ง',
        en: 'Exhibition Concept: The Arched Hall',
        zh: '展陈概念图：拱廊大厅',
      },
      description: {
        th: 'ภาพจำลองการจัดแสดงภายในศาลากลางหลังเก่า บริเวณโถงซุ้มโค้งชั้นล่าง ซึ่งนำเสนอเรื่องราวยุคเริ่มต้นเมืองเชียงราย ตั้งแต่ชาติกำเนิดของพญามังรายจนถึงการสร้างเมืองสำคัญของล้านนา',
        en: 'A concept rendering of the ground-floor arched hall of the old city hall, which tells the story of the founding era — from the birth of King Mangrai to the building of Lanna’s great cities.',
        zh: '旧市政厅一楼拱廊大厅的展陈效果图，讲述清莱的建城时代——从孟莱王的出生到兰纳重要城市的建立。',
      },
    },
    {
      roomIdx: 1,
      slug: 'staircase-hall-mockup',
      category: 'photo',
      images: ['mockup-staircase-hall.jpg'],
      title: {
        th: 'ภาพแนวคิดการจัดแสดง: โถงบันได',
        en: 'Exhibition Concept: The Staircase Hall',
        zh: '展陈概念图：楼梯大厅',
      },
      description: {
        th: 'ภาพจำลองการจัดแสดงบริเวณโถงบันไดของศาลากลางหลังเก่า ซึ่งนำเสนอเครื่องหมายแห่งอำนาจรัฐอย่างพระแสงราชศัสตรา และวัดสำคัญที่เป็นศูนย์รวมศรัทธาของเมืองเชียงราย',
        en: 'A concept rendering of the staircase hall of the old city hall, presenting symbols of state authority such as the royal sword, and the temples at the heart of Chiang Rai’s faith.',
        zh: '旧市政厅楼梯大厅的展陈效果图，展示御赐权剑等国家权力象征，以及作为清莱信仰中心的重要寺庙。',
      },
    },
    {
      roomIdx: 1,
      slug: 'timber-hall-mockup',
      category: 'photo',
      images: ['mockup-timber-hall.jpg'],
      title: {
        th: 'ภาพแนวคิดการจัดแสดง: ห้องใต้หลังคาไม้',
        en: 'Exhibition Concept: The Timber Hall',
        zh: '展陈概念图：木梁展厅',
      },
      description: {
        th: 'ภาพจำลองการจัดแสดงบริเวณห้องโถงชั้นบนใต้โครงหลังคาไม้ของศาลากลางหลังเก่า ซึ่งนำเสนอเชียงรายในฐานะเมืองสร้างสรรค์ด้านการออกแบบ และกิจกรรมตามรอยประวัติศาสตร์สำหรับผู้มาเยือน',
        en: 'A concept rendering of the upper-floor hall beneath the timber roof of the old city hall, presenting Chiang Rai as a creative city of design and the heritage-trail activity for visitors.',
        zh: '旧市政厅二楼木结构屋顶下展厅的展陈效果图，展示清莱作为“设计之都”的面貌，以及面向游客的历史足迹活动。',
      },
    },
  ];

  // ตำแหน่ง hotspot: สูตรเดียวกับบอร์ดตั้งพื้นใน ExhibitFrameLayer (ชิ้นที่ i อยู่ผนัง i % 4: หลัง/ซ้าย/ขวา/หน้า)
  // ฝั่งหน้าเว็บจะคำนวณตำแหน่งจริงซ้ำอีกครั้งจากขนาดภาพ — ค่านี้ใช้สำหรับ API/ระบบอื่น
  const CORNER_MARGIN = 1.4;
  const STANDEE_GAP = 1.1;
  // ทั้งโถง 1 และโถง 2 จัดแสดงครบทุกภาพเหมือนกัน — ลำดับนี้ทำให้ได้ ผนังหลัง 3 / ซ้าย 2 / ขวา 2 / หน้า 2
  // (ชิ้นที่ i ไปผนัง i % 4) : หลัง = พระแสงฯ, UNESCO, วัดและกำแพงเมือง · ซ้าย = พญามังราย, เชียงราย–เชียงใหม่
  //                          ขวา = Passport, ภาพแนวคิดห้องไม้ · หน้า = ภาพแนวคิดโถงซุ้มโค้ง, โถงบันได
  const LAYOUT = [
    'phra-saeng-ratchasattra',
    'mangrai-origin',
    'historical-trail-passport',
    'arched-hall-mockup',
    'unesco-creative-city',
    'chiangrai-wiangkumkam-chiangmai',
    'timber-hall-mockup',
    'staircase-hall-mockup',
    'temples-city-wall',
  ];
  const roomExhibits: ExDef[] = roomDefs.flatMap((_, roomIdx) =>
    LAYOUT.map((slug) => ({ ...exhibitDefs.find((d) => d.slug === slug)!, roomIdx }))
  );

  const positioned = roomExhibits.map((e) => {
    const room = roomDefs[e.roomIdx];
    const siblings = roomExhibits.filter((x) => x.roomIdx === e.roomIdx);
    const idx = siblings.indexOf(e);
    // โถงบันไดใช้ผนังขวา (ตะวันออก) เป็นที่ตั้งบันไดใหญ่ จึงวางบอร์ดเฉพาะผนังหลัง/ซ้าย/หน้า (ดู scenes/interiors.ts blockedWalls)
    const allowed = room.slug === 'staircase-hall' ? [0, 1, 3] : [0, 1, 2, 3];
    const wallIdx = allowed[idx % allowed.length];
    const onWall = siblings.filter((_, k) => allowed[k % allowed.length] === wallIdx);
    const j = onWall.indexOf(e);
    const len = wallIdx === 1 || wallIdx === 2 ? ROOM_H : ROOM_W;
    const usable = len - CORNER_MARGIN * 2;
    const slot = usable / onWall.length;
    const t = -usable / 2 + slot * (j + 0.5);
    const cx = room.position_x;
    const cz = room.position_z;
    const [x, z] = [
      [cx + t, cz - ROOM_H / 2 + STANDEE_GAP],
      [cx - ROOM_W / 2 + STANDEE_GAP, cz - t],
      [cx + ROOM_W / 2 - STANDEE_GAP, cz + t],
      [cx - t, cz + ROOM_H / 2 - STANDEE_GAP],
    ][wallIdx];
    return { ...e, id: uuidv4(), roomId: room.id, order: idx + 1, position_x: +x.toFixed(2), position_z: +z.toFixed(2) };
  });

  await knex('exhibits').insert(
    positioned.map((e) => ({
      id: e.id,
      room_id: e.roomId,
      slug: e.slug,
      title: e.title.th,
      description: e.description.th,
      category: e.category,
      image_urls: JSON.stringify(e.images.map((f) => `${IMG}/${f}`)),
      video_url: null,
      position_x: e.position_x,
      position_y: 1.6,
      position_z: e.position_z,
      display_order: e.order,
    }))
  );
  positioned.forEach((ex) => {
    addTr('exhibit', ex.id, 'title', ex.title);
    addTr('exhibit', ex.id, 'description', ex.description);
  });

  // ---------- hotspots ----------
  await knex('hotspots').insert(
    positioned.map((ex) => ({
      id: uuidv4(),
      exhibit_id: ex.id,
      position_x: ex.position_x,
      position_y: 2.85,
      position_z: ex.position_z,
      title: ex.title.th,
      description: ex.description.th.slice(0, 250),
      action_type: 'info',
      action_data: JSON.stringify({ exhibit_slug: ex.slug }),
      is_active: true,
    }))
  );

  // ---------- tour ----------
  const tourId = uuidv4();
  const tourName: L3 = {
    th: 'เชียงรายในกาลเวลา (ทัวร์ 30 นาที)',
    en: 'Chiang Rai Through Time (30-minute tour)',
    zh: '时光中的清莱（30分钟导览）',
  };
  const tourDesc: L3 = {
    th: 'เดินตามเส้นเวลาของเมืองเชียงราย ตั้งแต่พญามังรายสร้างเมือง วัดและเครื่องหมายแห่งอำนาจรัฐ จนถึงเมืองสร้างสรรค์ด้านการออกแบบของ UNESCO',
    en: 'Walk the timeline of Chiang Rai — from King Mangrai’s founding, through temples and symbols of state, to today’s UNESCO Creative City of Design.',
    zh: '沿着清莱的时间线参观——从孟莱王建城、寺庙与国家权力象征，到今日的联合国教科文组织“设计之都”。',
  };
  await knex('tour_routes').insert({
    id: tourId,
    exhibition_id: exhibitionId,
    slug: 'chiangrai-through-time',
    name: tourName.th,
    description: tourDesc.th,
    room_sequence: JSON.stringify(
      roomDefs.map((r, i) => ({
        room_id: r.id,
        exhibit_ids: positioned.filter((e) => e.roomId === r.id).map((e) => e.id),
        step: i + 1,
      }))
    ),
    duration_minutes: 30,
    difficulty: 'easy',
    is_published: true,
  });
  addTr('tour', tourId, 'name', tourName);
  addTr('tour', tourId, 'description', tourDesc);

  await knex('translations').insert(translations);

  // คืนชิ้นงานที่ Admin สร้าง/แก้ไขเองไว้ (ไม่ให้การอัปเดตเนื้อหาชุดตัวอย่างลบทิ้ง)
  if (preservedRooms) await restoreCustomRooms(knex, preservedRooms, new Map(roomDefs.map((r) => [r.slug, r.id])));
  if (preserved?.length) await restoreCustomExhibits(knex, preserved, new Map(roomDefs.map((r) => [r.slug, r.id])));
}

interface RoomSnapshot {
  /** ห้องที่ Admin สร้างเอง พร้อมชิ้นงาน หมุด และคำแปล */
  customRooms: { room: Record<string, unknown>; translations: Record<string, unknown>[]; exhibits: { row: Record<string, unknown>; translations: Record<string, unknown>[]; hotspots: Record<string, unknown>[] }[] }[];
  /** ประตูทั้งหมด (อ้างห้องด้วย slug ถ้าเป็นห้องตัวอย่าง หรือ id ถ้าเป็นห้องที่สร้างเอง) */
  doors: { from: string; to: string; wall: number; door_offset: number; sort_order: number }[];
  /** ห้องตัวอย่างที่ Admin กำหนดประตูเอง (slug) */
  seededDoorsCustom: string[];
  /** ห้องตัวอย่างที่ Admin ปิด/เปิดซุ้มโค้ง-หน้าต่างเอง */
  /** หน้าต่างที่ Admin วางเอง */
  windows: { room: string; wall: number; win_offset: number; width: number; sort_order: number }[];
  seededWindowsCustom: string[];
  seededWalls: { slug: string; show_niches: unknown; show_windows: unknown; wall_images: unknown }[];
}

async function snapshotCustomRooms(knex: Knex, exhibitionId: string): Promise<RoomSnapshot> {
  const rooms: Record<string, unknown>[] = await knex('rooms').where({ exhibition_id: exhibitionId });
  const key = (r: Record<string, unknown>) => (r.is_custom ? `id:${r.id}` : `slug:${r.slug}`);
  const keyById = new Map(rooms.map((r) => [r.id as string, key(r)]));
  const customRooms: RoomSnapshot['customRooms'] = [];
  for (const room of rooms.filter((r) => r.is_custom)) {
    const exhibits: Record<string, unknown>[] = await knex('exhibits').where({ room_id: room.id as string });
    const translations: Record<string, unknown>[] = await knex('translations').where({ entity_type: 'room', entity_id: room.id as string });
    const ex = [];
    for (const row of exhibits) {
      ex.push({
        row,
        translations: (await knex('translations').where({ entity_type: 'exhibit', entity_id: row.id as string })) as Record<string, unknown>[],
        hotspots: (await knex('hotspots').where({ exhibit_id: row.id as string })) as Record<string, unknown>[],
      });
    }
    customRooms.push({ room, translations, exhibits: ex });
  }
  const doorRows: Record<string, unknown>[] = rooms.length ? await knex('room_doors').whereIn('room_id', rooms.map((r) => r.id as string)) : [];
  const winRows: Record<string, unknown>[] = rooms.length ? await knex('room_windows').whereIn('room_id', rooms.map((r) => r.id as string)) : [];
  return {
    customRooms,
    windows: winRows
      .filter((w) => keyById.has(w.room_id as string))
      .map((w) => ({ room: keyById.get(w.room_id as string)!, wall: Number(w.wall), win_offset: Number(w.win_offset), width: Number(w.width), sort_order: Number(w.sort_order) })),
    seededWindowsCustom: rooms.filter((r) => !r.is_custom && r.windows_custom).map((r) => r.slug as string),
    doors: doorRows
      .filter((d) => keyById.has(d.room_id as string) && keyById.has(d.to_room_id as string))
      .map((d) => ({ from: keyById.get(d.room_id as string)!, to: keyById.get(d.to_room_id as string)!, wall: Number(d.wall), door_offset: Number(d.door_offset), sort_order: Number(d.sort_order) })),
    seededDoorsCustom: rooms.filter((r) => !r.is_custom && r.doors_custom).map((r) => r.slug as string),
    seededWalls: rooms
      .filter((r) => !r.is_custom && (r.show_niches !== null || r.show_windows !== null || r.wall_images != null))
      .map((r) => ({ slug: r.slug as string, show_niches: r.show_niches, show_windows: r.show_windows, wall_images: r.wall_images ?? null })),
  };
}

async function restoreCustomRooms(knex: Knex, snap: RoomSnapshot, roomIdBySlug: Map<string, string>): Promise<void> {
  for (const c of snap.customRooms) {
    await knex('rooms').insert(flat(c.room));
    if (c.translations.length) await knex('translations').insert(c.translations);
    for (const e of c.exhibits) {
      await knex('exhibits').insert(flat(e.row));
      if (e.hotspots.length) await knex('hotspots').insert(e.hotspots.map(flat));
      if (e.translations.length) await knex('translations').insert(e.translations);
    }
  }
  const customIds = new Set(snap.customRooms.map((c) => c.room.id as string));
  const resolve = (k: string) => (k.startsWith('id:') ? (customIds.has(k.slice(3)) ? k.slice(3) : undefined) : roomIdBySlug.get(k.slice(5)));
  const doors = snap.doors
    .map((d) => ({ from: resolve(d.from), to: resolve(d.to), d }))
    .filter((x) => x.from && x.to)
    .map((x) => ({ id: uuidv4(), room_id: x.from!, to_room_id: x.to!, wall: x.d.wall, door_offset: x.d.door_offset, sort_order: x.d.sort_order }));
  if (doors.length) await knex('room_doors').insert(doors);
  const winInsert = snap.windows
    .map((w) => ({ room: resolve(w.room), w }))
    .filter((x) => x.room)
    .map((x) => ({ id: uuidv4(), room_id: x.room!, wall: x.w.wall, win_offset: x.w.win_offset, width: x.w.width, sort_order: x.w.sort_order }));
  if (winInsert.length) await knex('room_windows').insert(winInsert);
  for (const slug of snap.seededWindowsCustom) {
    const id = roomIdBySlug.get(slug);
    if (id) await knex('rooms').where({ id }).update({ windows_custom: true });
  }
  for (const w of snap.seededWalls) {
    const id = roomIdBySlug.get(w.slug);
    if (id) await knex('rooms').where({ id }).update(flat({ show_niches: w.show_niches as boolean | null, show_windows: w.show_windows as boolean | null, wall_images: w.wall_images ?? null }));
  }
  for (const slug of snap.seededDoorsCustom) {
    const id = roomIdBySlug.get(slug);
    if (id) await knex('rooms').where({ id }).update({ doors_custom: true });
  }
}

/** mysql2 อ่านคอลัมน์ JSON มาเป็นอาร์เรย์/ออบเจ็กต์ — ต้องแปลงกลับเป็นข้อความก่อนบันทึก ไม่งั้น SQL ผิดรูปแบบ */
const flat = (row: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, v !== null && typeof v === 'object' && !(v instanceof Date) && !Buffer.isBuffer(v) ? JSON.stringify(v) : v])
  );

interface CustomSnapshot {
  roomSlug: string;
  exhibit: Record<string, unknown>;
  translations: Record<string, unknown>[];
  hotspots: Record<string, unknown>[];
}

/** เก็บชิ้นงานที่ is_custom = 1 (พร้อมคำแปลและหมุด) ไว้ก่อนลบเนื้อหาชุดตัวอย่าง */
async function snapshotCustomExhibits(knex: Knex, exhibitionId: string): Promise<CustomSnapshot[]> {
  const rooms: { id: string; slug: string }[] = await knex('rooms').where({ exhibition_id: exhibitionId }).select('id', 'slug');
  if (!rooms.length) return [];
  const slugOf = new Map(rooms.map((r) => [r.id, r.slug]));
  const rows: Record<string, unknown>[] = await knex('exhibits')
    .whereIn('room_id', rooms.map((r) => r.id))
    .where({ is_custom: true });
  const out: CustomSnapshot[] = [];
  for (const exhibit of rows) {
    const id = exhibit.id as string;
    const hotspots: Record<string, unknown>[] = await knex('hotspots').where({ exhibit_id: id });
    const translations: Record<string, unknown>[] = await knex('translations').where({ entity_type: 'exhibit', entity_id: id });
    out.push({ roomSlug: slugOf.get(exhibit.room_id as string) ?? '', exhibit, translations, hotspots });
  }
  return out;
}

async function restoreCustomExhibits(knex: Knex, items: CustomSnapshot[], roomIdBySlug: Map<string, string>): Promise<void> {
  for (const it of items) {
    const roomId = roomIdBySlug.get(it.roomSlug);
    if (!roomId) continue; // ห้องนี้ไม่มีในชุดใหม่แล้ว
    const e = it.exhibit;
    const clash = await knex('exhibits').where({ room_id: roomId, slug: e.slug as string }).first('id');
    if (clash) {
      // ชิ้นงานตัวอย่างที่ Admin แก้ไข — ทับค่าเดิมแต่คง id ใหม่ (ทัวร์ยังอ้างถึงถูกต้อง)
      const { id: _id, room_id: _room, slug: _slug, created_at: _c, updated_at: _u, ...fields } = e;
      await knex('exhibits').where({ id: clash.id }).update(flat(fields));
      await knex('translations').where({ entity_type: 'exhibit', entity_id: clash.id }).del();
      if (it.translations.length)
        await knex('translations').insert(it.translations.map((t) => ({ ...t, id: uuidv4(), entity_id: clash.id })));
      await knex('hotspots').where({ exhibit_id: clash.id }).update({
        title: e.title as string,
        description: ((e.description as string | null) ?? '').slice(0, 250) || null,
      });
    } else {
      await knex('exhibits').insert(flat({ ...e, room_id: roomId }));
      if (it.hotspots.length) await knex('hotspots').insert(it.hotspots.map(flat));
      if (it.translations.length) await knex('translations').insert(it.translations);
    }
  }
}

/**
 * ลบห้อง/ชิ้นงาน/hotspot/ทัวร์/คำแปลของนิทรรศการ (แต่คงแถวนิทรรศการไว้)
 * ไม่แตะผู้ใช้ Superadmin, Knowledge Base, สถิติ และประวัติแชท (แชทที่อ้างห้องเดิมจะถูกตั้งเป็น NULL อัตโนมัติ)
 */
export async function removeExhibitionContent(knex: Knex, exhibitionId: string): Promise<void> {
  const roomIds: string[] = (await knex('rooms').where({ exhibition_id: exhibitionId }).pluck('id')) as string[];
  const exhibitIds: string[] = roomIds.length
    ? ((await knex('exhibits').whereIn('room_id', roomIds).pluck('id')) as string[])
    : [];
  const hotspotIds: string[] = exhibitIds.length
    ? ((await knex('hotspots').whereIn('exhibit_id', exhibitIds).pluck('id')) as string[])
    : [];
  const tourIds: string[] = (await knex('tour_routes').where({ exhibition_id: exhibitionId }).pluck('id')) as string[];

  const entityIds = [exhibitionId, ...roomIds, ...exhibitIds, ...hotspotIds, ...tourIds];
  for (let i = 0; i < entityIds.length; i += 500) {
    await knex('translations').whereIn('entity_id', entityIds.slice(i, i + 500)).del();
  }
  await knex('tour_routes').where({ exhibition_id: exhibitionId }).del();
  if (exhibitIds.length) await knex('hotspots').whereIn('exhibit_id', exhibitIds).del();
  if (roomIds.length) await knex('exhibits').whereIn('room_id', roomIds).del();
  await knex('rooms').where({ exhibition_id: exhibitionId }).del();
}
