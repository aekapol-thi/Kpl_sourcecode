/** ตัดบรรทัดข้อความบนผืนผ้าใบ (canvas) ที่รอยต่อคำ — ใช้ร่วมกันระหว่างป้ายชื่อโซนและป้ายคำบรรยายภาพ */

/**
 * ชื่อเฉพาะ/วลีที่ห้ามตัดกลาง — ตัวตัดคำของเบราว์เซอร์ไม่รู้จักชื่อเฉพาะจึงแตกเป็นเศษ (เช่น ยู|เนส|โก) ต้องกำหนดเอง
 * เรียงจากยาวไปสั้นตอนค้นหา (เพิ่มชื่อใหม่ต่อท้ายได้เลย)
 */
export const NO_SPLIT = [
  'สมเด็จพระนางเจ้ารำไพพรรณี', 'สมเด็จพระศรีพัชรินทราบรมราชินีนาถ', 'สมเด็จพระนางเจ้า', 'รำไพพรรณี', 'หม่อมเจ้าหญิง', 'พระองค์เจ้าอาภาพรรณี',
  'พระเจ้าวรวงศ์เธอ', 'เจ้าฟ้าประชาธิปกฯ', 'พระบาทสมเด็จพระปกเกล้าเจ้าอยู่หัว', 'พระปกเกล้าเจ้าอยู่หัว', 'พระปกเกล้า', 'พระมหากษัตริย์',
  'พระบรมราชสวามี', 'พระบรมราชินีนาถ', 'พระบรมราชินี', 'บรมราชาภิเษก', 'พระบรมอัฐิ', 'พระราชกรณียกิจ', 'พระราชพิธี', 'พระราชทาน', 'พระราชฐาน',
  'พระฉายาลักษณ์', 'พระที่นั่งวโรภาสพิมาน', 'พระตำหนัก', 'พระหัตถ์', 'พระมารดา', 'พระบิดา', 'พระเชษฐา', 'พระอนุชา', 'พระชนมชีพ', 'พระบารมี', 'พระองค์เอง',
  'สวัสดิวัตน์', 'สวนบ้านแก้ว', 'วังศุโขทัย', 'วังพญาไท', 'พญาไท', 'ยูเนสโก', 'จันทบุรี', 'หัวหิน', 'โรงพยาบาล', 'พิพิธภัณฑ์', 'มูลนิธิ', 'ทอเสื่อ', 'ทอผ้า',
  'เกศากันต์', 'ประชาธิปก', 'ศรีพัชรินทรา', 'หัตถกรรม', 'ฝรั่งเศส', 'อนุสาวรีย์', 'เสด็จฯ', 'ปกฯ', 'วิทยาลัย', 'อเมริกา', 'ญี่ปุ่น', 'ต่างแดน', 'รัชกาล',
  'ช้างชมพู', 'รองเท้านารี', 'บุหรง', 'แวนด้า', 'บัวควีน', 'ควีน', 'พระมิ่งขวัญ', 'พระศรีพัชรินทรา', 'พระประชาธิปก',
].sort((x, y) => y.length - x.length);
const NO_SPLIT_RE = new RegExp(
  // รูปแบบมีตัวเลข (ยาวกว่า) ต้องมาก่อนชื่อเฉพาะ เพื่อให้ "รัชกาลที่ 7" ไม่ถูกจับแค่ "รัชกาล"
  ['รัชกาลที่\\s?\\d+', '\\d+\\s?ปี', '\\(\\s?\\d+\\s?\\)', ...NO_SPLIT.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))].join('|'),
  'g'
);
/** คำสั้นที่เป็นคำจริง ไม่ต้องนำไปรวมกับคำข้างเคียง */
const SHORT_WORDS = new Set(['ที่', 'ใน', 'ของ', 'และ', 'ทรง', 'ได้', 'จาก', 'สู่', 'แด่', 'ถึง', 'ณ', 'ก', 'ฯ', 'ๆ', 'ปี', 'หอ', 'ทอ', 'กับ', 'ด้วย', 'เป็น', 'ตาม', 'คู่', 'ไป', 'มา']);

/**
 * แบ่งข้อความเป็นหน่วยสำหรับตัดบรรทัด (ไทย/จีน/อังกฤษ):
 *  1) ชื่อเฉพาะ/วลีใน NO_SPLIT และตัวเลขกำกับ (รัชกาลที่ 7, 100 ปี, (1)) เป็นหน่วยเดียว
 *  2) ส่วนที่เหลือแบ่งด้วย Intl.Segmenter แล้วรวมเศษคำสั้น ๆ (1–2 ตัวอักษร ที่ไม่ใช่คำจริง) เข้ากับคำข้างเคียง
 *  3) วรรคตอนปิดต่อท้ายคำก่อนหน้า ไม่ขึ้นต้นบรรทัด
 */
