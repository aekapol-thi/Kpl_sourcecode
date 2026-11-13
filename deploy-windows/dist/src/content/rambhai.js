"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RAMBHAI_SLUGS = exports.KPI_SLUG = exports.RAMBHAI_CONTENT_VERSION = exports.RAMBHAI_UNESCO_SLUG = exports.RAMBHAI_CENTENARY_SLUG = void 0;
exports.applyRambhaiContent = applyRambhaiContent;
exports.rambhaiImagePlan = rambhaiImagePlan;
const uuid_1 = require("uuid");
const common_1 = require("./common");
const IMG = '/images/exhibits/rambhai';
/**
 * เนื้อหานิทรรศการตาม TOR ข้อ 6 "สาระหลักของการจัดแสดงนิทรรศการ"
 * แนวคิด: ให้ผู้ชมเรียนรู้ เข้าใจ พระราชประวัติ พระราชกรณียกิจ และพระราชจริยวัตร ในสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7
 *   1) "100 ปี สถาปนาบรมราชินี"            — 3 โซน
 *   2) "ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ" — 3 โซน
 *
 * ข้อความทุกบอร์ดเรียบเรียงจากหัวข้อและสาระใน TOR เท่านั้น ยังไม่ใส่วันที่/ชื่อ/ตัวเลขที่ TOR ไม่ได้ระบุ
 * ทีมวิชาการของสถาบันฯ ต้องตรวจ/เพิ่มเติมข้อมูลและส่งภาพจริงก่อนเปิดงาน (ภาพใน IMG เป็นภาพ placeholder)
 *
 * เพิ่มเลขเวอร์ชันทุกครั้งที่แก้ไฟล์นี้ — contentSync จะนำเข้าใหม่ตอน Restart App
 * (การนำเข้าใหม่จะเขียนทับชิ้นงานของ 2 นิทรรศการนี้ที่ Admin แก้ไว้)
 */
