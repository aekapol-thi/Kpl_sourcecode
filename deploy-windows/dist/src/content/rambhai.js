"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RAMBHAI_SLUGS = exports.LEGACY_SLUGS = exports.EXHIBITION_SLUG = exports.RAMBHAI_CONTENT_VERSION = void 0;
exports.applyRambhaiContent = applyRambhaiContent;
exports.buildExhibitionDef = buildExhibitionDef;
exports.rambhaiImagePlan = rambhaiImagePlan;
const uuid_1 = require("uuid");
const common_1 = require("./common");
/**
 * นิทรรศการเสมือนจริง "เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7" ตาม TOR ข้อ 6
 * เป็นอาคาร 2 ชั้น เดินเป็นเส้นทางเดียวต่อเนื่อง (โถงเปิดโล่ง ไม่มีผนังกั้นระหว่างโซน):
 *
 *   ชั้น 1  แนะนำโครงการ            (Rollup "แนะนำโครงการ" + พระฉายาลักษณ์)
 *           นิทรรศการที่ 1 "100 ปี สถาปนาบรมราชินี"      3 โซน (1.1 หม่อมเจ้าหญิงรำไพพรรณี · 1.2 พระมิ่งขวัญ · 1.3 สถาปนาพระบรมราชินี)
 *   ชั้น 2  นิทรรศการที่ 2 "ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ" 3 โซน (2.1 การศึกษา · 2.2 พัฒนาสังคม · 2.3 เสมอภาคทางเพศ)
 *           สวนดอกไม้รำไพพรรณี      (ความหมายดอกไม้ 6 ชนิดที่ตั้งพระนาม)
 *           มูลนิธิและพิพิธภัณฑ์     (ส่งท้าย)
 *
 * ภาพหลักคือ "บอร์ดจริง" ขนาด 2.25 × 3 ม. (ไฟล์ไทย/อังกฤษ ในโฟลเดอร์ images/exhibits/rambhai/boards) แสดงตามสัดส่วนจริง
 * ภาษาจีนใช้ภาพบอร์ดภาษาอังกฤษ ข้อความและภาพประกอบเพิ่มเติมของแต่ละบอร์ดมาจาก "บทนิทรรศการรัศมีรำไพ (ออนไลน์)" (rambhai.data.json)
 *
 * เพิ่มเลขเวอร์ชันทุกครั้งที่แก้ไฟล์นี้หรือไฟล์ข้อมูล — contentSync จะนำเข้าใหม่ตอนเริ่มระบบ
 * (การนำเข้าใหม่จะเขียนทับชิ้นงานของนิทรรศการนี้ที่ Admin แก้ไว้)
 */
