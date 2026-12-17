"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_HISTORY = exports.homeHistorySchema = void 0;
exports.getHomeHistory = getHomeHistory;
exports.saveHomeHistory = saveHomeHistory;
const zod_1 = require("zod");
const db_1 = require("../config/db");
const logger_1 = require("../config/logger");
/** เนื้อหาประวัติบนหน้าแรก — Admin แก้ไขได้จากเมนู "หน้าแรก" (3 ภาษา) */
const KEY = 'home.history';
const l3 = zod_1.z.object({ th: zod_1.z.string().max(4000), en: zod_1.z.string().max(4000).default(''), zh: zod_1.z.string().max(4000).default('') });
exports.homeHistorySchema = zod_1.z.object({
    title: l3,
    intro: l3,
    highlights: zod_1.z
        .array(zod_1.z.object({ icon: zod_1.z.string().max(8).default('🏛️'), title: l3, text: l3 }))
        .max(6),
    timeline: zod_1.z.array(zod_1.z.object({ year: l3, title: l3, text: l3 })).max(24),
    source: l3,
});
exports.DEFAULT_HISTORY = {
  "title": {
    "th": "ประวัติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินีในรัชกาลที่ ๗",
    "en": "The Life of Queen Rambhai Barni, Queen Consort of King Rama VII",
    "zh": "拉玛七世王后兰芭碧的生平"
  },
  "intro": {
    "th": "สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินีในรัชกาลที่ ๗ มีพระนามเดิมว่า หม่อมเจ้าหญิงรำไพพรรณี สวัสดิวัตน์ ประสูติเมื่อวันที่ ๒๐ ธันวาคม พ.ศ. ๒๔๔๗ เป็นพระธิดาในสมเด็จพระเจ้าบรมวงศ์เธอ เจ้าฟ้าสวัสดิ์โสภณ กรมพระสวัสดิวัดนวิศิษฎ์",
    "en": "Queen Rambhai Barni, Queen Consort of King Rama VII, was born Her Serene Highness Princess Rambhai Barni Svastivatana on 20 December B.E. 2447 (1904), the daughter of Prince Svasti Sobhana, Krom Phra Svastivatana Visishta.",
    "zh": "兰芭碧王后（拉玛七世王后）原名兰芭碧·斯瓦斯迪瓦塔纳公主殿下，生于佛历2447年（公元1904年）12月20日，是斯瓦斯迪·索帕那亲王（斯瓦斯迪瓦塔纳·维斯西）之女。"
  },
  "highlights": [],
  "timeline": [
    {
      "year": {
        "th": "พ.ศ. 2461",
        "en": "B.E. 2461 (1918)",
        "zh": "佛历2461年（1918年）"
      },
      "title": {
        "th": "อภิเษกสมรส และสถาปนาเป็นพระบรมราชินี",
        "en": "Marriage and investiture as Queen",
        "zh": "成婚与册封王后"
      },
      "text": {
        "th": "ต่อมาทรงอภิเษกสมรสกับสมเด็จพระเจ้าน้องยาเธอ เจ้าฟ้าประชาธิปกศักดิเดชน์ เมื่อวันที่ ๒๖ สิงหาคม พ.ศ. ๒๔๖๑ ณ พระราชวังบางปะอิน เมื่อพระราชสวามีเสด็จขึ้นครองราชย์เป็นพระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว พระองค์จึงได้รับการสถาปนาเป็นสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี",
        "en": "She later married Prince Prajadhipok Sakdidej on 26 August B.E. 2461 (1918) at Bang Pa-In Palace. When her husband ascended the throne as King Prajadhipok (Rama VII), she was invested as Queen Rambhai Barni.",
        "zh": "后来，她于佛历2461年（1918年）8月26日在邦芭茵宫与巴差提帕亲王（沙迪德）成婚。丈夫登基为巴差提帕国王（拉玛七世）后，她被册封为兰芭碧王后。"
      }
    },
    {
      "year": {
        "th": "พ.ศ. 2475",
        "en": "B.E. 2475 (1932)",
        "zh": "佛历2475年（1932年）"
      },
      "title": {
        "th": "พระราชกรณียกิจ และประทับที่ประเทศอังกฤษ",
        "en": "Royal duties, and life in England",
        "zh": "王室事务与旅居英国"
      },
      "text": {
        "th": "พระองค์ทรงปฏิบัติพระราชกรณียกิจเคียงคู่พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว ทั้งด้านการเสด็จเยี่ยมราษฎร การสาธารณสุข การศึกษา และการส่งเสริมงานหัตถกรรม หลังการเปลี่ยนแปลงการปกครอง พ.ศ. ๒๔๗๕ พระองค์เสด็จไปประทับที่ประเทศอังกฤษกับพระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว และเสด็จนิวัติประเทศไทยใน พ.ศ. ๒๔๙๒",
        "en": "She carried out royal duties alongside King Prajadhipok — visiting the people, and supporting public health, education and handicrafts. After the change of government in B.E. 2475 (1932) she went to live in England with the King, and returned to Thailand in B.E. 2492 (1949).",
        "zh": "她与巴差提帕国王并肩履行王室职责，包括探访民众，以及推动公共卫生、教育与手工艺。佛历2475年（1932年）政体变更后，她随国王前往英国居住，并于佛历2492年（1949年）返回泰国。"
      }
    },
    {
      "year": {
        "th": "พ.ศ. 2492",
        "en": "B.E. 2492 (1949)",
        "zh": "佛历2492年（1949年）"
      },
      "title": {
        "th": "สวนบ้านแก้ว จังหวัดจันทบุรี",
        "en": "Suan Ban Kaeo, Chanthaburi",
        "zh": "尖竹汶府“玻璃园”"
      },
      "text": {
        "th": "ภายหลังเสด็จนิวัติประเทศไทย พระองค์ประทับและทรงพัฒนาพื้นที่ สวนบ้านแก้ว จังหวัดจันทบุรี ให้เป็นแหล่งเกษตรกรรมและงานหัตถกรรม ทรงส่งเสริมการทำสวน การเลี้ยงสัตว์ และการทอเสื่อจันทบูร ซึ่งเป็นที่รู้จักในชื่อ “เสื่อสมเด็จ” นอกจากนี้ยังทรงสนับสนุนโรงพยาบาลพระปกเกล้า วิทยาลัยพยาบาลพระปกเกล้า และการจัดตั้งมหาวิทยาลัยราชภัฏรำไพพรรณี",
        "en": "After returning to Thailand she lived at, and developed, Suan Ban Kaeo in Chanthaburi into a centre of farming and handicrafts, promoting gardening, animal husbandry and the weaving of Chanthaburi mats, known as “the Queen’s mats” (Suea Somdet). She also supported Phrapokklao Hospital, Phrapokklao Nursing College and the founding of Rambhai Barni Rajabhat University.",
        "zh": "回国后，她居住并开发尖竹汶府的“玻璃园”，使之成为农业与手工艺基地，推广园艺、畜牧和尖竹汶织席，该席被称为“王后席”。她还支持巴差提帕医院、巴差提帕护理学院以及兰芭碧皇家大学的创办。"
      }
    },
    {
      "year": {
        "th": "พ.ศ. 2527",
        "en": "B.E. 2527 (1984)",
        "zh": "佛历2527年（1984年）"
      },
      "title": {
        "th": "เสด็จสวรรคต",
        "en": "Her passing",
        "zh": "逝世"
      },
      "text": {
        "th": "สมเด็จพระนางเจ้ารำไพพรรณีเสด็จสวรรคตเมื่อวันที่ ๒๒ พฤษภาคม พ.ศ. ๒๕๒๗ สิริพระชนมายุ ๗๙ พรรษา พระองค์ได้รับการยกย่องในฐานะพระบรมราชินีผู้ทรงอุทิศพระองค์เพื่อการพัฒนาสังคม การเกษตร การศึกษา และคุณภาพชีวิตของประชาชนไทย",
        "en": "Queen Rambhai Barni passed away on 22 May B.E. 2527 (1984), aged 79. She is revered as a queen who devoted herself to social development, agriculture, education and the quality of life of the Thai people.",
        "zh": "兰芭碧王后于佛历2527年（1984年）5月22日逝世，享年79岁。她被尊为一位毕生致力于社会发展、农业、教育与泰国民众生活品质的王后。"
      }
    }
  ],
  "source": {
    "th": "แหล่งข้อมูล: กรมประชาสัมพันธ์ — https://region2.prd.go.th/th/content/category/detail/id/9/iid/478292",
    "en": "Source: Public Relations Department — https://region2.prd.go.th/th/content/category/detail/id/9/iid/478292",
    "zh": "资料来源：政府公共关系厅 — https://region2.prd.go.th/th/content/category/detail/id/9/iid/478292"
  }
};
function parse(raw) {
    if (!raw)
        return null;
    try {
        const r = exports.homeHistorySchema.safeParse(JSON.parse(raw));
        return r.success ? r.data : null;
    }
    catch {
        return null;
    }
}
/** เนื้อหาที่ Admin บันทึกไว้ (ถ้าไม่มี ใช้ค่าเริ่มต้น) */
async function getHomeHistory() {
    try {
        const row = await (0, db_1.db)('app_settings').where({ key: KEY }).first('value');
        const saved = parse(row?.value);
        if (saved)
            return { content: saved, custom: true };
    }
    catch (err) {
        logger_1.logger.warn(`home history read failed: ${err.message}`);
    }
    return { content: exports.DEFAULT_HISTORY, custom: false };
}
async function saveHomeHistory(content) {
    await db_1.db.transaction(async (trx) => {
        await trx('app_settings').where({ key: KEY }).del();
        // null = กลับไปใช้ค่าเริ่มต้น
        if (content)
            await trx('app_settings').insert({ key: KEY, value: JSON.stringify(content), updated_at: new Date() });
    });
}
//# sourceMappingURL=homeContentService.js.map