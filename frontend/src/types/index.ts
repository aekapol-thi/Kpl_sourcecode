export type Language = 'th' | 'en' | 'zh';

/** หน้าต่างที่ Admin วางเอง: ผนัง · ตำแหน่งตามแนวผนัง (เมตรจากกึ่งกลาง) · ความกว้าง (เมตร) */
export interface WindowDef {
  id?: string;
  wall: number;
  offset: number;
  width: number;
}

/** ประตูของห้อง: ผนัง (0=หลัง 1=ซ้าย 2=ขวา 3=หน้า) · t = ตำแหน่งตามแนวผนังเป็นเมตรจากกึ่งกลาง · ห้องปลายทาง */
export interface DoorDef {
  id?: string;
  wall: number;
  offset: number;
  to_room_id: string;
}

export interface Room {
  id: string;
  exhibition_id: string;
  slug: string;
  name: string;
  description: string | null;
  floor_level: number;
  position_x: number;
  position_y: number;
  position_z: number;
  size_width: number;
  size_height: number;
  thumbnail_url: string | null;
  display_order: number;
  exhibit_count?: number;
  /** 'arched' | 'timber' สำหรับห้องที่ Admin สร้างเอง (ห้องตัวอย่างเป็น null) */
  room_style?: string | null;
  is_custom?: boolean;
  /** ซุ้มโค้ง/หน้าต่างบนผนัง: false = ไม่มี · null/undefined = ค่าเดิมของห้อง (มี) */
  show_niches?: boolean | null;
  show_windows?: boolean | null;
  /** null = ประตูอัตโนมัติ (ไปห้องก่อนหน้า/ถัดไป) · อาร์เรย์ = ที่ Admin กำหนดเอง (ว่างได้) */
  doors?: DoorDef[] | null;
  /** null = หน้าต่างตามแบบห้อง · อาร์เรย์ = Admin วางเอง (ว่างได้ = ผนังทึบ) */
  windows?: WindowDef[] | null;
  /** ภาพพื้นหลังผนังที่ Admin เลือก: คีย์ '0'-'3' (0=หลัง 1=ซ้าย 2=ขวา 3=หน้า) → ที่อยู่ภาพ */
  wall_images?: Record<string, string> | null;
}

export interface Exhibit {
  id: string;
  room_id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  image_urls: string[];
  model_3d_url: string | null;
  audio_url: string | null;
  video_url: string | null;
  position_x: number;
  position_y: number;
  position_z: number;
  display_order: number;
  /** Admin กำหนดตำแหน่งภาพเอง (null = จัดวางอัตโนมัติ) */
  layout_wall?: number | null;
  layout_offset?: number | null;
  layout_width?: number | null;
  /** 'wall' = แขวนติดผนัง, อื่น ๆ = ตั้งบนขาตั้ง */
  layout_mount?: string | null;
  layout_height?: number | null;
  hidden_in_room?: boolean;
  hotspots?: Hotspot[];
  related_exhibits?: Pick<Exhibit, 'id' | 'slug' | 'title' | 'category' | 'image_urls'>[];
}

export interface Hotspot {
  id: string;
  exhibit_id: string;
  exhibit_slug?: string;
  room_id?: string;
  floor_level?: number;
  position_x: number;
  position_y: number;
  position_z: number;
  title: string;
  description: string | null;
  action_type: 'info' | 'video' | 'model' | 'link' | 'audio';
  action_data: Record<string, unknown>;
  is_active: boolean;
}

export interface Exhibition {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  floor_plan_url: string | null;
  is_published: boolean;
  rooms: Room[];
  floors: number[];
}

/** รูปแบบที่ได้จาก GET /api/exhibitions (รายการ) — ไม่มีรายละเอียดห้อง มีแต่สถิติสรุป */
export interface ExhibitionSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  floor_plan_url: string | null;
  is_published: boolean;
  room_count: number;
  exhibit_count: number;
  floor_count: number;
}

export interface TourStep {
  step: number;
  room: Room | null;
  exhibits: Exhibit[];
}

export interface Tour {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  difficulty: 'easy' | 'medium' | 'hard';
  steps: TourStep[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
  pending?: boolean;
  failed?: boolean;
}

export interface ChatResponse {
  reply: string;
  source: 'byteplus' | 'cache' | 'fallback';
  suggestions: string[];
  related_exhibits: Array<{ id: string; slug: string; title: string }>;
}

export type Quality = 'low' | 'medium' | 'high';

/** ข้อความ 3 ภาษา (th เป็นหลัก — ภาษาอื่นว่างได้ ระบบจะแสดงภาษาไทยแทน) */
export type L3Text = { th: string; en: string; zh: string };

/** เนื้อหาส่วนวาระสำคัญและประวัติบนหน้าแรก */
export interface HomeHistory {
  title: L3Text;
  intro: L3Text;
  highlights: { icon: string; title: L3Text; text: L3Text }[];
  timeline: { year: L3Text; title: L3Text; text: L3Text }[];
  source: L3Text;
}

// ---------- แบบสอบถาม ----------
export type SurveyQuestionType = 'rating' | 'single' | 'multi' | 'yesno' | 'text';

export interface SurveyQuestion {
  id: string;
  type: SurveyQuestionType;
  text: L3Text;
  required: boolean;
  /** เฉพาะ single / multi */
  options: { id: string; text: L3Text }[];
}

export interface Survey {
  enabled: boolean;
  title: L3Text;
  intro: L3Text;
  thanks: L3Text;
  questions: SurveyQuestion[];
}

/** คำตอบของผู้ตอบ 1 คน: รหัสคำถาม → rating(1–5) | รหัสตัวเลือก | รหัสตัวเลือก[] | true/false | ข้อความ */
export type SurveyAnswers = Record<string, number | string | string[] | boolean>;

export interface SurveyQuestionSummary {
  id: string;
  type: SurveyQuestionType;
  text: L3Text;
  required: boolean;
  answered: number;
  average?: number;
  distribution?: number[];
  options?: { id: string; text: L3Text; count: number }[];
  comments?: { at: string; text: string }[];
  commentTotal?: number;
}

export interface SurveySummary {
  total: number;
  firstAt: string | null;
  lastAt: string | null;
  daily: { day: string; count: number }[];
  questions: SurveyQuestionSummary[];
}

/** ตารางคะแนนเกม */
export type GameKey = 'match' | 'quiz' | 'jigsaw';
export interface LeaderEntry {
  rank: number;
  id: number;
  name: string;
  points: number;
  moves: number | null;
  correct: number | null;
  seconds: number;
  at: string;
}
export interface Leaderboard {
  game: GameKey;
  level: string;
  top: LeaderEntry[];
}
