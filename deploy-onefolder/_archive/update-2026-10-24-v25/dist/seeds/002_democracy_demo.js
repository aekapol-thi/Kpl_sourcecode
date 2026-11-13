"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seed = seed;
const uuid_1 = require("uuid");
async function seed(knex) {
    // seed นี้รันหลัง 001 (ซึ่งล้างข้อมูลให้แล้ว) — แค่เพิ่มนิทรรศการที่ 2
    const translations = [];
    const addTr = (entity_type, entity_id, field, values) => {
        ['th', 'en', 'zh'].forEach((language) => translations.push({ id: (0, uuid_1.v4)(), entity_type, entity_id, language, field, value: values[language] }));
    };
    // ---------- exhibition ----------
    // MySQL/knex ไม่รองรับ .returning() เหมือน Postgres — generate id เองก่อน insert แล้วอ้างอิงตรง ๆ
    const exhibitionId = (0, uuid_1.v4)();
    await knex('exhibitions').insert({
        id: exhibitionId,
        slug: 'thai-democracy-rama7',
        title: 'ประชาธิปไตยไทยและรัชกาลที่ 7',
        description: 'เรียนรู้ประวัติศาสตร์ประชาธิปไตยไทยผ่านนิทรรศการเสมือนจริงแบบ 3 มิติ',
        floor_plan_url: '/models/floorplan.glb',
        is_published: true,
        created_at: new Date('2026-01-02T00:00:00Z'), // แสดงเป็นนิทรรศการที่ 2 บนหน้าแรก
    });
    addTr('exhibition', exhibitionId, 'title', {
        th: 'ประชาธิปไตยไทยและรัชกาลที่ 7',
        en: 'Thai Democracy and King Prajadhipok (Rama VII)',
        zh: '泰国民主与拉玛七世',
    });
    addTr('exhibition', exhibitionId, 'description', {
        th: 'เรียนรู้ประวัติศาสตร์ประชาธิปไตยไทยผ่านนิทรรศการเสมือนจริงแบบ 3 มิติ',
        en: 'Explore the history of Thai democracy through an immersive 3D virtual exhibition.',
        zh: '通过沉浸式3D虚拟展览探索泰国民主历史。',
    });
    // ---------- rooms ----------
    const roomDefs = [
        {
            id: (0, uuid_1.v4)(),
            slug: 'hall-of-origin',
            name: 'ห้องกำเนิดประชาธิปไตย',
            floor_level: 1,
            position_x: 0,
            position_z: 0,
            size_width: 16,
            size_height: 12,
            display_order: 1,
            tr: {
                th: 'ห้องกำเนิดประชาธิปไตย',
                en: 'Hall of Origins',
                zh: '民主起源厅',
            },
        },
        {
            id: (0, uuid_1.v4)(),
            slug: 'constitution-room',
            name: 'ห้องรัฐธรรมนูญ',
            floor_level: 1,
            position_x: 20,
            position_z: 0,
            size_width: 16,
            size_height: 12,
            display_order: 2,
            tr: { th: 'ห้องรัฐธรรมนูญ', en: 'Constitution Room', zh: '宪法厅' },
        },
        {
            id: (0, uuid_1.v4)(),
            slug: 'royal-gallery',
            name: 'ห้องพระราชประวัติ',
            floor_level: 2,
            position_x: 0,
            position_z: 20,
            size_width: 16,
            size_height: 12,
            display_order: 3,
            tr: { th: 'ห้องพระราชประวัติ', en: 'Royal Biography Gallery', zh: '王室生平展厅' },
        },
    ];
    await knex('rooms').insert(roomDefs.map((r) => ({
        id: r.id,
        exhibition_id: exhibitionId,
        slug: r.slug,
        name: r.name,
        floor_level: r.floor_level,
        position_x: r.position_x,
        position_y: 0,
        position_z: r.position_z,
        size_width: r.size_width,
        size_height: r.size_height,
        display_order: r.display_order,
        thumbnail_url: `/images/rooms/${r.slug}.jpg`,
    })));
    roomDefs.forEach((room) => addTr('room', room.id, 'name', room.tr));
    // ---------- exhibits ----------
    const exhibitDefs = [
        {
            id: (0, uuid_1.v4)(),
            roomId: roomDefs[0].id,
            slug: 'revolution-1932',
            title: 'การเปลี่ยนแปลงการปกครอง พ.ศ. 2475',
            category: 'history',
            position_x: -4,
            position_z: -5,
            video_url: null,
            tr: {
                title: {
                    th: 'การเปลี่ยนแปลงการปกครอง พ.ศ. 2475',
                    en: 'The 1932 Siamese Revolution',
                    zh: '1932年暹罗革命',
                },
                description: {
                    th: 'จุดเปลี่ยนสำคัญที่นำสยามจากระบอบสมบูรณาญาสิทธิราชย์สู่ระบอบประชาธิปไตยอันมีพระมหากษัตริย์ทรงเป็นประมุข',
                    en: 'The turning point that moved Siam from absolute monarchy to a constitutional monarchy.',
                    zh: '暹罗从君主专制走向君主立宪的历史转折点。',
                },
            },
        },
        {
            id: (0, uuid_1.v4)(),
            roomId: roomDefs[1].id,
            slug: 'first-constitution',
            title: 'รัฐธรรมนูญฉบับแรกของไทย',
            category: 'document',
            position_x: 18,
            position_z: -4,
            video_url: null,
            tr: {
                title: {
                    th: 'รัฐธรรมนูญฉบับแรกของไทย',
                    en: "Thailand's First Constitution",
                    zh: '泰国第一部宪法',
                },
                description: {
                    th: 'พระราชบัญญัติธรรมนูญการปกครองแผ่นดินสยามชั่วคราว ประกาศใช้เมื่อวันที่ 27 มิถุนายน พ.ศ. 2475',
                    en: 'The provisional charter promulgated on 27 June 1932.',
                    zh: '1932年6月27日颁布的临时宪法。',
                },
            },
        },
        {
            id: (0, uuid_1.v4)(),
            roomId: roomDefs[2].id,
            slug: 'king-prajadhipok',
            title: 'พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว',
            category: 'photo',
            position_x: -2,
            position_z: 16,
            video_url: null,
            tr: {
                title: {
                    th: 'พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว',
                    en: 'King Prajadhipok (Rama VII)',
                    zh: '巴差提步国王（拉玛七世）',
                },
                description: {
                    th: 'พระมหากษัตริย์รัชกาลที่ 7 แห่งราชวงศ์จักรี ผู้พระราชทานรัฐธรรมนูญแก่ปวงชนชาวไทย',
                    en: 'The seventh monarch of the Chakri dynasty, who granted the constitution to the Thai people.',
                    zh: '却克里王朝第七位君主，向泰国人民颁赐宪法。',
                },
            },
        },
        {
            id: (0, uuid_1.v4)(),
            roomId: roomDefs[2].id,
            slug: 'queen-rambhai-barni',
            title: 'สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี',
            category: 'history',
            position_x: 3,
            position_z: 17,
            video_url: null,
            tr: {
                title: {
                    th: 'สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี',
                    en: 'Queen Rambhai Barni',
                    zh: '兰帕拍尼王后',
                },
                description: {
                    th: 'สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ประสูติเมื่อวันที่ 20 ธันวาคม พ.ศ. 2447 เป็นพระราชนัดดาในพระบาทสมเด็จพระจุลจอมเกล้าเจ้าอยู่หัว ทรงเสกสมรสกับพระวรวงศ์เธอ พระองค์เจ้าประชาธิปกศักดิเดชน์ (พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัวในกาลต่อมา) เมื่อ พ.ศ. 2461 และเมื่อพระราชสวามีเสด็จขึ้นครองราชย์เป็นรัชกาลที่ 7 ใน พ.ศ. 2468 ทรงได้รับการสถาปนาเป็นสมเด็จพระบรมราชินี นับเป็นพระอัครมเหสีพระองค์แรกและพระองค์เดียวในรัชกาลนี้\n\nพ.ศ. 2474 ทรงตามเสด็จพระราชดำเนินเยือนสหรัฐอเมริกา ญี่ปุ่น และหลายประเทศในยุโรป เพื่อเจริญพระราชไมตรีและทอดพระเนตรกิจการต่าง ๆ อันเป็นประโยชน์ต่อประเทศ ภายหลังการเปลี่ยนแปลงการปกครอง พ.ศ. 2475 และการสละราชสมบัติของพระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัวใน พ.ศ. 2477 ทั้งสองพระองค์ประทับอยู่ ณ ประเทศอังกฤษ จนพระราชสวามีเสด็จสวรรคตใน พ.ศ. 2484 ระหว่างสงครามโลกครั้งที่สอง\n\nพ.ศ. 2492 สมเด็จพระนางเจ้ารำไพพรรณีเสด็จนิวัตประเทศไทย พร้อมทรงอัญเชิญพระบรมอัฐิของพระราชสวามีกลับมาด้วย ภายหลังทรงพำนัก ณ วังสวนบ้านแก้ว จังหวัดจันทบุรี ทรงริเริ่มโครงการทดลองด้านการเกษตรและการชลประทาน ทรงอุปถัมภ์งานสาธารณกุศลและกิจการลูกเสือ เสด็จสวรรคตเมื่อวันที่ 22 พฤษภาคม พ.ศ. 2527 พระชนมายุ 79 พรรษา ปัจจุบันวังสวนบ้านแก้วเป็นส่วนหนึ่งของมหาวิทยาลัยราชภัฏรำไพพรรณี',
                    en: "Queen Rambhai Barni was born on 20 December 1904, a granddaughter of King Chulalongkorn (Rama V). She married Prince Prajadhipok Sakdidej — later King Prajadhipok — in 1918, and when he ascended the throne as Rama VII in 1925 she was named queen consort, his first and only queen.\n\nIn 1931 she accompanied the King on a state tour of the United States, Japan, and several European countries to strengthen diplomatic ties. Following the 1932 revolution and the King's abdication in 1935, the couple resided in England until his death in 1941 during the Second World War.\n\nIn 1949 Queen Rambhai Barni returned to Thailand, bringing the King's ashes home with her. She then settled at Wang Suan Ban Kaew in Chanthaburi province, where she pioneered agricultural and irrigation experiments and supported public charities and the scouting movement. She passed away on 22 May 1984 at the age of 79. The palace grounds are now part of Rambhai Barni Rajabhat University.",
                    zh: '兰帕拍尼王后于1904年12月20日出生，是朱拉隆功大帝（拉玛五世）的孙女。1918年，她与巴差提步·萨克迪德亲王（后来的巴差提步国王）成婚；1925年国王即位为拉玛七世后，她被封为王后，是拉玛七世唯一的王后。\n\n1931年，她随国王出访美国、日本及多个欧洲国家，加强邦交。1932年革命及1935年国王逊位后，夫妇二人侨居英国，直至1941年二战期间国王驾崩。\n\n1949年，兰帕拍尼王后返回泰国，并将国王的骨灰迎回故土。此后她定居于庄他武里府的沙湾班交宫，在那里开展农业与灌溉试验，并支持公益慈善事业及童子军活动。她于1984年5月22日逝世，享年79岁。该宫殿现为兰帕拍尼皇家师范大学的一部分。',
                },
            },
        },
    ];
    await knex('exhibits').insert(exhibitDefs.map((e, i) => ({
        id: e.id,
        room_id: e.roomId,
        slug: e.slug,
        title: e.title,
        description: e.tr.description.th,
        category: e.category,
        image_urls: JSON.stringify([`/images/exhibits/${e.slug}.svg`]),
        video_url: e.video_url,
        position_x: e.position_x,
        position_y: 1.6,
        position_z: e.position_z,
        display_order: i + 1,
    })));
    exhibitDefs.forEach((ex) => {
        addTr('exhibit', ex.id, 'title', ex.tr.title);
        addTr('exhibit', ex.id, 'description', ex.tr.description);
    });
    // ---------- hotspots ----------
    await knex('hotspots').insert(exhibitDefs.map((ex) => ({
        id: (0, uuid_1.v4)(),
        exhibit_id: ex.id,
        position_x: ex.position_x,
        position_y: 1.6,
        position_z: ex.position_z,
        title: ex.title,
        description: ex.tr.description.th,
        action_type: 'info',
        action_data: JSON.stringify({ exhibit_slug: ex.slug }),
        is_active: true,
    })));
    // ---------- tours ----------
    const tourId = (0, uuid_1.v4)();
    await knex('tour_routes').insert({
        id: tourId,
        exhibition_id: exhibitionId,
        slug: 'democracy-highlights',
        name: 'ทัวร์ไฮไลต์ 30 นาที',
        description: 'ชมจุดเด่นของนิทรรศการภายในครึ่งชั่วโมง',
        room_sequence: JSON.stringify(roomDefs.map((r, i) => ({
            room_id: r.id,
            exhibit_ids: exhibitDefs.filter((e) => e.roomId === r.id).map((e) => e.id),
            step: i + 1,
        }))),
        duration_minutes: 30,
        difficulty: 'easy',
        is_published: true,
    });
    addTr('tour', tourId, 'name', {
        th: 'ทัวร์ไฮไลต์ 30 นาที',
        en: '30-Minute Highlights Tour',
        zh: '30分钟精华导览',
    });
    addTr('tour', tourId, 'description', {
        th: 'ชมจุดเด่นของนิทรรศการภายในครึ่งชั่วโมง',
        en: 'See the exhibition highlights in half an hour.',
        zh: '半小时看完展览精华。',
    });
    await knex('translations').insert(translations);
}
//# sourceMappingURL=002_democracy_demo.js.map