exports.RAMBHAI_CONTENT_VERSION = 15;
exports.EXHIBITION_SLUG = 'rambhai-exhibition';
/** นิทรรศการชุดเก่าที่ถูกรวมเข้ามาแล้ว — จะถูกย้ายข้อมูลอ้างอิงและลบทิ้งตอนนำเข้า (ตัวแรกที่พบจะถูกใช้ต่อ) */
exports.LEGACY_SLUGS = [
    'rambhai-kpi-exhibition',
    'rambhai-100-years-queen-consort',
    'rambhai-unesco-royal-works',
    'kpi-institute',
    'thai-democracy-rama7',
    'kpi-democracy',
];
exports.RAMBHAI_SLUGS = [exports.EXHIBITION_SLUG];
const SOURCE = require('./rambhai.data.json').exhibitions;
const ROOM_W = 10;
const ROOM_H = 10;
const PHOTO_DIR = '/images/exhibits/rambhai/photos';
const { PHOTOS } = require('./rambhai.photos');
const FLOOR_GAP = 60;
const FACE = 0.1; // ผิวด้านในของผนัง (ผนังหนา 0.2 ม.) — ต้องตรงกับ scenes/standeeLayout.ts
const STANDEE_GAP = 0.38;
const B = '/images/exhibits/rambhai/boards';
const t = (th, en, zh) => ({ th, en, zh });
// ---------------------------------------------------------------------------------------------
// ข้อความ/ภาพประกอบจากบทนิทรรศการ (docx) ที่ผูกกับบอร์ดจริงแต่ละแผ่น
const docxBoards = (exSlug, zoneSlug, boardSlugs) => {
    const ex = SOURCE.find((e) => e.slug === exSlug);
    const zone = ex?.zones.find((z) => z.slug === zoneSlug);
    const list = (zone?.boards ?? []).filter((b) => !boardSlugs || boardSlugs.includes(b.slug));
    return list;
};
/** รวมข้อความและภาพของบอร์ดบทนิทรรศการหลายแผ่นเป็นรายละเอียดของบอร์ดจริงหนึ่งแผ่น */
function fromDocx(list) {
    const description = {
        th: list.map((b) => `${b.title.th}\n${b.description.th}`.trim()).join('\n\n'),
        en: '',
        zh: '',
    };
    const photos = [...new Set(list.flatMap((b) => b.images))];
    const video = list.map((b) => b.video).find(Boolean) ?? null;
    return { description, photos, video };
}
/** บอร์ดจริง (สัดส่วน 3:4 = 2.25 × 3 ม.) — ภาพไทย/อังกฤษ + ภาพประกอบเพิ่มเติมในหน้ารายละเอียด */
function hero(n, slug, title, docx, extra = {}) {
    const { description, photos, video } = fromDocx(docx);
    const nn = String(n).padStart(2, '0');
    return {
        slug,
        category: 'history',
        title,
        description: extra.description ?? description,
        images: [`${B}/board-${nn}-th.webp`],
        imagesEn: [`${B}/board-${nn}-en.webp`],
        width: 2.25,
        video: extra.video ?? video,
        kind: 'hero',
    };
}
/** บอร์ดจากบทนิทรรศการอย่างเดียว (โซนที่ไม่มีบอร์ดจริง) */
const photoBoard = (b) => ({
    slug: b.slug,
    category: b.category || 'history',
    title: b.title,
    description: b.description,
    images: b.images,
    imagesEn: null,
    width: null,
    video: b.video ?? null,
    kind: 'photo',
});
const FLOWERS = [
    ['rhynchostylis', t('ช้างชมพูรำไพพรรณี', 'Pink Elephant ‘Rambhai Barni’ (Rhynchostylis)', '兰芭碧粉象兰')],
    ['water-lily', t('บัวควีนรำไพพรรณี', 'Bua Queen Rambhai Barni (Nymphaea)', '兰芭碧王后睡莲')],
    ['burong', t('บุหรงรำไพพรรณี', 'Burong Rambhai Barni (Dasymaschalon rambhaibarniae)', '兰芭碧蒲龙花')],
    ['paphiopedilum', t('รองเท้านารีรำไพพรรณี', 'Rong Tao Naree Rambhai Barni (Paphiopedilum)', '兰芭碧兜兰')],
    ['vanda-sri-svasti', t('แวนด้า “ศรีสวัสดิวัตน์”', 'Vanda ‘Sri-Svasti’', '万代兰“室利斯瓦斯迪”')],
    ['vanda-queen', t('แวนด้าควีนรำไพพรรณี', 'Vanda ‘Queen Rambhai Barni’', '兰芭碧王后万代兰')],
].map(([slug, title], i) => ({
    slug: `flower-${slug}`,
    category: 'other',
    title,
    description: t('พรรณไม้ที่ตั้งพระนามเพื่อเทิดพระเกียรติสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 — รายละเอียดทางพฤกษศาสตร์และความหมายอยู่บนป้ายนิทรรศการ', 'A plant named in honour of Queen Rambhai Barni, Queen Consort of King Rama VII — botanical details and meaning are shown on the panel.', '以兰芭碧王后之名命名的植物，植物学信息及寓意见展板。'),
    images: [`${B}/flower-${i + 1}-th.webp`],
    imagesEn: [`${B}/flower-${i + 1}-en.webp`],
    width: 1.3,
    video: null,
    kind: 'flower',
}));
// ---------------------------------------------------------------------------------------------
/** ประกอบนิทรรศการเดียว 9 โซน ชั้นเดียว (ไม่ต้องใช้ฐานข้อมูล — ทดสอบได้) */
function buildExhibitionDef() {
    const C = 'rambhai-100-years-queen-consort';
    const U = 'rambhai-unesco-royal-works';
    const GROUP1 = t('นิทรรศการที่ 1 · 100 ปี สถาปนาบรมราชินี', 'Exhibition 1 · 100 Years of the Queen Consort’s Investiture', '展览一 · 百年王后册封');
    const GROUP2 = t('นิทรรศการที่ 2 · ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ', 'Exhibition 2 · UNESCO Honours Her Royal Works', '展览二 · 联合国教科文组织褒扬事迹');
    const zones = [
        {
            slug: 'zone-intro',
            floor: 2,
            name: t('แนะนำโครงการ', 'Introduction', '项目介绍'),
            group: t('ยินดีต้อนรับ', 'Welcome', '欢迎'),
            thumbnail: `${B}/portrait.webp`,
            boards: [
                {
                    slug: 'intro-portrait',
                    category: 'history',
                    title: t('พระฉายาลักษณ์ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7', 'Portrait of Queen Rambhai Barni, Queen Consort of King Rama VII', '拉玛七世王后兰芭碧肖像'),
                    description: t('พระฉายาลักษณ์สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 — นิทรรศการนี้จัดขึ้นเพื่อเทิดพระเกียรติในโอกาสครบ 120 ปีแห่งวันพระราชสมภพ (20 ธันวาคม 2567) และครบ 100 ปีแห่งวันสถาปนาพระองค์เป็นสมเด็จพระบรมราชินี (25 กุมภาพันธ์ 2569)', 'Portrait of Queen Rambhai Barni — this exhibition honours the 120th anniversary of her birth (20 December 2024) and the 100th anniversary of her investiture as Queen Consort (25 February 2026).', '兰芭碧王后肖像——本展览纪念王后诞辰120周年（2024年12月20日）及册封王后100周年（2026年2月25日）。'),
                    images: [`${B}/portrait.webp`],
                    imagesEn: null,
                    width: 0.9,
                    video: null,
                    kind: 'portrait',
                    wall: 0,
                    offset: -3.6,
                },
                {
                    slug: 'intro-project',
                    category: 'document',
                    title: t('แนะนำโครงการ', 'About the Project', '项目介绍'),
                    description: t('โครงการนิทรรศการหมุนเวียน “เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7” โดยพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว สถาบันพระปกเกล้า เผยแพร่พระราชประวัติ พระราชกรณียกิจ และพระราชจริยวัตร ในโอกาสที่องค์การยูเนสโกประกาศยกย่องเป็นบุคคลสำคัญของโลก ปี 2569–2570 ผ่านนิทรรศการ 2 หัวข้อ: “100 ปี สถาปนาบรมราชินี” และ “ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ”', 'The travelling exhibition “In Honour of Queen Rambhai Barni, Queen Consort of King Rama VII” by the King Prajadhipok Museum, King Prajadhipok’s Institute, shares her life, royal works and conduct in the year UNESCO honours her as a person of world significance (2026–2027), through two exhibitions: “100 Years of the Queen Consort’s Investiture” and “UNESCO Honours Her Royal Works”.', '拉玛七世博物馆（巴差提帕学院）巡回展览“颂扬拉玛七世王后兰芭碧”，在联合国教科文组织褒扬其为世界重要人物（2026–2027）之际，通过“百年王后册封”与“联合国教科文组织褒扬事迹”两个展览介绍王后的生平与事迹。'),
                    images: [`${B}/rollup.webp`],
                    imagesEn: null,
                    width: 0.8,
                    video: null,
                    kind: 'rollup',
                    wall: 0,
                    offset: 3.6,
                },
            ],
        },
        {
            slug: 'zone-1-1-mom-chao-rambhai',
            floor: 2,
            name: t('1.1 · หม่อมเจ้าหญิงรำไพพรรณี', '1.1 · Princess Rambhai Barni', '1.1 · 兰芭碧公主殿下'),
            group: GROUP1,
            thumbnail: `${PHOTO_DIR}/c1-01.webp`,
            boards: [hero(1, 'board-01', t('หม่อมเจ้าหญิงรำไพพรรณี สวัสดิวัตน์', 'Her Serene Highness Princess Rambhai Barni Svastivatana', '兰芭碧·斯瓦斯迪瓦塔纳公主殿下'), docxBoards(C, 'zone-1-mom-chao-rambhai'))],
        },
        {
            slug: 'zone-1-2-royal-wedding',
            floor: 2,
            name: t('1.2 · พระมิ่งขวัญ', '1.2 · The Cherished Consort', '1.2 · 王室珍爱'),
            group: GROUP1,
            thumbnail: `${PHOTO_DIR}/c1-13.webp`,
            boards: [],
        },
        {
            slug: 'zone-1-3-investiture',
            floor: 2,
            name: t('1.3 · สถาปนาพระบรมราชินีและเสด็จฯ ต่างแดน', '1.3 · The Investiture and Journeys Abroad', '1.3 · 册封王后与海外之行'),
            group: GROUP1,
            thumbnail: `${PHOTO_DIR}/c1-21.webp`,
            boards: [
                hero(2, 'board-02', t('สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี', 'Queen Rambhai Barni', '兰芭碧王后'), docxBoards(C, 'zone-3-queen-investiture', ['s31-investiture'])),
                hero(3, 'board-03', t('เสด็จฯ เคียงคู่พระบารมี ณ ต่างแดน', 'Beside the King Abroad', '陪伴国王远赴海外'), docxBoards(C, 'zone-3-queen-investiture', ['s32a-singapore-java-bali', 's32b-indochina', 's32c-usa-canada-japan', 's32d-europe'])),
            ],
        },
        {
            slug: 'zone-1-4-queen-rama-vii',
            floor: 1,
            name: t('1.4 · พระบรมราชินีในรัชกาลที่ 7', '1.4 · Queen Consort of King Rama VII', '1.4 · 拉玛七世王后'),
            group: GROUP1,
            thumbnail: `${PHOTO_DIR}/c1-40.webp`,
            boards: [
                hero(4, 'board-04', t('สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7', 'Queen Rambhai Barni, Queen Consort of King Rama VII', '拉玛七世王后兰芭碧'), docxBoards(C, 'zone-4-queen-of-rama-vii')),
            ],
        },
        {
            slug: 'zone-2-1-education',
            floor: 2,
            name: t('2.1 · ยูเนสโกประกาศยกย่อง · พระราชกรณียกิจด้านการศึกษา', '2.1 · UNESCO’s Proclamation · Royal Works in Education', '2.1 · 教科文组织褒扬 · 教育事迹'),
            group: GROUP2,
            thumbnail: `${PHOTO_DIR}/c2-05.webp`,
            boards: [
                hero(5, 'board-05', t('ยูเนสโกประกาศยกย่อง สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7', 'UNESCO Honours Queen Rambhai Barni', '联合国教科文组织褒扬兰芭碧王后'), docxBoards(U, 'zone-1-unesco-proclamation')),
                hero(6, 'board-06', t('พระราชกรณียกิจด้านการศึกษา', 'Royal Works in Education', '教育事迹'), docxBoards(U, 'zone-2-education')),
            ],
        },
        {
            slug: 'zone-2-2-social-development',
            floor: 2,
            name: t('2.2 · พระราชกรณียกิจด้านการพัฒนาสังคม', '2.2 · Royal Works in Social Development', '2.2 · 社会发展事迹'),
            group: GROUP2,
            thumbnail: `${PHOTO_DIR}/c2-13.webp`,
            boards: [hero(7, 'board-07', t('พระราชกรณียกิจด้านการพัฒนาสังคม', 'Royal Works in Social Development', '社会发展事迹'), docxBoards(U, 'zone-3-social-development'))],
        },
        {
            slug: 'zone-2-3-gender-equality',
            floor: 2,
            name: t('2.3 · พระราชกรณียกิจด้านสนับสนุนความเสมอภาคทางเพศ', '2.3 · Royal Works Supporting Gender Equality', '2.3 · 促进性别平等事迹'),
            group: GROUP2,
            thumbnail: `${PHOTO_DIR}/c2-16.webp`,
            boards: [hero(8, 'board-08', t('พระราชกรณียกิจด้านสนับสนุนความเสมอภาคทางเพศ', 'Royal Works Supporting Gender Equality', '促进性别平等事迹'), docxBoards(U, 'zone-4-gender-equality'))],
        },
        {
            slug: 'zone-garden',
            floor: 2,
            name: t('สวนดอกไม้รำไพพรรณี', 'The Rambhai Barni Flower Garden', '兰芭碧花园'),
            group: t('ความหมายดอกไม้ที่ตั้งพระนาม', 'Flowers named in her honour', '以王后之名命名的花'),
            thumbnail: `${B}/flower-2-th.webp`,
            boards: FLOWERS,
        },
        {
            slug: 'zone-closing',
            floor: 2,
            name: t('มูลนิธิและพิพิธภัณฑ์', 'Foundation and Museum', '基金会与博物馆'),
            group: t('ส่งท้าย', 'Closing', '尾声'),
            thumbnail: `${B}/board-10-th.webp`,
            boards: [
                hero(9, 'board-09', t('มูลนิธิ ประดิษฐ์-รำไพพรรณี', 'Pradit–Rambhai Barni Foundation', '巴迪·兰芭碧基金会'), []),
                hero(10, 'board-10', t('พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว', 'King Prajadhipok Museum', '拉玛七世博物馆'), []),
            ],
        },
    ];
    // ชั้น 1 = แนะนำ + นิทรรศการที่ 1 (5 โซน) · ชั้น 2 = นิทรรศการที่ 2 + สวนดอกไม้ + ส่งท้าย (5 โซน) — ผังตัว L เหมือนกัน
    const FLOOR1 = ['zone-intro', 'zone-1-1-mom-chao-rambhai', 'zone-1-2-royal-wedding', 'zone-1-3-investiture', 'zone-1-4-queen-rama-vii'];
    for (const z of zones) {
        z.floor = FLOOR1.includes(z.slug) ? 1 : 2;
        z.photos = PHOTOS.filter((p) => p.room === z.slug);
    }
    // กำหนดตำแหน่งบนผนังของทุกบอร์ดที่ยังไม่ระบุ: ผนังหลัง (0) เรียงเท่า ๆ กัน (บอร์ดใหญ่ 2.25 ม. เว้นช่องไฟให้โปร่ง)
    for (const z of zones) {
        const wide = z.boards.filter((b) => b.wall === undefined);
        if (z.slug === 'zone-garden') {
            // ป้ายดอกไม้ 6 ป้าย: ผนังหลัง 3 + ผนังขวา 3 ล้อมเกาะกลางสวน
            const spots = [[0, -3.2], [0, 0], [0, 3.2], [2, -3.2], [2, 0], [2, 3.2]];
            wide.forEach((b, i) => { b.wall = spots[i][0]; b.offset = spots[i][1]; });
            continue;
        }
        const gap = z.boards.some((b) => b.kind === 'hero') ? 5.0 : 4.5;
        wide.forEach((b, i) => { b.wall = 0; b.offset = (i - (wide.length - 1) / 2) * gap; });
    }
    const n = zones.length;
    const boardCount = zones.reduce((s, z) => s + z.boards.length, 0);
    const idx = (slug) => zones.findIndex((z) => z.slug === slug);
    const tours = [
        {
            slug: 'rambhai-full-tour',
            name: t(`ทัวร์ทั้งนิทรรศการ (${n} โซน)`, `Full exhibition tour (${n} zones)`, `完整展览导览（${n}个展区）`),
            description: t('เดินชมตั้งแต่การแนะนำโครงการ นิทรรศการที่ 1 และ 2 ไปจนถึงสวนดอกไม้รำไพพรรณี มูลนิธิและพิพิธภัณฑ์', 'From the introduction through Exhibitions 1 and 2 to the Rambhai Barni Flower Garden, the Foundation and the Museum.', '从项目介绍、展览一与展览二，到兰芭碧花园、基金会与博物馆。'),
            zoneIndexes: zones.map((_, k) => k),
            minutes: 30,
        },
        {
            slug: 'rambhai-100-years-tour',
            name: t('นิทรรศการที่ 1 · 100 ปี สถาปนาบรมราชินี (4 โซน)', 'Exhibition 1 · 100 Years of the Queen Consort’s Investiture (4 zones)', '展览一 · 百年王后册封（4个展区）'),
            description: t('เดินตามพระราชประวัติ ตั้งแต่ทรงพระเยาว์ วันอภิเษกสมรส จนถึงพิธีสถาปนาพระบรมราชินี', 'Follow her story from childhood and the royal wedding to the investiture as Queen Consort.', '跟随王后的生平：从童年、王室婚礼到册封王后。'),
            zoneIndexes: [idx('zone-1-1-mom-chao-rambhai'), idx('zone-1-2-royal-wedding'), idx('zone-1-3-investiture'), idx('zone-1-4-queen-rama-vii')],
            minutes: 15,
        },
        {
            slug: 'rambhai-unesco-tour',
            name: t('นิทรรศการที่ 2 · ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ (3 โซน)', 'Exhibition 2 · UNESCO Honours Her Royal Works (3 zones)', '展览二 · 联合国教科文组织褒扬事迹（3个展区）'),
            description: t('พระราชกรณียกิจด้านการศึกษา การพัฒนาสังคม และความเสมอภาคทางเพศ ที่ยูเนสโกประกาศยกย่อง', 'The royal works in education, social development and gender equality honoured by UNESCO.', '联合国教科文组织褒扬的教育、社会发展与性别平等方面的事迹。'),
            zoneIndexes: [idx('zone-2-1-education'), idx('zone-2-2-social-development'), idx('zone-2-3-gender-equality')],
            minutes: 15,
        },
    ];
    return {
        slug: exports.EXHIBITION_SLUG,
        createdAt: '2025-12-30T00:00:00Z',
        title: t('นิทรรศการเสมือนจริง เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7', 'Virtual Exhibition in Honour of Queen Rambhai Barni, Queen Consort of King Rama VII', '颂扬拉玛七世王后兰芭碧虚拟展览'),
        description: t(`นิทรรศการเสมือนจริง 2 ชั้น ${n} โซน ${boardCount} ชิ้นงาน เล่าพระราชประวัติ พระราชกรณียกิจ และพระราชจริยวัตร ผ่าน 2 นิทรรศการ “100 ปี สถาปนาบรมราชินี” และ “ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ” พร้อมสวนดอกไม้รำไพพรรณี`, `A two-floor virtual exhibition (${n} zones, ${boardCount} exhibits) telling her life, royal works and conduct through “100 Years of the Queen Consort’s Investiture” and “UNESCO Honours Her Royal Works”, with the Rambhai Barni Flower Garden.`, `两层虚拟展览（${n}个展区、${boardCount}件展品），通过“百年王后册封”与“联合国教科文组织褒扬事迹”两个展览，讲述王后的生平、事迹与风范，并设兰芭碧花园。`),
        zones,
        tours,
    };
}
exports.buildExhibitionDef = buildExhibitionDef;
// ---------------------------------------------------------------------------------------------
/**
 * ผังอาคารรูปตัว L เหมือนกันทั้ง 2 ชั้น: กริด 3 คอลัมน์ × 2 แถว ตัดช่องล่างซ้ายออก = 5 ห้องต่อชั้น (ห้องละ 10 × 10 ม.)
 *   แถว 0 = คอลัมน์ 0-1-2 · แถว 1 = คอลัมน์ 1-2 → รวม 54 × 36 ม. (3:2)
 * ชั้น 1 เดินจากมุมบนซ้าย → … → มุมบนขวา (บันไดอยู่ห้องมุมบนขวา)
 * ชั้น 2 เริ่มที่มุมบนขวา (ตำแหน่งเดียวกับบันได) เดินย้อนเส้นทางเดิมจบที่มุมบนซ้าย
 * ห้องวางชิดกัน ไม่สร้างผนังระหว่างโซน (ผนังจริงมีเฉพาะขอบนอกของรูป L)
 */