export function wordSegments(txt: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  const pieces: Array<{ t: string; fixed: boolean }> = [];
  let last = 0;
  for (const m of txt.matchAll(NO_SPLIT_RE)) {
    if (m.index! > last) pieces.push({ t: txt.slice(last, m.index), fixed: false });
    pieces.push({ t: m[0], fixed: true });
    last = m.index! + m[0].length;
  }
  if (last < txt.length) pieces.push({ t: txt.slice(last), fixed: false });

  const out: string[] = [];
  let carry = ''; // เศษที่ยังไม่มีคำก่อนหน้าให้รวม
  const push = (u: string) => {
    out.push(carry + u);
    carry = '';
  };
  for (const piece of pieces) {
    if (piece.fixed) {
      push(piece.t);
      continue;
    }
    const lang = /[\u0E00-\u0E7F]/.test(piece.t) ? 'th' : /[\u4e00-\u9fff]/.test(piece.t) ? 'zh' : 'en';
    const parts = Seg ? [...new Seg(lang, { granularity: 'word' }).segment(piece.t)].map((x) => x.segment) : lang === 'en' ? piece.t.split(/(?<=\s)/) : [...piece.t];
    for (const seg of parts) {
      const k = seg.trim();
      if (/^[ๆฯ,.;:!?)\]”’、。，！？]/.test(seg) && out.length) out[out.length - 1] += seg; // วรรคตอนปิด/ไม้ยมก
      else if (/^[(\[“‘]$/.test(k)) carry += seg; // วรรคตอนเปิด ติดกับคำถัดไป
      else if (lang === 'th' && k && [...k].length <= 2 && /[\u0E00-\u0E7F]/.test(k) && !SHORT_WORDS.has(k)) {
        // เศษคำ (ชื่อที่ตัวตัดคำไม่รู้จัก): รวมเข้ากับคำก่อนหน้าถ้ามี ไม่เช่นนั้นถือไว้รวมกับคำถัดไป
        if (out.length && out[out.length - 1].trim() && !/\s$/.test(out[out.length - 1])) out[out.length - 1] += seg;
        else carry += seg;
      } else push(seg);
    }
  }
  if (carry) out.push(carry);
  return out;
}

/**
 * ตัดข้อความเป็นไม่เกิน maxLines บรรทัดให้ "บรรทัดที่ยาวที่สุดสั้นที่สุด" (สมดุลสวยงาม) โดยตัดที่รอยต่อคำ
 * คืน null ถ้ายังมีบรรทัดกว้างเกิน maxW ที่ฟอนต์ปัจจุบัน
 */
export function wrapBalanced(ctx: CanvasRenderingContext2D, txt: string, maxW: number, maxLines: number): string[] | null {
  const seg = wordSegments(txt.trim());
  const n = seg.length;
  const width = (i: number, j: number) => ctx.measureText(seg.slice(i, j).join('').trim()).width;
  // dp[k][i] = ค่า "ความกว้างบรรทัดยาวสุด" ต่ำสุดเมื่อตัดคำ i..n เป็น k บรรทัด
  const memo = new Map<string, { cost: number; cut: number }>();
  const best = (i: number, k: number): { cost: number; cut: number } => {
    const key = i + ':' + k;
    const hit = memo.get(key);
    if (hit) return hit;
    let res: { cost: number; cut: number };
    if (k === 1) res = { cost: width(i, n), cut: n };
    else {
      res = { cost: Infinity, cut: n };
      for (let j = i + 1; j < n; j++) {
        // เลี่ยงจบบรรทัดด้วยคำนำหน้า (พระ ทรง และ ของ ฯลฯ) ที่ควรอยู่กับคำถัดไป — ลงโทษคะแนนแต่ยังตัดได้ถ้าจำเป็น
        const dangling = NO_END.has(seg[j - 1].trim()) ? maxW * 0.3 : 0;
        // ตัดตรงช่องว่างในชื่อเดิมก่อน (เช่น ก่อน "ในรัชกาลที่ 7") — ตัดกลางวลีต้องมีโทษเล็กน้อย
        const atSpace = /^\s*$/.test(seg[j - 1]) || /^\s*$/.test(seg[j]) || /\s$/.test(seg[j - 1]);
        const c = Math.max(width(i, j), best(j, k - 1).cost) + dangling + (atSpace ? 0 : maxW * 0.12);
        if (c < res.cost) res = { cost: c, cut: j };
      }
      const one = width(i, n); // ใช้บรรทัดน้อยกว่าก็ได้ถ้าพอดี
      if (one <= res.cost) res = { cost: one, cut: n };
    }
    memo.set(key, res);
    return res;
  };
  const lines: string[] = [];
  let i = 0;
  let k = Math.min(maxLines, Math.max(1, n));
  while (i < n) {
    const { cut } = best(i, k);
    lines.push(seg.slice(i, cut).join('').trim());
    i = cut;
    k = Math.max(1, k - 1);
  }
  const out = lines.filter(Boolean);
  // ตรวจความกว้างจริงของทุกบรรทัด (คะแนนในตารางรวมโทษการตัดแล้ว จึงวัดซ้ำที่นี่)
  return out.every((l) => ctx.measureText(l).width <= maxW) ? out : null;
}

/** คำที่ไม่ควรอยู่ท้ายบรรทัด (คำนำหน้า/คำเชื่อม) */
const NO_END = new Set(['พระ', 'ทรง', 'และ', 'ของ', 'ใน', 'ที่', 'แห่ง', 'ราช', 'สมเด็จ', 'หม่อมเจ้า', 'the', 'of', 'and', 'a', 'in']);
