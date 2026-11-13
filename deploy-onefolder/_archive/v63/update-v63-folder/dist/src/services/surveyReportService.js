"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildSurveyReport = buildSurveyReport;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const pdfkit_1 = __importDefault(require("pdfkit"));
const db_1 = require("../config/db");
const surveyService_1 = require("./surveyService");
const FONT_DIR_CANDIDATES = [
    node_path_1.default.join(process.cwd(), 'assets', 'fonts'),
    node_path_1.default.join(__dirname, '..', '..', 'assets', 'fonts'),
    node_path_1.default.join(__dirname, '..', '..', '..', 'assets', 'fonts'),
];
function fontPath(file) {
    for (const dir of FONT_DIR_CANDIDATES) {
        const p = node_path_1.default.join(dir, file);
        if (node_fs_1.default.existsSync(p))
            return p;
    }
    throw new Error(`ไม่พบไฟล์ฟอนต์ ${file} (assets/fonts)`);
}
const C = {
    purple: '#832d51',
    purpleSoft: '#fbeef4',
    gold: '#b0456d',
    goldBar: '#ea6993',
    track: '#f6e3ec',
    text: '#222222',
    gray: '#666666',
    line: '#e6c9d8',
};
const TXT = {
    th: {
        report: 'รายงานสรุปผลแบบสอบถาม',
        period: 'ช่วงเวลาของข้อมูล',
        allTime: 'ทุกช่วงเวลา',
        respondents: 'จำนวนผู้ตอบแบบสอบถาม',
        persons: 'คน',
        created: 'วันที่จัดทำรายงาน',
        avgAll: 'คะแนนเฉลี่ยรวม (ข้อให้คะแนน)',
        s1: '1. ภาพรวมผลการสำรวจ',
        s2: '2. ผลการตอบรายข้อ',
        s3: '3. ข้อคิดเห็นและข้อเสนอแนะ',
        colNo: 'ข้อ',
        colQ: 'คำถาม',
        colAvg: 'ค่าเฉลี่ย',
        colN: 'ผู้ตอบ',
        answered: 'ตอบ {n} จาก {t} คน',
        star: 'ดาว',
        types: { rating: 'ให้คะแนน 1–5', single: 'เลือกตอบข้อเดียว', multi: 'เลือกตอบได้หลายข้อ', yesno: 'ใช่ / ไม่ใช่', text: 'ข้อความอิสระ' },
        none: 'ยังไม่มีผู้ตอบแบบสอบถามในช่วงเวลานี้',
        noRating: 'ไม่มีคำถามแบบให้คะแนน',
        noComments: 'ไม่มีข้อคิดเห็น',
        shown: 'แสดง {n} จาก {t} รายการล่าสุด',
        anon: 'ข้อมูลทั้งหมดเก็บแบบไม่ระบุตัวตน (ไม่เก็บชื่อ อีเมล เบอร์โทรศัพท์ หรือ IP ของผู้ตอบ)',
        page: 'หน้า',
        of: 'จาก',
        system: 'ระบบนิทรรศการเสมือนจริง',
        to: 'ถึง',
    },
    en: {
        report: 'Survey Summary Report',
        period: 'Data period',
        allTime: 'All time',
        respondents: 'Respondents',
        persons: '',
        created: 'Report date',
        avgAll: 'Overall average (rating questions)',
        s1: '1. Overview',
        s2: '2. Results by question',
        s3: '3. Comments and suggestions',
        colNo: 'No.',
        colQ: 'Question',
        colAvg: 'Average',
        colN: 'Answers',
        answered: '{n} of {t} answered',
        star: 'star',
        types: { rating: 'Rating 1–5', single: 'Single choice', multi: 'Multiple choice', yesno: 'Yes / No', text: 'Free text' },
        none: 'No responses in this period yet',
        noRating: 'No rating questions',
        noComments: 'No comments',
        shown: 'Showing the latest {n} of {t}',
        anon: 'All responses are anonymous (no name, e-mail, phone number or IP address is collected).',
        page: 'Page',
        of: 'of',
        system: 'Virtual Exhibition System',
        to: 'to',
    },
};
const pickL = (v, lang) => (lang === 'en' ? v.en.trim() || v.th : v.th);
const segmenter = new Intl.Segmenter('th', { granularity: 'word' });
/** ตัดบรรทัดตามความกว้างจริงของฟอนต์ ทีละคำ (รองรับย่อหน้าหลายบรรทัดด้วย \n) */
function wrap(doc, str, width) {
    const out = [];
    for (const para of str.replace(/\r/g, '').split('\n')) {
        if (!para.trim()) {
            out.push('');
            continue;
        }
        let line = '';
        for (const { segment } of segmenter.segment(para)) {
            const next = line + segment;
            if (doc.widthOfString(next.trimEnd()) <= width || !line) {
                line = next;
                // คำเดียวยาวเกินบรรทัด: ตัดตามตัวอักษร
                while (doc.widthOfString(line) > width && line.length > 1) {
                    let cut = line.length - 1;
                    while (cut > 1 && doc.widthOfString(line.slice(0, cut)) > width)
                        cut -= 1;
                    out.push(line.slice(0, cut));
                    line = line.slice(cut);
                }
            }
            else {
                out.push(line.trimEnd());
                line = segment.trimStart();
            }
        }
        if (line.trim())
            out.push(line.trimEnd());
    }
    return out;
}
async function buildSurveyReport(range, lang = 'th') {
    const L = TXT[lang];
    const { survey, summary } = await (0, surveyService_1.summarize)(range, 40);
    // ชื่อโครงการ (ครอบคลุมทุกนิทรรศการบนเว็บ) — ใช้ชื่อเดียวกับหน้าแรก ไม่ใช้ชื่อนิทรรศการแรกในฐานข้อมูล
    const exTitle = lang === 'en'
        ? 'In Honour of Queen Rambhai Barni, Queen Consort of King Rama VII'
        : 'เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี พระบรมราชินี ในรัชกาลที่ 7';
    const exShort = lang === 'en' ? 'In Honour of Queen Rambhai Barni' : 'เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี';
    const doc = new pdfkit_1.default({
        size: 'A4',
        margins: { top: 54, bottom: 70, left: 54, right: 54 },
        bufferPages: true,
        info: { Title: `${L.report} — ${pickL(survey.title, lang)}`, Author: L.system, Subject: exTitle },
    });
    doc.registerFont('r', fontPath('BaiJamjuree-Regular.ttf'));
    doc.registerFont('m', fontPath('BaiJamjuree-Medium.ttf'));
    doc.registerFont('sb', fontPath('BaiJamjuree-SemiBold.ttf'));
    doc.registerFont('b', fontPath('BaiJamjuree-Bold.ttf'));
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    const done = new Promise((resolve, reject) => {
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
    });
    const M = 54;
    const W = doc.page.width - M * 2;
    const bottom = () => doc.page.height - 70;
    let y = M;
    const lh = (size) => size * 1.5;
    /** เขียนข้อความหลายบรรทัด คืนความสูงรวม */
    const para = (str, x, width, o = {}) => {
        const size = o.size ?? 11;
        doc.font(o.font ?? 'r').fontSize(size).fillColor(o.color ?? C.text);
        const lines = wrap(doc, str, width);
        lines.forEach((ln, i) => {
            doc.text(ln, x, y + i * lh(size), { width, align: o.align ?? 'left', lineBreak: false });
        });
        return lines.length * lh(size);
    };
    const heightOf = (str, width, size, font = 'r') => {
        doc.font(font).fontSize(size);
        return wrap(doc, str, width).length * lh(size);
    };
    const ensure = (h) => {
        if (y + h > bottom()) {
            doc.addPage();
            y = M;
        }
    };
    const fmtDate = (d) => new Date(d).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const pct = (n, t) => (t > 0 ? Math.round((n / t) * 1000) / 10 : 0);
    // ---------- หัวรายงาน ----------
    doc.rect(0, 0, doc.page.width, 14).fill(C.purple);
    doc.rect(0, 14, doc.page.width, 3).fill(C.goldBar);
    y = 44;
    y += para(L.report, M, W, { font: 'b', size: 24, color: C.purple, align: 'center' });
    y += para(pickL(survey.title, lang), M, W, { font: 'sb', size: 15, align: 'center' });
    if (exTitle)
        y += para(exTitle, M, W, { size: 11, color: C.gray, align: 'center' });
    y += 8;
    doc.moveTo(M + W * 0.3, y).lineTo(M + W * 0.7, y).lineWidth(1).strokeColor(C.goldBar).stroke();
    y += 14;
    // ---------- กรอบข้อมูลสรุป ----------
    const rated = summary.questions.filter((q) => q.type === 'rating' && q.answered > 0);
    const overall = rated.length ? rated.reduce((s, q) => s + (q.average ?? 0), 0) / rated.length : null;
    const periodText = range.from || range.to
        ? `${range.from ? fmtDate(range.from) : '…'} ${L.to} ${range.to ? fmtDate(range.to) : '…'}`
        : summary.firstAt && summary.lastAt
            ? `${L.allTime} (${fmtDate(summary.firstAt)} ${L.to} ${fmtDate(summary.lastAt)})`
            : L.allTime;
    const info = [
        [L.period, periodText],
        [L.respondents, `${summary.total.toLocaleString(lang === 'th' ? 'th-TH' : 'en-US')} ${L.persons}`.trim()],
        [L.created, fmtDate(new Date())],
        [L.avgAll, overall === null ? '–' : `${overall.toFixed(2)} / 5`],
    ];
    const colW = (W - 54) / 2; // 18 ขอบซ้าย + 18 ช่องไฟ + 18 ขอบขวา
    const rowsH = [0, 1].map((r) => Math.max(...[0, 1].map((c) => {
        const [k, v] = info[r * 2 + c];
        return heightOf(k, colW, 9.5) + heightOf(v, colW, 12, 'sb');
    })));
    const boxH = rowsH[0] + rowsH[1] + 34;
    ensure(boxH + 10);
    doc.roundedRect(M, y, W, boxH, 8).fillAndStroke(C.purpleSoft, C.line);
    let by = y + 12;
    for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 2; c += 1) {
            const [k, v] = info[r * 2 + c];
            const x = M + 18 + c * (colW + 18);
            const saveY = y;
            y = by;
            const h1 = para(k, x, colW, { size: 9.5, color: C.gray });
            y = by + h1;
            para(v, x, colW, { font: 'sb', size: 12, color: C.purple });
            y = saveY;
        }
        by += rowsH[r] + 10;
    }
    y += boxH + 20;
    const heading = (s) => {
        ensure(40);
        y += para(s, M, W, { font: 'b', size: 14, color: C.purple });
        doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.8).strokeColor(C.goldBar).stroke();
        y += 10;
    };
    if (summary.total === 0) {
        para(L.none, M, W, { size: 12, color: C.gray, align: 'center' });
        y += 30;
    }
    else {
        // ---------- 1. ภาพรวม ----------
        heading(L.s1);
        if (rated.length === 0) {
            y += para(L.noRating, M, W, { color: C.gray }) + 8;
        }
        else {
            const cNo = 34;
            const cAvg = 84;
            const cN = 56;
            const cQ = W - cNo - cAvg - cN;
            ensure(30);
            doc.rect(M, y, W, 24).fill(C.purple);
            const saveY = y;
            y = saveY + 4;
            para(L.colNo, M, cNo, { font: 'sb', size: 10.5, color: '#ffffff', align: 'center' });
            para(L.colQ, M + cNo + 6, cQ - 6, { font: 'sb', size: 10.5, color: '#ffffff' });
            para(L.colAvg, M + cNo + cQ, cAvg, { font: 'sb', size: 10.5, color: '#ffffff', align: 'center' });
            para(L.colN, M + cNo + cQ + cAvg, cN, { font: 'sb', size: 10.5, color: '#ffffff', align: 'center' });
            y = saveY + 24;
            rated.forEach((q, i) => {
                const no = summary.questions.findIndex((x) => x.id === q.id) + 1;
                const rh = Math.max(heightOf(pickL(q.text, lang), cQ - 6, 10.5), 20) + 8;
                ensure(rh);
                if (i % 2 === 0)
                    doc.rect(M, y, W, rh).fill('#fdf6f9');
                const top = y;
                y = top + 4;
                para(String(no), M, cNo, { size: 10.5, align: 'center' });
                para(pickL(q.text, lang), M + cNo + 6, cQ - 6, { size: 10.5 });
                para(`${(q.average ?? 0).toFixed(2)} / 5`, M + cNo + cQ, cAvg, { font: 'sb', size: 10.5, color: C.purple, align: 'center' });
                para(String(q.answered), M + cNo + cQ + cAvg, cN, { size: 10.5, align: 'center' });
                y = top + rh;
            });
            doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.6).strokeColor(C.line).stroke();
            y += 18;
        }
        // ---------- 2. ผลรายข้อ ----------
        const chartQs = summary.questions.filter((q) => q.type !== 'text');
        if (chartQs.length) {
            heading(L.s2);
            chartQs.forEach((q) => {
                const no = summary.questions.findIndex((x) => x.id === q.id) + 1;
                drawQuestion(q, no);
            });
        }
        // ---------- 3. ความคิดเห็น ----------
        const textQs = summary.questions.filter((q) => q.type === 'text');
        if (textQs.length) {
            heading(L.s3);
            textQs.forEach((q) => {
                const no = summary.questions.findIndex((x) => x.id === q.id) + 1;
                ensure(60);
                y += para(`${L.colNo} ${no}  ${pickL(q.text, lang)}`, M, W, { font: 'sb', size: 11.5 });
                const total = q.commentTotal ?? 0;
                if (!q.comments?.length) {
                    y += para(L.noComments, M + 8, W - 8, { size: 10.5, color: C.gray }) + 8;
                    return;
                }
                y += para(L.shown.replace('{n}', String(q.comments.length)).replace('{t}', String(total)), M, W, { size: 9.5, color: C.gray }) + 2;
                q.comments.forEach((cm) => {
                    const body = cm.text.length > 700 ? `${cm.text.slice(0, 700)}…` : cm.text;
                    const h = heightOf(body, W - 26, 10.5) + 20;
                    ensure(h);
                    doc.circle(M + 8, y + 8, 2).fill(C.goldBar);
                    const top = y;
                    y = top;
                    para(body, M + 20, W - 26, { size: 10.5 });
                    y = top + heightOf(body, W - 26, 10.5);
                    y += para(fmtDate(cm.at), M + 20, W - 26, { size: 8.5, color: C.gray }) + 6;
                });
                y += 6;
            });
        }
    }
    y += 4;
    ensure(30);
    para(L.anon, M, W, { size: 9, color: C.gray });
    // ---------- ส่วนท้ายทุกหน้า ----------
    const range2 = doc.bufferedPageRange();
    for (let i = 0; i < range2.count; i += 1) {
        doc.switchToPage(range2.start + i);
        const bm = doc.page.margins.bottom;
        doc.page.margins.bottom = 0; // เขียนในขอบล่างได้โดยไม่ให้ขึ้นหน้าใหม่
        const fy = doc.page.height - 48;
        doc.moveTo(M, fy - 6).lineTo(M + W, fy - 6).lineWidth(0.6).strokeColor(C.line).stroke();
        doc.font('r').fontSize(9).fillColor(C.gray);
        doc.text(`${L.system} · ${exShort}`.slice(0, 90), M, fy, { width: W - 90, lineBreak: false });
        doc.text(`${L.page} ${i + 1} ${L.of} ${range2.count}`, M + W - 90, fy, { width: 90, align: 'right', lineBreak: false });
        doc.page.margins.bottom = bm;
    }
    doc.end();
    return done;
    // -------------------------------------------------------------------------
    function drawQuestion(q, no) {
        const title = `${L.colNo} ${no}  ${pickL(q.text, lang)}`;
        const meta = `${L.types[q.type]} · ${L.answered.replace('{n}', String(q.answered)).replace('{t}', String(summary.total))}`;
        const titleH = heightOf(title, W, 11.5, 'sb');
        const metaH = heightOf(meta, W, 9.5);
        if (q.type === 'rating') {
            const need = titleH + metaH + 8 + 5 * 20 + 12;
            ensure(need);
            y += para(title, M, W, { font: 'sb', size: 11.5 });
            y += para(meta, M, W, { size: 9.5, color: C.gray }) + 6;
            const top = y;
            // ค่าเฉลี่ยตัวใหญ่
            const saveY = y;
            y = top + 14;
            para((q.average ?? 0).toFixed(2), M, 110, { font: 'b', size: 30, color: C.purple, align: 'center' });
            y = top + 56;
            para('/ 5', M, 110, { size: 11, color: C.gray, align: 'center' });
            y = saveY;
            const barX = M + 170;
            const barW = W - 170 - 96;
            const total = q.answered;
            for (let s = 5; s >= 1; s -= 1) {
                const n = q.distribution?.[s - 1] ?? 0;
                const rowY = y;
                y = rowY;
                para(`${s} ${L.star}`, M + 118, 46, { size: 10, align: 'right' });
                doc.roundedRect(barX, rowY + 5, barW, 10, 5).fill(C.track);
                if (n > 0)
                    doc.roundedRect(barX, rowY + 5, Math.max(8, (barW * n) / Math.max(1, total)), 10, 5).fill(C.goldBar);
                y = rowY;
                para(`${n} (${pct(n, total)}%)`, barX + barW + 8, 88, { size: 10 });
                y = rowY + 20;
            }
            y += 12;
            return;
        }
        const opts = q.options ?? [];
        const labelW = 200;
        const barX = M + labelW + 12;
        const barW = W - labelW - 12 - 96;
        const rows = opts.map((o) => Math.max(heightOf(pickL(o.text, lang), labelW, 10.5), 20) + 4);
        const need = titleH + metaH + 8 + rows.reduce((a, b) => a + b, 0) + 12;
        ensure(Math.min(need, bottom() - M));
        y += para(title, M, W, { font: 'sb', size: 11.5 });
        y += para(meta, M, W, { size: 9.5, color: C.gray }) + 6;
        const base = q.type === 'multi' ? Math.max(1, q.answered) : Math.max(1, q.answered);
        opts.forEach((o, i) => {
            ensure(rows[i]);
            const rowY = y;
            para(pickL(o.text, lang), M, labelW, { size: 10.5 });
            y = rowY;
            doc.roundedRect(barX, rowY + 5, barW, 10, 5).fill(C.track);
            if (o.count > 0)
                doc.roundedRect(barX, rowY + 5, Math.max(8, (barW * o.count) / base), 10, 5).fill(C.goldBar);
            para(`${o.count} (${pct(o.count, base)}%)`, barX + barW + 8, 88, { size: 10 });
            y = rowY + rows[i];
        });
        y += 12;
    }
}
//# sourceMappingURL=surveyReportService.js.map