const FLOOR_SLOTS = {
    1: [{ c: 0, r: 0 }, { c: 1, r: 0 }, { c: 1, r: 1 }, { c: 2, r: 1 }, { c: 2, r: 0 }],
    2: [{ c: 2, r: 0 }, { c: 2, r: 1 }, { c: 1, r: 1 }, { c: 1, r: 0 }, { c: 0, r: 0 }],
};
/** ตำแหน่งกึ่งกลางห้องและขนาดของโซนลำดับที่ k ภายในชั้น */
function roomPosition(floor, k) {
    const s = FLOOR_SLOTS[floor]?.[k] ?? { c: k % 3, r: Math.floor(k / 3) };
    return { x: s.c * ROOM_W, z: (floor - 1) * FLOOR_GAP + s.r * ROOM_H, w: ROOM_W, h: ROOM_H };
}
/** ตำแหน่งห้องทั้งหมด (ยังไม่มี id) พร้อมตำแหน่งบอร์ด/ภาพทุกชิ้น — ลำดับตามการเดินชม */
function layoutRooms(def) {
    const perFloor = {};
    const laid = def.zones.map((z, i) => {
        const k = perFloor[z.floor] ?? 0;
        perFloor[z.floor] = k + 1;
        return { zone: z, floor: z.floor, ...roomPosition(z.floor, k), order: i + 1 };
    });
    placeAll(laid);
    return laid;
}
/** จุดยืนของบอร์ดบนผนัง (พิกัดโลก) — สูตรเดียวกับ scenes/standeeLayout.ts (wallBasis + wallPoint) */
function wallPoint(room, wall, t) {
    const hw = room.w / 2;
    const hd = room.h / 2;
    const g = FACE + STANDEE_GAP;
    return [
        [room.x + t, room.z - hd + g],
        [room.x - hw + g, room.z - t],
        [room.x + hw - g, room.z + t],
        [room.x - t, room.z + hd - g],
    ][wall];
}
// ผนัง: 0 หลัง(เหนือ) · 1 ซ้าย(ตะวันตก) · 2 ขวา(ตะวันออก) · 3 หน้า(ใต้) — แกนยาวของผนัง (ax, az) และทิศออกนอกห้อง (dx, dz)
const WALL_AXIS = [{ ax: 1, az: 0, dx: 0, dz: -1 }, { ax: 0, az: -1, dx: -1, dz: 0 }, { ax: 0, az: 1, dx: 1, dz: 0 }, { ax: -1, az: 0, dx: 0, dz: 1 }];
/** เส้นผนัง → (key ของเส้นในพิกัดโลก, พิกัดตามแนวเส้น u) — ใช้ตรวจว่าสองห้องข้างเคียงใช้เส้นเดียวกันอยู่ */
function lineOf(room, wall, t) {
    const a = WALL_AXIS[wall];
    const lx = room.x + a.dx * (room.w / 2);
    const lz = room.z + a.dz * (room.h / 2);
    return wall === 0 || wall === 3 ? { key: `H${lz}`, u: room.x + a.ax * t } : { key: `V${lx}`, u: room.z + a.az * t };
}
const hasNeighbour = (laid, room, wall) => {
    const a = WALL_AXIS[wall];
    return laid.some((o) => o !== room && o.floor === room.floor && Math.abs(o.x - (room.x + a.dx * ROOM_W)) < 0.5 && Math.abs(o.z - (room.z + a.dz * ROOM_H)) < 0.5);
};
const GAP_WALL = 0.4; // ช่องไฟระหว่างภาพแขวนผนัง
const GAP_STANDEE = 1.15; // ช่องไฟระหว่างภาพตั้งพื้นบนเส้นที่ติดห้องข้างเคียง (ต้องเดินผ่านได้)
const CORNER = 1.9;
const PHOTO_HEIGHTS = [1.35, 1.15, 1.0, 0.88, 0.76, 0.66, 0.58]; // ลองจากใหญ่ไปเล็กจนวางครบ
const PHOTO_H = 1.35; // ความสูงภาพมาตรฐาน (ม.)
const PHOTO_Y = 1.75; // ความสูงกึ่งกลางภาพแขวนผนัง (ม.)
/** ความกว้างกรอบของภาพตามสัดส่วนจริง (ภาพต้นฉบับความละเอียดต่ำถูกจำกัดขนาด) */
function photoWidth(p, h = PHOTO_H) {
    const aspect = p.w / p.h;
    const w = Math.min(2.1, Math.max(0.55, h * aspect));
    return p.low ? Math.min(w, 1.0) : +w.toFixed(2);
}
/**
 * วางบอร์ดหลัก (ผนังหลังตามที่ระบุ) และภาพประกอบทุกภาพของทุกห้อง
 *  - ภาพวางบนผนังจริงก่อน (กรอบทองแขวนติดผนัง) ถ้าไม่พอวางเป็นภาพตั้งพื้นบนเส้นที่ติดห้องข้างเคียงเว้นช่องให้เดินผ่าน
 *  - หลบบอร์ดหลัก ประตูขึ้น-ลงชั้น และมุมห้อง; เส้นที่สองห้องใช้ร่วมกันจะถูกจองไว้ไม่ให้ภาพทับกัน
 */