exports.RAMBHAI_CENTENARY_SLUG = 'rambhai-100-years-queen-consort';
exports.RAMBHAI_UNESCO_SLUG = 'rambhai-unesco-royal-works';
exports.RAMBHAI_CONTENT_VERSION = 3;
exports.KPI_SLUG = 'kpi-institute';
exports.RAMBHAI_SLUGS = [exports.RAMBHAI_CENTENARY_SLUG, exports.RAMBHAI_UNESCO_SLUG, exports.KPI_SLUG];
const EXHIBITIONS = [
    // =====================================================================================
    // นิทรรศการที่ 1: 100 ปี สถาปนาบรมราชินี
    // =====================================================================================
    {
        slug: exports.RAMBHAI_CENTENARY_SLUG,
        createdAt: '2025-12-30T00:00:00Z',
        title: {
            th: '100 ปี สถาปนาบรมราชินี',
            en: '100 Years of the Queen Consort’s Investiture',
            zh: '百年王后册封',
        },
        description: {
            th: 'นำเสนอพระราชประวัติ และพิธีสถาปนาพระบรมราชินีในพระราชพิธีพระบรมราชาภิเษก ของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7 แบ่งออกเป็น 3 โซน',
            en: 'The royal biography of Queen Rambhai Barni, the Queen Consort of King Rama VII, and the investiture of a queen consort in the royal coronation ceremony, presented in three zones.',
            zh: '呈现拉玛七世时期兰芭碧王后（Rambhai Barni）的生平，以及王后在加冕大典中的册封仪式，共分三个展区。',
        },
        tour: {
            slug: 'rambhai-100-years-tour',
            name: {
                th: '100 ปี สถาปนาบรมราชินี (ทัวร์ 3 โซน)',
                en: '100 Years of the Queen Consort’s Investiture (3-zone tour)',
                zh: '百年王后册封（三展区导览）',
            },
            description: {
                th: 'เดินตามพระราชประวัติ ตั้งแต่ราชตระกูลและช่วงทรงพระเยาว์ ความรักและวันอภิเษกสมรส จนถึงพิธีสถาปนาพระบรมราชินีและพระราชกรณียกิจ',
                en: 'Follow her story from royal family and childhood, through love and the wedding day, to the investiture as Queen Consort and her royal duties.',
                zh: '沿着她的生平参观：从皇室家世与童年，到爱情与婚礼，再到王后册封与王后职责。',
            },
        },
        zones: [
            {
                slug: 'zone-1-mom-chao-rambhai',
                name: {
                    th: 'โซนที่ 1 · หม่อมเจ้าหญิงรำไพพรรณี',
                    en: 'Zone 1 · Her Serene Highness Princess Rambhai Barni',
                    zh: '第一展区 · 兰芭碧公主殿下',
                },
                boards: [
                    {
                        slug: 'royal-lineage',
                        category: 'history',
                        title: {
                            th: 'พระราชประวัติราชตระกูล',
                            en: 'The Royal Family Lineage',
                            zh: '皇室家世',
                        },
                        description: {
                            th: 'โซนนี้เล่าเรื่องพระราชประวัติราชตระกูลของหม่อมเจ้าหญิงรำไพพรรณี ซึ่งเป็นจุดเริ่มต้นของเรื่องราวพระราชประวัติของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7',
                            en: 'This zone tells the story of the royal family into which Princess Rambhai Barni was born — the starting point of the life story of Queen Rambhai Barni, Queen Consort of King Rama VII.',
                            zh: '本展区讲述兰芭碧公主出身的皇室家族，这是拉玛七世王后兰芭碧生平故事的起点。',
                        },
                    },
                    {
                        slug: 'birth-and-childhood',
                        category: 'history',
                        title: {
                            th: 'แรกพระราชสมภพและช่วงทรงพระเยาว์',
                            en: 'Birth and Early Years',
                            zh: '诞生与童年',
                        },
                        description: {
                            th: 'เล่าเรื่องแรกพระราชสมภพ และช่วงทรงพระเยาว์ของหม่อมเจ้าหญิงรำไพพรรณี ก่อนจะทรงเป็นพระบรมราชินีในรัชกาลที่ 7',
                            en: 'The story of Princess Rambhai Barni’s birth and childhood, before she became Queen Consort of King Rama VII.',
                            zh: '讲述兰芭碧公主的诞生与童年，以及她成为拉玛七世王后之前的成长经历。',
                        },
                    },
                ],
            },
            {
                slug: 'zone-2-abhisek-samros',
                name: {
                    th: 'โซนที่ 2 · อภิเษกสมรส',
                    en: 'Zone 2 · The Royal Marriage',
                    zh: '第二展区 · 皇室婚礼',
                },
                boards: [
                    {
                        slug: 'love-story',
                        category: 'history',
                        title: {
                            th: 'ความรักของเจ้าฟ้าประชาธิปกและหม่อมเจ้าหญิงรำไพพรรณี',
                            en: 'The Love of Prince Prajadhipok and Princess Rambhai Barni',
                            zh: '巴差提帕亲王与兰芭碧公主的爱情',
                        },
                        description: {
                            th: 'เล่าเรื่องความรักที่สุกงอมของเจ้าฟ้าประชาธิปก กับหม่อมเจ้าหญิงรำไพพรรณี ก่อนวันอภิเษกสมรส',
                            en: 'The story of the deepening love between Prince Prajadhipok and Princess Rambhai Barni in the time leading to their marriage.',
                            zh: '讲述巴差提帕亲王与兰芭碧公主在婚礼之前日渐深厚的爱情。',
                        },
                    },
                    {
                        slug: 'wedding-day',
                        category: 'history',
                        title: {
                            th: 'เหตุการณ์สำคัญในวันอภิเษกสมรส',
                            en: 'Key Events on the Wedding Day',
                            zh: '婚礼当天的重要事件',
                        },
                        description: {
                            th: 'เล่าเหตุการณ์สำคัญในวันอภิเษกสมรสของเจ้าฟ้าประชาธิปกกับหม่อมเจ้าหญิงรำไพพรรณี',
                            en: 'The important events of the wedding day of Prince Prajadhipok and Princess Rambhai Barni.',
                            zh: '讲述巴差提帕亲王与兰芭碧公主婚礼当天的重要事件。',
                        },
                    },
                ],
            },
            {
                slug: 'zone-3-queen-investiture',
                name: {
                    th: 'โซนที่ 3 · สถาปนาพระบรมราชินี',
                    en: 'Zone 3 · Investiture as Queen Consort',
                    zh: '第三展区 · 册封王后',
                },
                boards: [
                    {
                        slug: 'investiture-ceremony',
                        category: 'history',
                        title: {
                            th: 'พิธีสถาปนาพระบรมราชินีในพระราชพิธีบรมราชาภิเษก',
                            en: 'The Investiture of the Queen Consort in the Coronation Ceremony',
                            zh: '加冕大典中的王后册封仪式',
                        },
                        description: {
                            th: 'เล่าเรื่องเหตุการณ์ทางประวัติศาสตร์ พิธีสถาปนาพระบรมราชินีในพระราชพิธีบรมราชาภิเษกครั้งแรกในรัตนโกสินทร์',
                            en: 'A historic event: the investiture of a queen consort in a royal coronation ceremony, the first of its kind in the Rattanakosin period.',
                            zh: '讲述这一历史事件：在曼谷王朝（拉达那哥欣时期）首次于加冕大典中举行的王后册封仪式。',
                        },
                    },
                    {
                        slug: 'queen-royal-duties',
                        category: 'history',
                        title: {
                            th: 'พระราชกรณียกิจในฐานะพระบรมราชินี',
                            en: 'Royal Duties as Queen Consort',
                            zh: '王后的职责与事迹',
                        },
                        description: {
                            th: 'เล่าเรื่องพระราชกรณียกิจของสมเด็จพระนางเจ้ารำไพพรรณีในฐานะพระบรมราชินี',
                            en: 'The royal duties and works of Queen Rambhai Barni in her role as Queen Consort.',
                            zh: '讲述兰芭碧王后以王后身份所承担的职责与事迹。',
                        },
                    },
                ],
            },
        ],
    },
    // =====================================================================================
    // นิทรรศการที่ 2: ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ
    // =====================================================================================
    {
        slug: exports.RAMBHAI_UNESCO_SLUG,
        createdAt: '2025-12-31T00:00:00Z',
        title: {
            th: 'ยูเนสโกเทิดพระเกียรติ พระราชกรณียกิจ',
            en: 'UNESCO Honours Her Royal Works',
            zh: '联合国教科文组织褒扬王后事迹',
        },
        description: {
            th: 'นำเสนอพระเกียรติคุณอันทำให้ยูเนสโกประกาศยกย่อง "วาระ 100 ปี พระราชกรณียกิจด้านการศึกษา การพัฒนาสังคม และความเสมอภาคทางเพศ ของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี" แบ่งออกเป็น 3 โซน',
            en: 'The distinguished merits for which UNESCO honoured the centenary of Queen Rambhai Barni’s royal works in education, social development and gender equality, presented in three zones.',
            zh: '呈现联合国教科文组织褒扬兰芭碧王后在教育、社会发展与性别平等方面事迹百年的功绩，共分三个展区。',
        },
        tour: {
            slug: 'rambhai-unesco-tour',
            name: {
                th: 'ยูเนสโกเทิดพระเกียรติ (ทัวร์ 3 โซน)',
                en: 'UNESCO Honours Her Royal Works (3-zone tour)',
                zh: '教科文组织褒扬事迹（三展区导览）',
            },
            description: {
                th: 'ชมพระราชกรณียกิจด้านการศึกษา การพัฒนาสังคม และความเสมอภาคทางเพศ ที่ยูเนสโกประกาศยกย่อง',
                en: 'Explore the royal works in education, social development and gender equality that UNESCO honoured.',
                zh: '参观教科文组织所褒扬的教育、社会发展与性别平等方面的事迹。',
            },
        },
        zones: [
            {
                slug: 'zone-1-education',
                name: {
                    th: 'โซนที่ 1 · พระราชกรณียกิจด้านการศึกษา',
                    en: 'Zone 1 · Royal Works in Education',
                    zh: '第一展区 · 教育事迹',
                },
                boards: [
                    {
                        slug: 'supporting-education',
                        category: 'history',
                        title: {
                            th: 'ทรงสนับสนุนการเข้าถึงการศึกษาโดยตลอด',
                            en: 'A Lifelong Supporter of Access to Education',
                            zh: '一生支持人人受教育',
                        },
                        description: {
                            th: 'ทรงสนับสนุนการเข้าถึงการศึกษามาโดยตลอด อาทิ ครั้งยังประทับอยู่อังกฤษในช่วงสงครามโลกครั้งที่สอง ก็ยังพระราชทานทุนการศึกษาแก่ผู้เยาว์ชาวไทยอยู่เสมอ',
                            en: 'She supported access to education throughout her life. Even while living in England during the Second World War, she continued to grant scholarships to young Thai people.',
                            zh: '她一生支持人们获得教育。即使在第二次世界大战期间旅居英国，仍持续向泰国青年提供奖学金。',
                        },
                    },
                    {
                        slug: 'suan-ban-kaeo-teachers-college',
                        category: 'history',
                        title: {
                            th: 'สวนบ้านแก้วและวิทยาลัยครูจันทบุรี',
                            en: 'Suan Ban Kaeo and the Chanthaburi Teachers College',
                            zh: '班乔花园与尖竹汶师范学院',
                        },
                        description: {
                            th: 'ในช่วงปลายพระชนมชีพ ทรงขายสวนบ้านแก้วในราคาย่อมเยาให้แก่กระทรวงศึกษาธิการ เพื่อใช้พื้นที่ตั้งเป็นวิทยาลัยครูจันทบุรี เพื่อประโยชน์ต่อการศึกษา',
                            en: 'Late in her life she sold Suan Ban Kaeo to the Ministry of Education at a modest price so that the land could be used to establish the Chanthaburi Teachers College, for the benefit of education.',
                            zh: '晚年时，她以低廉的价格将班乔花园（Suan Ban Kaeo）出售给教育部，用作创办尖竹汶师范学院的场地，造福教育事业。',
                        },
                    },
                ],
            },
            {
                slug: 'zone-2-social-development',
                name: {
                    th: 'โซนที่ 2 · พระราชกรณียกิจด้านการพัฒนาสังคม',
                    en: 'Zone 2 · Royal Works in Social Development',
                    zh: '第二展区 · 社会发展事迹',
                },
                boards: [
                    {
                        slug: 'return-to-thailand-1949',
                        category: 'history',
                        title: {
                            th: 'เสด็จนิวัตประเทศไทยและประทับที่สวนบ้านแก้ว',
                            en: 'Return to Thailand and Residence at Suan Ban Kaeo',
                            zh: '返回泰国并居于班乔花园',
                        },
                        description: {
                            th: 'หลังเสด็จนิวัตประเทศไทย ปี 2492 ทรงปรับพระองค์ตามพระราชสถานะ เสด็จฯ ประทับ "สวนบ้านแก้ว" เมืองจันทบุรี',
                            en: 'After returning to Thailand in B.E. 2492 (1949), she adjusted to her royal status and took up residence at "Suan Ban Kaeo" in Chanthaburi.',
                            zh: '佛历2492年（公元1949年）返回泰国后，她适应了自己的王室身份，并居住于尖竹汶府的“班乔花园”。',
                        },
                    },
                    {
                        slug: 'farming-handicrafts-society',
                        category: 'history',
                        title: {
                            th: 'นักพัฒนาการเกษตร หัตถกรรม และสังคม',
                            en: 'Developer of Agriculture, Handicrafts and Society',
                            zh: '农业、手工艺与社会的发展者',
                        },
                        description: {
                            th: 'ทรงทำสวนทำไร่เป็นนักพัฒนาการเกษตร พัฒนางานหัตถกรรม และพัฒนาสังคม',
                            en: 'She farmed her own garden and fields as a developer of agriculture, and worked to develop handicrafts and society.',
                            zh: '她亲自耕种园地与田地，成为农业的发展者，并致力于发展手工艺和社会。',
                        },
                    },
                ],
            },
            {
                slug: 'zone-3-gender-equality',
                name: {
                    th: 'โซนที่ 3 · พระราชกรณียกิจด้านการศึกษาความเสมอภาคทางเพศ',
                    en: 'Zone 3 · Royal Works on Gender Equality',
                    zh: '第三展区 · 性别平等事迹',
                },
                boards: [
                    {
                        slug: 'beside-the-king',
                        category: 'history',
                        title: {
                            th: 'ทรงเคียงข้างพระบรมราชสวามีตลอดรัชสมัยรัชกาลที่ 7',
                            en: 'Beside the King Throughout the Reign of Rama VII',
                            zh: '拉玛七世在位期间始终陪伴君王',
                        },
                        description: {
                            th: 'พระราชพิธีสถาปนาพระบรมราชินีในพระราชพิธีบรมราชาภิเษก โดยตลอดรัชสมัยรัชกาลที่ 7 ทรงเคียงข้างพระบรมราชสวามีในการเสด็จฯ เยือนทั้งในประเทศ และต่างประเทศ',
                            en: 'Following her investiture as Queen Consort in the coronation ceremony, she stood beside the King throughout the reign of Rama VII on visits both at home and abroad.',
                            zh: '在加冕大典中被册封为王后之后，在拉玛七世整个在位期间，她始终陪伴国王出访国内外各地。',
                        },
                    },
                    {
                        slug: 'visits-abroad-womens-equality',
                        category: 'history',
                        title: {
                            th: 'เสด็จเยือนต่างประเทศ กับความเคลื่อนไหวเรียกร้องสถานภาพสตรี',
                            en: 'Visits Abroad and the Global Movement for Women’s Status',
                            zh: '出访海外与全球女性地位运动',
                        },
                        description: {
                            th: 'เสด็จฯ เยือนต่างประเทศ อาทิ อียิปต์ ฝรั่งเศส ฮังการี ญี่ปุ่น และเวียดนาม อันเป็นพระราชวิสัยทัศน์ที่สอดประสานกับความเคลื่อนไหวในโลกของการเรียกร้องส่งเสริมสถานภาพสตรี',
                            en: 'Her visits abroad included Egypt, France, Hungary, Japan and Vietnam — a royal vision in step with the worldwide movement to promote the status of women.',
                            zh: '她出访过埃及、法国、匈牙利、日本和越南等国，这一远见与当时世界范围内提升女性地位的运动相呼应。',
                        },
                    },
                ],
            },
        ],
    },
    // =====================================================================================
    // นิทรรศการที่ 3: สถาบันพระปกเกล้า (เรียบเรียงจากเว็บไซต์ https://kpi.ac.th/ — ทีมวิชาการตรวจทานก่อนเผยแพร่)
    // =====================================================================================
    {
        slug: exports.KPI_SLUG,
        createdAt: '2026-01-01T00:00:00Z',
        title: {
            th: 'สถาบันพระปกเกล้า',
            en: 'King Prajadhipok’s Institute',
            zh: '巴差提帕学院',
        },
        description: {
            th: 'รู้จักสถาบันพระปกเกล้า ผู้นำทางความคิดและการทำงานเพื่อเผยแพร่ พัฒนาประชาธิปไตย ธรรมาภิบาล และสันติวิธี พร้อมพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัวและแหล่งเรียนรู้ของสถาบัน แบ่งออกเป็น 2 โซน',
            en: 'Get to know King Prajadhipok’s Institute — a thought and practice leader in promoting and developing democracy, good governance and peaceful means — together with the King Prajadhipok Museum and the Institute’s learning resources, in two zones.',
            zh: '认识巴差提帕学院——致力于推广与发展民主、善治与和平方式的思想与实践引领者，并了解拉玛七世博物馆及学院的学习资源，共分两个展区。',
        },
        tour: {
            slug: 'kpi-institute-tour',
            name: {
                th: 'รู้จักสถาบันพระปกเกล้า (ทัวร์ 2 โซน)',
                en: 'Getting to know the Institute (2-zone tour)',
                zh: '认识巴差提帕学院（两展区导览）',
            },
            description: {
                th: 'ทำความรู้จักสถาบัน พันธกิจ และพิพิธภัณฑ์ พร้อมแหล่งเรียนรู้ด้านประชาธิปไตยของสถาบัน',
                en: 'Discover the Institute, its mission and its museum, along with its resources for learning about democracy.',
                zh: '了解学院、其使命与博物馆，以及学院关于民主的学习资源。',
            },
        },
        zones: [
            {
                slug: 'zone-1-about-kpi',
                name: {
                    th: 'โซนที่ 1 · รู้จักสถาบันพระปกเกล้า',
                    en: 'Zone 1 · About the Institute',
                    zh: '第一展区 · 认识学院',
                },
                boards: [
                    {
                        slug: 'mission',
                        category: 'institute',
                        title: { th: 'พันธกิจและบริการของสถาบัน', en: 'Mission and Services', zh: '使命与服务' },
                        description: {
                            th: 'สถาบันพระปกเกล้าเป็นผู้นำทางความคิดและการทำงาน เพื่อเผยแพร่ พัฒนาประชาธิปไตย ธรรมาภิบาล และสันติวิธี ผ่านงานวิจัยและหนังสือ การจัดการศึกษาอบรม พิพิธภัณฑ์ และห้องสมุด',
                            en: 'The Institute is a thought and practice leader in promoting and developing democracy, good governance and peaceful means, through research and publications, education and training, the museum and the library.',
                            zh: '学院是推广与发展民主、善治与和平方式的思想与实践引领者，业务包括研究与出版、教育培训、博物馆和图书馆。',
                        },
                    },
                    {
                        slug: 'in-honour-of-rama-vii',
                        category: 'institute',
                        title: { th: 'เทิดพระเกียรติรัชกาลที่ 7', en: 'In Honour of King Rama VII', zh: '颂扬拉玛七世' },
                        description: {
                            th: 'สถาบันพระปกเกล้าใช้พระนามของพระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว รัชกาลที่ 7 เป็นชื่อสถาบัน และจัดตั้งขึ้นตามพระราชบัญญัติสถาบันพระปกเกล้า เป็นสถาบันวิชาการด้านการเมืองการปกครองในระบอบประชาธิปไตย',
                            en: 'The Institute bears the name of King Prajadhipok (Rama VII) and was established under the King Prajadhipok’s Institute Act as an academic institution on politics and governance in a democratic system.',
                            zh: '学院以拉玛七世巴差提帕国王之名命名，依据学院法案设立，是研究民主政治与治理的学术机构。',
                        },
                    },
                ],
            },
            {
                slug: 'zone-2-museum-and-learning',
                name: {
                    th: 'โซนที่ 2 · พิพิธภัณฑ์และแหล่งเรียนรู้',
                    en: 'Zone 2 · Museum and Learning Resources',
                    zh: '第二展区 · 博物馆与学习资源',
                },
                boards: [
                    {
                        slug: 'museum',
                        category: 'institute',
                        title: {
                            th: 'พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว',
                            en: 'King Prajadhipok Museum',
                            zh: '拉玛七世博物馆',
                        },
                        description: {
                            th: 'จัดนิทรรศการและกิจกรรมเพื่อส่งเสริมการเรียนรู้เกี่ยวกับพิพิธภัณฑ์ และงานศึกษาวิจัยเกี่ยวกับพระปกเกล้าศึกษา',
                            en: 'The museum organises exhibitions and activities that promote learning, and supports research in Prajadhipok studies.',
                            zh: '博物馆举办展览与活动以促进学习，并支持巴差提帕研究。',
                        },
                    },
                    {
                        slug: 'knowledge-resources',
                        category: 'institute',
                        title: {
                            th: 'ห้องสมุด คลังความรู้ และสื่อการเรียนรู้ดิจิทัล',
                            en: 'Library, Knowledge Hub and Digital Learning Media',
                            zh: '图书馆、知识库与数字学习媒体',
                        },
                        description: {
                            th: 'ห้องสมุดสถาบันเป็นแหล่งสารสนเทศด้านการเมือง การปกครอง สันติวิธี และธรรมาภิบาล พร้อมคลังความรู้ เช่น งานวิจัย e-Books e-Learning วิดีโอ และอินโฟกราฟิก',
                            en: 'The Institute library is an information source on politics, governance, peaceful means and good governance, alongside a knowledge hub of research, e-books, e-learning, videos and infographics.',
                            zh: '学院图书馆提供政治、治理、和平方式与善治方面的信息，并配有研究、电子书、在线学习、视频与信息图等知识库。',
                        },
                    },
                ],
            },
        ],
    },
];
const ROOM_W = 16;
const ROOM_H = 12;
const CORNER_MARGIN = 1.4;
const STANDEE_GAP = 1.1;
/** ตำแหน่งห้อง (x, z) ภายในแต่ละนิทรรศการ — แยกพื้นที่ของแต่ละนิทรรศการจากกัน */
const ROOM_POSITIONS = [
    [0, 0],
    [20, 0],
    [0, 20],
];
/** ลำดับผนังที่วางบอร์ด: 0=หลัง 1=ซ้าย 2=ขวา 3=หน้า (ดู ExhibitFrameLayer) */
const WALL_ORDER = [0, 1];
async function applyRambhaiContent(knex) {
    for (const def of EXHIBITIONS)
        await applyExhibition(knex, def);
}
async function applyExhibition(knex, def) {
    const existing = await knex('exhibitions').where({ slug: def.slug }).first('id');
    if (existing)
        await (0, common_1.removeExhibitionContent)(knex, existing.id);
    const translations = [];
    const addTr = (entity_type, entity_id, field, values) => {
        ['th', 'en', 'zh'].forEach((language) => translations.push({ id: (0, uuid_1.v4)(), entity_type, entity_id, language, field, value: values[language] }));
    };
    // ---------- exhibition ----------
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
    // ---------- rooms (1 โซน = 1 ห้อง) ----------
    const rooms = def.zones.map((z, i) => ({
        id: (0, uuid_1.v4)(),
        zone: z,
        x: ROOM_POSITIONS[i][0],
        z: ROOM_POSITIONS[i][1],
        order: i + 1,
    }));
    await knex('rooms').insert(rooms.map((r) => ({
        id: r.id,
        exhibition_id: exhibitionId,
        slug: r.zone.slug,
        name: r.zone.name.th,
        floor_level: 1,
        position_x: r.x,
        position_y: 0,
        position_z: r.z,
        size_width: ROOM_W,
        size_height: ROOM_H,
        display_order: r.order,
        thumbnail_url: `${IMG}/${r.zone.slug}.svg`,
    })));
    rooms.forEach((r) => addTr('room', r.id, 'name', r.zone.name));
    // ---------- exhibits (บอร์ดในแต่ละโซน) ----------
    const exhibits = rooms.flatMap((room) => room.zone.boards.map((b, idx) => {
        const wallIdx = WALL_ORDER[idx % WALL_ORDER.length];
        const onWall = room.zone.boards.filter((_, k) => WALL_ORDER[k % WALL_ORDER.length] === wallIdx);
        const j = onWall.indexOf(b);
        const len = wallIdx === 1 || wallIdx === 2 ? ROOM_H : ROOM_W;
        const usable = len - CORNER_MARGIN * 2;
        const t = -usable / 2 + (usable / onWall.length) * (j + 0.5);
        const [x, z] = [
            [room.x + t, room.z - ROOM_H / 2 + STANDEE_GAP],
            [room.x - ROOM_W / 2 + STANDEE_GAP, room.z - t],
        ][wallIdx];
        return {
            ...b,
            id: (0, uuid_1.v4)(),
            roomId: room.id,
            order: idx + 1,
            image: `${IMG}/${def.slug}--${room.zone.slug}--${b.slug}.svg`,
            x: +x.toFixed(2),
            z: +z.toFixed(2),
        };
    }));
    await knex('exhibits').insert(exhibits.map((e) => ({
        id: e.id,
        room_id: e.roomId,
        slug: e.slug,
        title: e.title.th,
        description: e.description.th,
        category: e.category,
        image_urls: JSON.stringify([e.image]),
        video_url: null,
        position_x: e.x,
        position_y: 1.6,
        position_z: e.z,
        display_order: e.order,
    })));
    exhibits.forEach((e) => {
        addTr('exhibit', e.id, 'title', e.title);
        addTr('exhibit', e.id, 'description', e.description);
    });
    // ---------- hotspots ----------
    await knex('hotspots').insert(exhibits.map((e) => ({
        id: (0, uuid_1.v4)(),
        exhibit_id: e.id,
        position_x: e.x,
        position_y: 2.85,
        position_z: e.z,
        title: e.title.th,
        description: e.description.th.slice(0, 250),
        action_type: 'info',
        action_data: JSON.stringify({ exhibit_slug: e.slug }),
        is_active: true,
    })));
    // ---------- tour ----------
    const tourId = (0, uuid_1.v4)();
    await knex('tour_routes').insert({
        id: tourId,
        exhibition_id: exhibitionId,
        slug: def.tour.slug,
        name: def.tour.name.th,
        description: def.tour.description.th,
        room_sequence: JSON.stringify(rooms.map((r, i) => ({
            room_id: r.id,
            exhibit_ids: exhibits.filter((e) => e.roomId === r.id).map((e) => e.id),
            step: i + 1,
        }))),
        duration_minutes: 15,
        difficulty: 'easy',
        is_published: true,
    });
    addTr('tour', tourId, 'name', def.tour.name);
    addTr('tour', tourId, 'description', def.tour.description);
    await knex('translations').insert(translations);
}
/** รายการภาพที่ต้องมีใน public/images/exhibits/rambhai (ใช้สร้างภาพ placeholder) */
function rambhaiImagePlan() {
    return EXHIBITIONS.flatMap((ex) => ex.zones.flatMap((z) => [
        { file: `${z.slug}.svg`, heading: z.name.th, sub: ex.title.th },
        ...z.boards.map((b) => ({
            file: `${ex.slug}--${z.slug}--${b.slug}.svg`,
            heading: b.title.th,
            sub: z.name.th,
        })),
    ]));
}
