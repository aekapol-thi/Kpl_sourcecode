import { describe, expect, it } from 'vitest';
import { wordSegments, NO_SPLIT } from './textWrap';

// ชื่อภาพจริงจากข้อมูลนิทรรศการ (ไฟล์ JS ของ backend ที่ส่งมอบ ไม่มีไฟล์ type)
// @ts-expect-error ไม่มี type declaration
const mod = (await import('../../../deploy-windows/dist/src/content/rambhai.photos.js')) as Record<string, unknown>;
const PHOTOS = (mod.PHOTOS ?? (mod.default as Record<string, unknown>).PHOTOS) as Array<{ id: string; title: { th: string } }>;

describe('ตัดคำบนป้าย (wordSegments)', () => {
  it('ชื่อเฉพาะที่ตัวตัดคำของเบราว์เซอร์ไม่รู้จัก ไม่ถูกแตกเป็นเศษ', () => {
    expect(wordSegments('ยูเนสโก ร่วมเฉลิมฉลอง 100 ปี')).toContain('ยูเนสโก');
    expect(wordSegments('หม่อมเจ้าหญิงรำไพพรรณี สวัสดิวัตน์')).toContain('สวัสดิวัตน์');
    expect(wordSegments('สวนบ้านแก้ว จังหวัดจันทบุรี')).toContain('สวนบ้านแก้ว');
    expect(wordSegments('เสด็จฯ ชวา (1)')).toContain('(1)');
    expect(wordSegments('พระบรมราชินีในรัชกาลที่ 7')).toContain('รัชกาลที่ 7');
  });

  it('ไม่เหลือเศษคำสั้นๆ ที่ไม่ใช่คำจริงในชื่อภาพทั้ง 59 ภาพ', () => {
    const bad: string[] = [];
    for (const p of PHOTOS) {
      for (const seg of wordSegments(p.title.th)) {
        const k = seg.trim();
        if (/^[ะ-ฺ็-๎]/.test(k)) bad.push(`${p.id}: ${k}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('รายการ NO_SPLIT ไม่ซ้ำและไม่ว่าง', () => {
    expect(new Set(NO_SPLIT).size).toBe(NO_SPLIT.length);
    expect(NO_SPLIT.every((w) => w.length > 1)).toBe(true);
  });
});