function placeAll(laid) {
    const occupied = new Map(); // key → [[u0, u1], ...]
    const taken = (key) => (occupied.get(key) ?? occupied.set(key, []).get(key));
    // 1) บอร์ดที่ระบุตำแหน่งแล้ว (ผนัง + ระยะ) และประตู
    for (const r of laid) {
        r.items = r.zone.boards.map((b) => ({ ...b }));
        for (const b of r.items) {
            if (b.wall === undefined) continue;
            const { key, u } = lineOf(r, b.wall, b.offset);
            taken(key).push([u - (b.width ?? 1.6) / 2 - 0.6, u + (b.width ?? 1.6) / 2 + 0.6]);
        }
    }
    const doors = layoutDoors(laid);
    for (const d of doors) {
        const r = laid[d.from];
        const { key, u } = lineOf(r, d.wall, d.offset);
        taken(key).push([u - 1.5, u + 1.5]);
    }
    // ช่องทางเดินกลางแนวพุ่มดอกไม้กั้นระหว่างโซน (กว้าง 3.2 ม. — ดู scenes/zoneHedges.ts): ไม่วางภาพทับ เว้นขอบอีกข้างละ 0.5 ม.
    for (const r of laid) {
        for (const wall of [0, 1, 2, 3]) {
            if (!hasNeighbour(laid, r, wall))
                continue;
            const { key, u } = lineOf(r, wall, 0);
            taken(key).push([u - 2.1, u + 2.1]);
        }
    }
    // 2) ภาพประกอบ — ลองขนาดภาพจากใหญ่ไปเล็กจนวางครบทุกภาพในห้องนั้น
    const cloneTaken = () => new Map([...occupied].map(([k, v]) => [k, v.map((x) => [...x])]));
    for (const r of laid) {
        const photos = r.zone.photos ?? [];
        if (!photos.length) continue;
        let best = null;
        for (const ph of PHOTO_HEIGHTS) {
            const trial = placePhotos(laid, r, photos, ph, cloneTaken());
            if (!best || trial.unplaced.length < best.unplaced.length) best = trial;
            if (!trial.unplaced.length) break;
        }
        r.items.push(...best.items);
        for (const [k, v] of best.taken) occupied.set(k, v);
        if (best.unplaced.length) r.unplaced = best.unplaced;
    }
    // ห้องที่เล็กจนวางภาพไม่หมด: ภาพที่เหลือไปแขวนในห้องข้างเคียงบนชั้นเดียวกัน (โถงเปิดโล่ง เดินต่อเนื่องถึงกัน)
    for (const r of laid) {
        if (!r.unplaced?.length) continue;
        const all = new Map((r.zone.photos ?? []).map((p) => [p.id, p]));
        let left = r.unplaced.map((id) => all.get(id));
        const idx = laid.indexOf(r);
        const hosts = laid
            .map((h, i) => ({ h, d: Math.abs(i - idx) }))
            .filter(({ h }) => h !== r && h.floor === r.floor)
            .sort((a, b) => a.d - b.d)
            .map(({ h }) => h);
        for (const host of hosts) {
            if (!left.length) break;
            let best = null;
            for (const ph of PHOTO_HEIGHTS) {
                const trial = placePhotos(laid, host, left, ph, cloneTaken());
                if (!best || trial.unplaced.length < best.unplaced.length) best = trial;
                if (!trial.unplaced.length) break;
            }
            if (best.items.length) {
                host.items.push(...best.items);
                for (const [k, v] of best.taken) occupied.set(k, v);
                const placed = new Set(best.items.map((x) => x.slug.replace('photo-', '')));
                left = left.filter((p) => !placed.has(p.id));
            }
        }
        r.unplaced = left.length ? left.map((p) => p.id) : undefined;
    }
}
/** วางภาพของห้องหนึ่งที่ความสูงภาพ ph — คืนรายการที่วางได้ รายการที่วางไม่ลง และช่วงที่ถูกจองใหม่ */
function placePhotos(laid, r, photos, ph, occupied) {
    const taken = (key) => (occupied.get(key) ?? occupied.set(key, []).get(key));
    const items = [];
    let rest = photos.map((p) => ({ p, w: photoWidth(p, ph) }));
    // ห้องต้อนรับ: ผนังหลัง (0) สงวนไว้ให้ป้ายพระนามและลายพระหัตถ์ทองนูน ไม่แขวนภาพ
    const lines = [1, 2, 3, 0]
        .filter((wall) => !(wall === 0 && r.zone.slug === 'zone-intro'))
        .map((wall) => ({ wall, real: !hasNeighbour(laid, r, wall) }))
        .sort((a, b) => Number(b.real) - Number(a.real));
    for (const { wall, real } of lines) {
        if (!rest.length) break;
        const len = wall === 0 || wall === 3 ? r.w : r.h;
        const gap = real ? GAP_WALL : GAP_STANDEE;
        const cap = real ? 99 : 8;
        const corner = Math.min(CORNER, len * 0.09);
        const tOf = (u) => { const a = WALL_AXIS[wall]; return (u - (a.ax !== 0 ? r.x : r.z)) / (a.ax !== 0 ? a.ax : a.az); };
        const sample = lineOf(r, wall, 0);
        let free = [[-len / 2 + corner, len / 2 - corner]];
        for (const [u0, u1] of taken(sample.key)) {
            const [a, b] = [tOf(u0), tOf(u1)].sort((x, y) => x - y);
            free = free.flatMap(([f0, f1]) => (b <= f0 || a >= f1 ? [[f0, f1]] : [[f0, Math.min(f1, a)], [Math.max(f0, b), f1]].filter(([x, y]) => y - x > 0.8)));
        }
        let used = 0;
        for (const [f0, f1] of free) {
            if (!rest.length || used >= cap) break;
            const span = f1 - f0;
            let k = 0;
            let sum = 0;
            while (k < rest.length && used + k < cap && sum + rest[k].w + (k + 2) * gap <= span) {
                sum += rest[k].w;
                k++;
            }
            if (!k) continue;
            const gEff = (span - sum) / (k + 1);
            let cur = f0 + gEff;
            for (const it of rest.slice(0, k)) {
                const t = +(cur + it.w / 2).toFixed(2);
                items.push({
                    slug: `photo-${it.p.id}`,
                    category: 'photo',
                    title: it.p.title,
                    description: it.p.desc,
                    images: [`${PHOTO_DIR}/${it.p.id}.webp`],
                    imagesEn: null,
                    width: it.w,
                    video: null,
                    kind: 'picture',
                    mount: real ? 'wall' : 'standee',
                    centerY: real ? PHOTO_Y : null,
                    wall,
                    offset: t,
                });
                const { key, u } = lineOf(r, wall, t);
                taken(key).push([u - it.w / 2 - 0.4, u + it.w / 2 + 0.4]);
                cur += it.w + gEff;
            }
            used += k;
            rest = rest.slice(k);
        }
    }
    return { items, unplaced: rest.map((x) => x.p.id), taken: occupied };
}
/** บอร์ดและภาพของห้อง พร้อมตำแหน่งบนผนังและพิกัดโลก */
function layoutBoards(room) {
    return room.items.map((b, idx) => {
        const [x, z] = wallPoint(room, b.wall, b.offset);
        return { ...b, order: idx + 1, x: +x.toFixed(2), z: +z.toFixed(2) };
    });
}
/**
 * ประตูขึ้น-ลงชั้น: ห้องสุดท้ายของชั้น 1 กับห้องแรกของชั้น 2 อยู่ตำแหน่งเดียวกันของผัง (มุมบนขวา)
 * ใช้ผนังขวา (2, ตะวันออก — ผนังนอกของรูป L) กึ่งกลางผนังทั้งสองชั้น
 * คืน [{ from, to, wall, offset }] โดย from/to เป็นดัชนีห้องใน layoutRooms()
 */
