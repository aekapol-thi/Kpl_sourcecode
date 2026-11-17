/** ดึง video ID จาก URL YouTube ได้ทุกรูปแบบที่พบบ่อย (youtu.be, watch?v=, /embed/, /shorts/) */
export function getYoutubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1) || null;
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname === '/watch') return u.searchParams.get('v');
      const match = u.pathname.match(/\/(embed|shorts)\/([^/?]+)/);
      if (match) return match[2];
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * สร้าง URL สำหรับฝัง iframe แบบเล่นอัตโนมัติ
 * หมายเหตุ: เบราว์เซอร์อนุญาต autoplay เฉพาะวิดีโอที่ปิดเสียง (mute=1) เท่านั้น
 * ผู้ชมกดปุ่มเปิดเสียงในตัวเล่นของ YouTube เองได้
 */
/** อ่านเวลาเริ่ม/จบ (วินาที) จากลิงก์: ?start=…&end=… หรือ ?t=…s */
export function getYoutubeRange(url: string): { start?: number; end?: number } {
  try {
    const q = new URL(url).searchParams;
    const num = (v: string | null) => {
      const n = v ? parseInt(v, 10) : NaN;
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };
    return { start: num(q.get('start')) ?? num(q.get('t')), end: num(q.get('end')) };
  } catch {
    return {};
  }
}

export function toYoutubeEmbedUrl(url: string, options: { loop?: boolean; autoplay?: boolean } = {}): string | null {
  const id = getYoutubeId(url);
  if (!id) return null;
  const autoplay = options.autoplay ?? true;
  const params = new URLSearchParams({
    autoplay: autoplay ? '1' : '0',
    mute: '1',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
  });
  const { start, end } = getYoutubeRange(url);
  if (start !== undefined) params.set('start', String(start));
  if (end !== undefined) params.set('end', String(end));
  if (options.loop) {
    params.set('loop', '1');
    params.set('playlist', id); // YouTube ต้องใช้ playlist=วนซ้ำวิดีโอเดียว ควบคู่กับ loop=1
  }
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}
