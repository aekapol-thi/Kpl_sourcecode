"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_HISTORY = exports.homeHistorySchema = void 0;
exports.getHomeHistory = getHomeHistory;
exports.saveHomeHistory = saveHomeHistory;
const zod_1 = require("zod");
const db_1 = require("../config/db");
const logger_1 = require("../config/logger");
/**
 * เนื้อหาส่วน "ประวัติของศาลากลางหลังเก่า" บนหน้าแรก — Admin แก้ไขได้จากหน้า Admin (3 ภาษา)
 * ค่าเริ่มต้นด้านล่างอ้างอิงเฉพาะข้อมูลที่ตรวจสอบได้จากบอร์ดนิทรรศการ "เชียงรายในกาลเวลา จากรากอดีต... สู่อนาคตที่ยั่งยืน"
 * (ข้อมูลเฉพาะตัวอาคาร เช่น ปีที่ก่อสร้าง/ผู้ออกแบบ ให้ Admin เติมจากเอกสารทางการ — ระบบไม่คาดเดาให้)
 */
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
const t = (th, en, zh) => ({ th, en, zh });
exports.DEFAULT_HISTORY = {
  "title": {
    "th": "วาระสำคัญ เทิดพระเกียรติสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี",
    "en": "Key Milestones in Honour of Queen Rambhai Barni",
    "zh": "颂扬兰芭碧王后的重要时刻"
  },
  "intro": {
    "th": "พันธกิจหนึ่งของพิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว คือการให้บริการการศึกษาเกี่ยวกับพระราชประวัติและพระราชกรณียกิจของพระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว และสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในโอกาส 120 ปีแห่งวันพระราชสมภพ และ 100 ปีแห่งวันสถาปนาพระบรมราชินี รวมถึงที่องค์การยูเนสโกประกาศยกย่องเป็นบุคคลสำคัญของโลก นิทรรศการนี้จึงเทิดพระเกียรติผ่านนิทรรศการออนไลน์ เพื่อเผยแพร่พระราชประวัติ พระราชกรณียกิจ และพระราชจริยวัตร",
    "en": "One mission of the King Prajadhipok Museum is to provide education on the lives and royal works of King Prajadhipok and Queen Rambhai Barni. On the occasion of the 120th anniversary of her birth and the 100th anniversary of her investiture as Queen Consort — and UNESCO’s recognition of her as a world-significant figure — this online exhibition honours her and shares her life, royal works and conduct.",
    "zh": "拉玛七世博物馆的使命之一，是提供有关国王巴差提帕与兰芭碧王后生平及事迹的教育。值此王后诞辰120周年、册封王后100周年，以及联合国教科文组织褒扬其为世界重要人物之际，本线上展览致敬王后，并传播她的生平、事迹与风范。"
  },
  "highlights": [
    {
      "icon": "📖",
      "title": {
        "th": "เผยแพร่ความรู้ ความเข้าใจ",
        "en": "Sharing knowledge and understanding",
        "zh": "传播知识与理解"
      },
      "text": {
        "th": "เพื่อเผยแพร่ความรู้ ความเข้าใจ เกี่ยวกับพระราชประวัติ พระราชกรณียกิจ และพระราชจริยวัตรในสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7",
        "en": "To share knowledge and understanding of the life, royal works and conduct of Queen Rambhai Barni, Queen Consort of King Rama VII.",
        "zh": "传播并加深人们对拉玛七世王后兰芭碧的生平、事迹与风范的认识与理解。"
      }
    },
    {
      "icon": "👑",
      "title": {
        "th": "เฉลิมพระเกียรติในโอกาสมหามงคล",
        "en": "Honouring a double centenary",
        "zh": "在重大庆典之际致敬"
      },
      "text": {
        "th": "เพื่อเฉลิมพระเกียรติในโอกาสมหามงคล 120 ปีแห่งวันพระราชสมภพ และ 100 ปีแห่งวันสถาปนาพระบรมราชินี",
        "en": "To honour her on the auspicious occasion of the 120th anniversary of her birth and the 100th anniversary of her investiture as Queen Consort.",
        "zh": "在王后诞辰120周年与册封王后100周年的吉庆之际向她致敬。"
      }
    },
    {
      "icon": "🌐",
      "title": {
        "th": "ยูเนสโกประกาศยกย่อง",
        "en": "Recognised by UNESCO",
        "zh": "联合国教科文组织的褒扬"
      },
      "text": {
        "th": "เพื่อเฉลิมพระเกียรติในโอกาสที่องค์การยูเนสโกประกาศยกย่องเป็นบุคคลสำคัญของโลก",
        "en": "To honour her on the occasion of UNESCO’s recognition of her as a world-significant figure.",
        "zh": "在联合国教科文组织褒扬其为世界重要人物之际致敬。"
      }
    }
  ],
  "timeline": [
    {
      "year": {
        "th": "20 ธ.ค. 2567",
        "en": "20 Dec 2024 (B.E. 2567)",
        "zh": "2024年12月20日（佛历2567年）"
      },
      "title": {
        "th": "120 ปี แห่งวันพระราชสมภพ",
        "en": "120th anniversary of her birth",
        "zh": "诞辰120周年"
      },
      "text": {
        "th": "วันครบรอบ 120 ปี แห่งวันพระราชสมภพ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7",
        "en": "The 120th anniversary of the birth of Queen Rambhai Barni, Queen Consort of King Rama VII.",
        "zh": "拉玛七世王后兰芭碧诞辰120周年。"
      }
    },
    {
      "year": {
        "th": "13 พ.ย. 2568",
        "en": "13 Nov 2025 (B.E. 2568)",
        "zh": "2025年11月13日（佛历2568年）"
      },
      "title": {
        "th": "ยูเนสโกมีมติรับรอง",
        "en": "UNESCO adopts the resolution",
        "zh": "联合国教科文组织通过决议"
      },
      "text": {
        "th": "องค์การยูเนสโกในการประชุมสามัญ มีมติรับรองการประกาศยกย่องและร่วมเฉลิมฉลอง ปี 2569 – 2570 บุคคลสำคัญของโลก “วาระ 100 ปี พระราชกรณียกิจด้านการศึกษา การพัฒนาสังคม และความเสมอภาคทางเพศ ของสมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี”",
        "en": "At its General Conference, UNESCO adopted a resolution to honour and join in celebrating, in 2026–2027, the world-significant figure Queen Rambhai Barni on the “100th anniversary of her royal works in education, social development and gender equality”.",
        "zh": "联合国教科文组织大会通过决议，于2026至2027年褒扬并共同庆祝世界重要人物兰芭碧王后——“王后在教育、社会发展与性别平等方面事迹百年”。"
      }
    },
    {
      "year": {
        "th": "25 ก.พ. 2569",
        "en": "25 Feb 2026 (B.E. 2569)",
        "zh": "2026年2月25日（佛历2569年）"
      },
      "title": {
        "th": "100 ปี แห่งวันสถาปนาพระบรมราชินี",
        "en": "100th anniversary of her investiture",
        "zh": "册封王后100周年"
      },
      "text": {
        "th": "วันครบรอบ 100 ปี แห่งวันสถาปนาพระองค์เป็นสมเด็จพระบรมราชินี ในพระราชพิธีบรมราชาภิเษกของพระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว",
        "en": "The 100th anniversary of her investiture as Queen Consort in the coronation ceremony of King Prajadhipok.",
        "zh": "王后在国王巴差提帕加冕大典中被册封为王后100周年。"
      }
    },
    {
      "year": {
        "th": "ส.ค. 2569",
        "en": "Aug 2026 (B.E. 2569)",
        "zh": "2026年8月（佛历2569年）"
      },
      "title": {
        "th": "พิธีเปิดนิทรรศการ",
        "en": "Opening ceremony",
        "zh": "展览开幕仪式"
      },
      "text": {
        "th": "พิธีเปิดนิทรรศการหมุนเวียนออนไลน์ (กำหนดการอาจเปลี่ยนแปลงตามความเหมาะสม)",
        "en": "Opening of the online travelling exhibition (the schedule may change as appropriate).",
        "zh": "线上巡回展览开幕（日程可能视情况调整）。"
      }
    },
    {
      "year": {
        "th": "31 พ.ค. 2570",
        "en": "31 May 2027 (B.E. 2570)",
        "zh": "2027年5月31日（佛历2570年）"
      },
      "title": {
        "th": "สิ้นสุดการจัดแสดง",
        "en": "End of the exhibition",
        "zh": "展览结束"
      },
      "text": {
        "th": "นิทรรศการเปิดให้เข้าชมตั้งแต่เดือนมิถุนายน 2569 จนถึงวันที่ 31 พฤษภาคม 2570 (ระยะเวลาอาจเปลี่ยนแปลงตามความเหมาะสม)",
        "en": "The exhibition is open from June 2026 until 31 May 2027 (the period may change as appropriate).",
        "zh": "展览自2026年6月起开放，至2027年5月31日结束（期间可能视情况调整）。"
      }
    }
  ],
  "source": {
    "th": "ที่มา: ข้อกำหนดขอบเขตงาน (TOR) โครงการนิทรรศการหมุนเวียน พิพิธภัณฑ์พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว",
    "en": "Source: Terms of Reference (TOR) for the travelling exhibition project, King Prajadhipok Museum",
    "zh": "资料来源：拉玛七世博物馆巡回展览项目职责范围（TOR）"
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