const STAIR_DOOR_OFFSET = -3.5; // ประตูบนชานพักบันได (ผนังตะวันออก, ห่างกึ่งกลางผนัง 3.5 ม. ไปทางเหนือ) — ตรงกับ scenes/floorStairs.ts
function layoutDoors(laid) {
    const out = [];
    for (let i = 1; i < laid.length; i++) {
        const a = laid[i - 1];
        const b = laid[i];
        if (a.floor === b.floor)
            continue;
        out.push({ from: i - 1, to: i, wall: 2, offset: STAIR_DOOR_OFFSET });
        out.push({ from: i, to: i - 1, wall: 2, offset: STAIR_DOOR_OFFSET });
    }
    return out;
}
exports.layoutDoors = layoutDoors;
exports.layoutRooms = layoutRooms;
exports.layoutBoards = layoutBoards;
exports.ROOM_SIZE = { w: ROOM_W, h: ROOM_H };
async function applyRambhaiContent(knex) {
    const def = buildExhibitionDef();
    const translations = [];
    const addTr = (entity_type, entity_id, field, values) => {
        ['th', 'en', 'zh'].forEach((language) => translations.push({ id: (0, uuid_1.v4)(), entity_type, entity_id, language, field, value: values[language] }));
    };
    // ---------- exhibition ----------
    // ใช้แถวเดิมต่อ (คงสถานะเผยแพร่ ความรู้ AI และข้อมูลอ้างอิง): slug ใหม่ก่อน ไม่มีก็ใช้แถวของนิทรรศการชุดเก่าตัวแรกที่พบ
    let existing = await knex('exhibitions').where({ slug: def.slug }).first('id');
    for (const old of exports.LEGACY_SLUGS) {
        if (existing)
            break;
        existing = await knex('exhibitions').where({ slug: old }).first('id');
    }
    if (existing)
        await (0, common_1.removeExhibitionContent)(knex, existing.id);
    const exhibitionId = existing?.id ?? (0, uuid_1.v4)();
    const row = {
        slug: def.slug,
        title: def.title.th,
        description: def.description.th,
        floor_plan_url: '/models/floorplan.glb',
        is_published: true,
        created_at: new Date(def.createdAt),
    };
    if (existing) {
        // คงสถานะเปิด/ปิดที่ผู้ดูแลตั้งไว้ใน Admin Portal
        const { is_published: _keep, ...contentOnly } = row;
        await knex('exhibitions').where({ id: exhibitionId }).update(contentOnly);
    }
    else {
        await knex('exhibitions').insert({ id: exhibitionId, ...row });
    }
    addTr('exhibition', exhibitionId, 'title', def.title);
    addTr('exhibition', exhibitionId, 'description', def.description);
    // ---------- ย้ายข้อมูลจากนิทรรศการชุดเก่า แล้วลบทิ้ง ----------
    const legacy = await knex('exhibitions').whereIn('slug', exports.LEGACY_SLUGS).whereNot('id', exhibitionId).select('id');
    const legacyIds = legacy.map((r) => r.id);
    if (legacyIds.length) {
        // ความรู้ของ AI (knowledge_entries) ที่ผูกกับนิทรรศการเก่า ย้ายมาผูกกับนิทรรศการนี้ (คำถามซ้ำถูกข้าม — ตารางมี unique)
        if (await knex.schema.hasTable('knowledge_entries')) {
            await knex.raw(`update ignore knowledge_entries set exhibition_id = ? where exhibition_id in (${legacyIds.map(() => '?').join(',')})`, [exhibitionId, ...legacyIds]);
        }
        for (const id of legacyIds) {
            await (0, common_1.removeExhibitionContent)(knex, id);
            await knex('exhibitions').where({ id }).del();
        }
    }
    // ---------- rooms (1 โซน = 1 ห้อง) ----------
    const rooms = layoutRooms(def).map((r) => ({ id: (0, uuid_1.v4)(), ...r }));
    await knex('rooms').insert(rooms.map((r) => ({
        id: r.id,
        exhibition_id: exhibitionId,
        slug: r.zone.slug,
        name: r.zone.name.th,
        description: r.zone.group.th,
        floor_level: r.floor,
        position_x: r.x,
        position_y: 0,
        position_z: r.z,
        size_width: r.w,
        size_height: r.h,
        display_order: r.order,
        thumbnail_url: r.zone.thumbnail,
        doors_custom: true,
    })));
    const doorRows = layoutDoors(rooms).map((d, k) => ({ id: (0, uuid_1.v4)(), room_id: rooms[d.from].id, to_room_id: rooms[d.to].id, wall: d.wall, door_offset: d.offset, sort_order: k }));
    if (doorRows.length)
        await knex('room_doors').insert(doorRows);
    rooms.forEach((r) => {
        addTr('room', r.id, 'name', r.zone.name);
        addTr('room', r.id, 'description', r.zone.group);
    });
    // ---------- exhibits ----------
    const exhibits = rooms.flatMap((room) => layoutBoards(room).map((b) => ({ ...b, id: (0, uuid_1.v4)(), roomId: room.id })));
    await knex('exhibits').insert(exhibits.map((e) => ({
        id: e.id,
        room_id: e.roomId,
        slug: e.slug,
        title: e.title.th,
        description: e.description.th,
        category: e.category,
        image_urls: JSON.stringify(e.images),
        video_url: e.video ?? null,
        position_x: e.x,
        position_y: 1.6,
        position_z: e.z,
        display_order: e.order,
        layout_wall: e.wall,
        layout_offset: e.offset,
        layout_width: e.width,
        layout_mount: e.mount ?? 'standee',
        layout_height: e.centerY ?? null,
    })));
    exhibits.forEach((e) => {
        addTr('exhibit', e.id, 'title', e.title);
        addTr('exhibit', e.id, 'description', e.description);
        // ภาพบอร์ดแยกตามภาษา: ไทย = ภาพไทย / อังกฤษและจีน = ภาพบอร์ดภาษาอังกฤษ (API เลือกให้ตามภาษา)
        if (e.imagesEn) {
            addTr('exhibit', e.id, 'image_urls', { th: JSON.stringify(e.images), en: JSON.stringify(e.imagesEn), zh: JSON.stringify(e.imagesEn) });
        }
    });
    // ---------- hotspots ----------
    await knex('hotspots').insert(exhibits.map((e) => ({
        id: (0, uuid_1.v4)(),
        exhibit_id: e.id,
        position_x: e.x,
        position_y: e.kind === 'hero' ? 3.5 : e.kind === 'picture' ? 2.7 : 2.85,
        position_z: e.z,
        title: e.title.th,
        description: e.description.th.slice(0, 250),
        action_type: 'info',
        action_data: JSON.stringify({ exhibit_slug: e.slug }),
        is_active: true,
    })));
    // ---------- tours (ทัวร์ทั้งนิทรรศการ + ทัวร์ของนิทรรศการที่ 1 และ 2) ----------
    for (const tour of def.tours) {
        const tourId = (0, uuid_1.v4)();
        await knex('tour_routes').insert({
            id: tourId,
            exhibition_id: exhibitionId,
            slug: tour.slug,
            name: tour.name.th,
            description: tour.description.th,
            room_sequence: JSON.stringify(tour.zoneIndexes.map((zi, step) => ({
                room_id: rooms[zi].id,
                exhibit_ids: exhibits.filter((e) => e.roomId === rooms[zi].id).map((e) => e.id),
                step: step + 1,
            }))),
            duration_minutes: tour.minutes,
            difficulty: 'easy',
            is_published: true,
        });
        addTr('tour', tourId, 'name', tour.name);
        addTr('tour', tourId, 'description', tour.description);
    }
    // แทรกคำแปลเป็นชุด ๆ (MySQL จำกัดขนาดคำสั่ง)
    for (let i = 0; i < translations.length; i += 200)
        await knex('translations').insert(translations.slice(i, i + 200));
}
/** (เดิมใช้สร้างภาพ placeholder) — ใช้ภาพจริงแล้ว จึงไม่มีรายการที่ต้องสร้าง */
function rambhaiImagePlan() {
    return [];
}
