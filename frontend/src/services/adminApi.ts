import axios, { AxiosError } from 'axios';
import type { HomeHistory, Survey, SurveySummary } from '@/types';
import { BASE, addBase, stripBase } from '@/utils/base';

const BASE_URL = import.meta.env.VITE_API_URL ?? `${BASE}/api`;
const TOKEN_KEY = 'admin-token';

/** บทบาท: superadmin = ทำได้ทุกอย่าง · admin = เหมือน superadmin แต่มองไม่เห็น superadmin · editor = ทุกอย่างยกเว้นจัดการผู้ใช้ */
export type StaffRole = 'superadmin' | 'admin' | 'editor';

export interface AdminUser {
  id: string;
  email: string;
  display_name: string | null;
  role?: StaffRole | null;
  role_label?: string | null;
  /** ต้องตั้งรหัสผ่านใหม่ก่อนใช้งาน (บัญชีที่ผู้ดูแลสร้าง/รีเซ็ตรหัสให้) */
  must_change_password?: boolean;
}

export interface ManagedUser {
  id: string;
  email: string;
  display_name: string | null;
  role: StaffRole;
  role_label: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string | null;
  /** ล็อกอยู่จนถึงเวลานี้ (null = ไม่ล็อก) */
  locked_until?: string | null;
  failed_login_count?: number;
  must_change_password?: boolean;
}

/** นโยบายบัญชี: ระงับอัตโนมัติเมื่อไม่ได้เข้าสู่ระบบเกิน inactive_days วัน (0 = ปิด) */
export interface UserPolicy {
  inactive_days: number;
  choices: number[];
}

/** ประวัติการเข้าสู่ระบบ 1 ครั้ง */
export interface LoginEntry {
  id: string;
  user_id: string | null;
  email: string | null;
  success: boolean;
  /** ok · ok_must_change · wrong_password · locked · locked_now · unknown_email · inactive */
  reason: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  actor_email: string | null;
  action: string;
  target_email: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}

export interface AdminExhibition {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  room_count: number;
  exhibit_count: number;
  floor_count: number;
}

export type L3 = { th: string; en: string; zh: string };

export interface LayoutRoom {
  id: string;
  slug: string;
  name: string;
  floor_level: number;
  position_x: number;
  position_z: number;
  size_width: number;
  size_height: number;
  display_order: number;
  room_style: string | null;
  is_custom: boolean;
  doors_custom: boolean;
  show_niches: boolean | null;
  show_windows: boolean | null;
  /** null = หน้าต่างตามแบบห้อง */
  windows: { id?: string; wall: number; offset: number; width: number }[] | null;
  /** null = ประตูอัตโนมัติ */
  doors: { id?: string; wall: number; offset: number; to_room_id: string }[] | null;
  name_i18n?: L3;
  wall_images: Record<string, string> | null;
}

export interface LayoutExhibit {
  id: string;
  room_id: string;
  slug: string;
  category: string;
  title: L3;
  description: L3;
  image_urls: string[];
  /** บอร์ดฉบับอังกฤษ / จีน (ว่าง = ใช้ภาพภาษาไทย) */
  image_urls_en: string[];
  image_urls_zh: string[];
  layout_wall: number | null;
  layout_offset: number | null;
  layout_width: number | null;
  layout_mount: 'standee' | 'wall';
  layout_height: number | null;
  hidden_in_room: boolean;
  is_custom: boolean;
  display_order: number;
}

export interface ExhibitDraft {
  room_id: string;
  title: L3;
  description: L3;
  category: string;
  image_urls: string[];
  image_urls_en: string[];
  image_urls_zh: string[];
  layout_wall: number | null;
  layout_offset: number | null;
  layout_width: number | null;
  layout_mount: 'standee' | 'wall';
  layout_height: number | null;
  hidden_in_room: boolean;
}

export interface AiSettings {
  enabled: boolean;
  apiUrl: string;
  model: string;
  timeoutMs: number;
  temperature: number;
  maxTokens: number;
  strictMode: boolean;
  extraInstructions: string;
  refusal: { th: string; en: string; zh: string };
  webEnabled: boolean;
  webProvider: 'wikipedia' | 'brave' | 'tavily';
  webScopeTerms: string;
  webMaxResults: number;
  webApiKeySet: boolean;
  webApiKeyHint: string;
  apiKeySet: boolean;
  apiKeyHint: string;
  ready: boolean;
  credentialsReady: boolean;
}

export type AiSettingsUpdate = Partial<
  Omit<AiSettings, 'apiKeySet' | 'apiKeyHint' | 'ready' | 'credentialsReady' | 'webApiKeySet' | 'webApiKeyHint'>
> & { apiKey?: string; webApiKey?: string };

/** ข่าวสาร (แถวดิบจากตาราง news) */
export interface NewsDraft {
  slug?: string;
  category: string;
  title_th: string;
  title_en?: string | null;
  title_zh?: string | null;
  summary_th?: string | null;
  summary_en?: string | null;
  summary_zh?: string | null;
  body_th: string;
  body_en?: string | null;
  body_zh?: string | null;
  image_url?: string | null;
  is_published: boolean;
  published_at?: string;
}
export type AdminNewsRow = NewsDraft & { id: string; slug: string; published_at: string };

export type TranslateMap = Record<string, { en?: string; zh?: string }>;

const THAI = /[\u0E00-\u0E7F]/;
/** คำแปลนี้ใช้ได้หรือไม่: ไม่ว่าง และไม่ใช่ภาษาไทยต้นฉบับที่ AI ส่งกลับมาทั้งอย่างนั้น */
export function isTranslated(source: string, value: string | undefined): boolean {
  const v = value?.trim();
  if (!v) return false;
  if (THAI.test(source) && (v === source.trim() || (THAI.test(v) && v.replace(/[^\u0E00-\u0E7F]/g, '').length > v.length / 2))) return false;
  return true;
}

/** นับจำนวนช่อง (ข้อความ × ภาษา) ที่ยังไม่มีคำแปลที่ใช้ได้ */
export function countUntranslated(texts: Record<string, string>, result: TranslateMap, targets: ('en' | 'zh')[] = ['en', 'zh']): number {
  let n = 0;
  for (const k of Object.keys(texts)) {
    if (!texts[k].trim()) continue;
    for (const t of targets) if (!isTranslated(texts[k], result[k]?.[t])) n += 1;
  }
  return n;
}

export interface WebTestReport {
  provider: string;
  inScope: boolean;
  matchedTerm: string | null;
  query: string;
  results: { title: string; url: string; snippet: string }[];
  dropped: number;
  message: string;
}

export interface AiModelInfo {
  id: string;
  ownedBy?: string;
  created?: number;
  task?: string;
}

export type SourceKind = 'url' | 'file' | 'folder';

export interface KnowledgeSource {
  id: string;
  kind: SourceKind;
  title: string;
  origin: string;
  file_size: number | null;
  status: 'ready' | 'error';
  error: string | null;
  char_count: number;
  chunk_count: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SourcesList {
  sources: KnowledgeSource[];
  folder: string;
  extensions: string[];
}

export interface ScanReport {
  folder: string;
  added: string[];
  updated: string[];
  removed: string[];
  unchanged: number;
  failed: { file: string; message: string }[];
}

export interface SourceHit {
  id: string;
  sourceTitle: string;
  kind: SourceKind;
  content: string;
  score: number;
}

export interface VisitDay {
  day: string;
  visitors: number;
  page_views: number;
}

export interface VisitSummary {
  today: string;
  range: number;
  real_total: number;
  adjustment: number;
  total: number;
  page_views_total: number;
  show_public: boolean;
  stats: { today: VisitDay2; last7: VisitDay2; last30: VisitDay2; range: VisitDay2 };
  daily: VisitDay[];
  pages: { page: string; views: number }[];
  languages: { lang: string; count: number }[];
  devices: { device: string; count: number }[];
  history: {
    id: string;
    kind: 'total' | 'day' | 'reset';
    day: string | null;
    delta: number;
    before_value: number;
    after_value: number;
    note: string | null;
    admin_email: string | null;
    created_at: string;
  }[];
}
type VisitDay2 = { visitors: number; page_views: number };

export interface AiTestResult {
  ok: boolean;
  message: string;
  reply?: string;
  latencyMs?: number;
}

// เก็บใน sessionStorage: ปิดแท็บแล้วต้องเข้าสู่ระบบใหม่ (ปลอดภัยกว่า localStorage บนเครื่องที่ใช้ร่วมกัน)
export const tokenStore = {
  get: () => {
    try {
      return sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t: string) => {
    try {
      sessionStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* ไม่มี storage — ยังใช้งานได้จนกว่าจะรีเฟรช */
    }
  },
  clear: () => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

let memoryToken: string | null = tokenStore.get();
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

const http = axios.create({ baseURL: `${BASE_URL}/admin`, timeout: 30_000 });
// ข้อมูลเข้า: เติมโฟลเดอร์ย่อยให้พาธไฟล์ · ข้อมูลออก: ตัดออก (ฐานข้อมูลเก็บพาธแบบไม่มีโฟลเดอร์ย่อย)
http.interceptors.response.use((res) => {
  if (!(res.data instanceof Blob)) res.data = addBase(res.data);
  return res;
});
http.interceptors.request.use((cfg) => {
  if (cfg.data && typeof cfg.data === 'object' && Object.getPrototypeOf(cfg.data) === Object.prototype) cfg.data = stripBase(cfg.data);
  if (memoryToken) cfg.headers.Authorization = `Bearer ${memoryToken}`;
  return cfg;
});

const SERVER_DOWN = 'เซิร์ฟเวอร์ตอบกลับผิดปกติ — Node.js app อาจไม่ทำงานหรือเพิ่งเริ่มระบบ ลองรอสักครู่แล้วรีเฟรช ถ้ายังเป็นอยู่ให้ดู Log ของแอปใน Plesk';

type Envelope<T> = { success: true; data: T } | { success: false; error: { code: string; message: string } };

async function call<T>(p: Promise<{ data: Envelope<T> }>): Promise<T> {
  try {
    const { data } = await p;
    // เซิร์ฟเวอร์ตอบกลับมาไม่ใช่ JSON ของระบบ (เช่น หน้า HTML ของ Passenger/โฮสต์)
    if (!data || typeof data !== 'object' || typeof (data as { success?: unknown }).success !== 'boolean') {
      throw new Error(SERVER_DOWN);
    }
    if (!data.success) throw new Error(data.error?.message ?? 'เกิดข้อผิดพลาด');
    return data.data;
  } catch (err) {
    if ((err as Error).message === SERVER_DOWN) throw err;
    const e = err as AxiosError<Envelope<T>>;
    if (e.response?.status === 401 && memoryToken) {
      memoryToken = null;
      tokenStore.clear();
      onUnauthorized?.();
    }
    const body = e.response?.data as unknown;
    const apiMessage = body && typeof body === 'object' ? (body as { error?: { message?: string } }).error?.message : undefined;
    if (apiMessage) throw new Error(apiMessage);
    if (e.response) throw new Error(`${SERVER_DOWN} (HTTP ${e.response.status})`);
    throw new Error(e.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
  }
}

export const adminApi = {
  hasToken: () => Boolean(memoryToken),

  async login(email: string, password: string) {
    const result = await call<{ token: string; user: AdminUser }>(http.post('/login', { email, password }));
    memoryToken = result.token;
    tokenStore.set(result.token);
    return result.user;
  },
  logout() {
    memoryToken = null;
    tokenStore.clear();
  },
  me: () => call<AdminUser>(http.get('/me')),

  listExhibitions: () => call<AdminExhibition[]>(http.get('/exhibitions')),
  setPublished: (id: string, is_published: boolean) =>
    call<{ id: string; is_published: boolean }>(http.patch(`/exhibitions/${id}`, { is_published })),

  getLayout: (exhibitionId: string) =>
    call<{ exhibition: { id: string; title: string }; rooms: LayoutRoom[]; exhibits: LayoutExhibit[] }>(
      http.get(`/exhibitions/${exhibitionId}/layout`)
    ),
  getHomeHistory: () => call<{ content: HomeHistory; custom: boolean }>(http.get('/home-history')),
  saveHomeHistory: (content: HomeHistory) => call<{ content: HomeHistory; custom: boolean }>(http.put('/home-history', { content })),
  resetHomeHistory: () => call<{ content: HomeHistory; custom: boolean }>(http.put('/home-history', { reset: true })),
  /**
   * แปลข้อความไทย → อังกฤษ/จีน ด้วย BytePlus (key ใดก็ได้ ≤ 12 รายการ ต่อคำขอ)
   * ตรวจผลเองว่าข้อความไหนตกหล่น/ว่าง/ยังเป็นภาษาไทย แล้วลองใหม่เฉพาะที่ขาด (ทีละกลุ่มเล็กลง จนถึงทีละข้อความ)
   * ใช้ countUntranslated() ตรวจว่าครบหรือยัง
   */
  async translate(texts: Record<string, string>, targets: ('en' | 'zh')[] = ['en', 'zh']): Promise<TranslateMap> {
    const keys = Object.keys(texts).filter((k) => texts[k].trim());
    const result: TranslateMap = {};
    let lastError: Error | null = null;
    let anyOk = false;

    const merge = (r: TranslateMap) => {
      for (const k of Object.keys(r)) {
        const cur = (result[k] ??= {});
        for (const t of targets) {
          const v = r[k]?.[t]?.trim();
          if (!v) continue;
          // เก็บคำแปลที่ "ดี" ไว้ ถ้ายังไม่เคยได้ หรือคำแปลเดิมยังเป็นภาษาไทย ให้ใช้ของใหม่
          if (!cur[t] || !isTranslated(texts[k], cur[t])) cur[t] = v;
        }
      }
    };
    const missingKeys = () => keys.filter((k) => targets.some((t) => !isTranslated(texts[k], result[k]?.[t])));
    const run = async (list: string[], size: number) => {
      for (let i = 0; i < list.length; i += size) {
        const part = list.slice(i, i + size);
        try {
          const r = await call<TranslateMap>(
            http.post('/translate', { texts: Object.fromEntries(part.map((k) => [k, texts[k]])), targets }, { timeout: 150_000 })
          );
          merge(r);
          anyOk = true;
        } catch (e) {
          lastError = e as Error;
          // ตั้งค่า AI ไม่ครบ / ไม่ได้เข้าสู่ระบบ → ลองใหม่ก็ไม่ช่วย แจ้งทันที
          if (/ยังตั้งค่า BytePlus|เข้าสู่ระบบ|ไม่ได้รับอนุญาต/.test((e as Error).message)) throw e;
        }
      }
    };

    // เริ่มทีละ 6 ข้อความ (ตอบเร็ว ไม่เสี่ยงหมดเวลา) แล้วลดเหลือ 3 และ 1 เฉพาะที่ขาด
    await run(keys, 6);
    for (const size of [3, 1]) {
      const miss = missingKeys();
      if (!miss.length) break;
      await run(miss, size);
    }
    if (!anyOk && lastError) throw lastError;
    return result;
  },
  createRoom: (d: { exhibition_id: string; name: L3; floor_level: number; size: 'small' | 'medium' | 'large'; room_style: 'arched' | 'timber' }) =>
    call<{ id: string }>(http.post('/rooms', d)),
  updateRoom: (
    id: string,
    d: {
      name?: L3;
      floor_level?: number;
      size?: 'small' | 'medium' | 'large';
      room_style?: 'arched' | 'timber';
      show_niches?: boolean;
      show_windows?: boolean;
      windows?: { wall: number; offset: number; width: number }[] | null;
      wall_images?: Record<string, string | null>;
      doors?: { wall: number; offset: number; to_room_id: string }[] | null;
    }
  ) => call<{ id: string }>(http.put(`/rooms/${id}`, d)),
  deleteRoom: (id: string) => call<{ id: string }>(http.delete(`/rooms/${id}`)),
  createExhibit: (d: ExhibitDraft) => call<{ id: string }>(http.post('/exhibits', d)),
  updateExhibit: (id: string, d: ExhibitDraft) => call<{ id: string }>(http.put(`/exhibits/${id}`, d)),
  deleteExhibit: (id: string) => call<{ id: string }>(http.delete(`/exhibits/${id}`)),
  uploadImage: (file: File) =>
    call<{ url: string }>(
      http.post('/uploads/image', file, {
        timeout: 120_000,
        headers: { 'Content-Type': 'application/octet-stream' },
        transformRequest: [(d) => d],
      })
    ),

  listNews: () => call<AdminNewsRow[]>(http.get('/news')),
  saveNews: (id: string | null, d: NewsDraft) =>
    id ? call<{ id: string }>(http.put(`/news/${id}`, d)) : call<{ id: string }>(http.post('/news', d)),
  deleteNews: (id: string) => call<{ deleted: boolean }>(http.delete(`/news/${id}`)),

  getAiSettings: () => call<AiSettings>(http.get('/ai-settings')),
  saveAiSettings: (input: AiSettingsUpdate) => call<AiSettings>(http.put('/ai-settings', input)),
  listModels: (override: { apiUrl?: string; apiKey?: string }) =>
    call<{ ok: boolean; message: string; models: AiModelInfo[] }>(http.post('/ai-settings/models', override)),
  listSources: () => call<SourcesList>(http.get('/knowledge-sources')),
  addSourceUrl: (url: string, title?: string) =>
    call<KnowledgeSource>(http.post('/knowledge-sources/url', { url, title: title || undefined }, { timeout: 60_000 })),
  uploadSource: (file: File) =>
    call<KnowledgeSource>(
      http.post('/knowledge-sources/upload', file, {
        timeout: 120_000,
        headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) },
        transformRequest: [(d) => d],
      })
    ),
  scanFolder: () => call<ScanReport>(http.post('/knowledge-sources/scan-folder', {}, { timeout: 120_000 })),
  refreshSource: (id: string) => call<unknown>(http.post(`/knowledge-sources/${id}/refresh`, {}, { timeout: 60_000 })),
  updateSource: (id: string, patch: { title?: string; is_active?: boolean }) =>
    call<KnowledgeSource>(http.patch(`/knowledge-sources/${id}`, patch)),
  deleteSource: (id: string) => call<{ id: string }>(http.delete(`/knowledge-sources/${id}`)),
  previewSource: (id: string) => call<{ position: number; content: string }[]>(http.get(`/knowledge-sources/${id}/preview`)),
  searchSources: (q: string) => call<SourceHit[]>(http.post('/knowledge-sources/search', { q })),
  testWeb: (body: { query: string; provider?: string; apiKey?: string; scopeTerms?: string }) =>
    call<WebTestReport>(http.post('/ai-settings/web-test', body, { timeout: 30_000 })),
  visitsSummary: (days: number) => call<VisitSummary>(http.get('/visits/summary', { params: { days } })),

  // ---------- จัดการผู้ใช้ (superadmin / admin) ----------
  listUsers: () => call<ManagedUser[]>(http.get('/users')),
  createUser: (body: { email: string; display_name?: string; password: string; role: StaffRole }) =>
    call<ManagedUser>(http.post('/users', body)),
  updateUser: (id: string, body: { display_name?: string | null; role?: StaffRole; is_active?: boolean }) =>
    call<ManagedUser>(http.patch(`/users/${id}`, body)),
  resetUserPassword: (id: string, password: string) => call<{ ok: boolean }>(http.post(`/users/${id}/password`, { password })),
  deleteUser: (id: string) => call<{ ok: boolean }>(http.delete(`/users/${id}`)),
  listAudit: () => call<AuditEntry[]>(http.get('/users/audit', { params: { limit: 40 } })),
  /** เปลี่ยนรหัสผ่านของตัวเอง (ทุกบทบาท) — เซิร์ฟเวอร์ออกโทเค็นใหม่ให้ใช้งานต่อได้ */
  unlockUser: (id: string) => call<ManagedUser>(http.post(`/users/${id}/unlock`)),
  /** ออกจากระบบทุกเครื่องของบัญชีนี้ — ถ้าเป็นบัญชีตัวเอง เซิร์ฟเวอร์ออกโทเค็นใหม่ให้เครื่องนี้ใช้ต่อ */
  async revokeSessions(id: string) {
    const r = await call<{ ok: boolean; token?: string }>(http.post(`/users/${id}/revoke-sessions`));
    if (r.token) {
      memoryToken = r.token;
      tokenStore.set(r.token);
    }
    return r;
  },
  getUserPolicy: () => call<UserPolicy>(http.get('/users/policy')),
  setUserPolicy: (inactive_days: number) => call<UserPolicy & { suspended: number }>(http.put('/users/policy', { inactive_days })),
  /** ส่งออก CSV (users · audit · logins) — คืน Blob และชื่อไฟล์ */
  async exportUsersCsv(kind: 'users' | 'audit' | 'logins'): Promise<{ blob: Blob; filename: string }> {
    try {
      const res = await http.get(`/users/export/${kind}`, { responseType: 'blob', timeout: 60_000 });
      const cd = String(res.headers['content-disposition'] ?? '');
      const filename = /filename="([^"]+)"/.exec(cd)?.[1] ?? `${kind}.csv`;
      return { blob: res.data as Blob, filename };
    } catch (err) {
      const e = err as AxiosError;
      if (e.response?.status === 401 && memoryToken) {
        memoryToken = null;
        tokenStore.clear();
        onUnauthorized?.();
      }
      throw new Error(e.response ? `ส่งออกไม่สำเร็จ (HTTP ${e.response.status})` : e.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    }
  },
  listLogins: (opts: { failedOnly?: boolean; userId?: string } = {}) =>
    call<LoginEntry[]>(http.get('/users/logins', { params: { limit: 60, ...(opts.failedOnly ? { failed: '1' } : {}), ...(opts.userId ? { user_id: opts.userId } : {}) } })),
  async changeMyPassword(currentPassword: string, newPassword: string) {
    const r = await call<{ token: string; user?: AdminUser }>(http.post('/me/password', { current_password: currentPassword, new_password: newPassword }));
    memoryToken = r.token;
    tokenStore.set(r.token);
    return r.user ?? null;
  },
  visitsAdjust: (mode: 'set_total' | 'add', value: number, note?: string) =>
    call<{ before: number; after: number; adjustment: number }>(
      http.post('/visits/adjust', { mode, value, note: note || undefined })
    ),
  visitsSetDay: (day: string, patch: { visitors?: number; page_views?: number }, note?: string) =>
    call<VisitDay>(http.patch(`/visits/daily/${day}`, { ...patch, note: note || undefined })),
  visitsSettings: (show_public: boolean) => call<{ show_public: boolean }>(http.put('/visits/settings', { show_public })),
  visitsReset: () => call<{ reset: boolean }>(http.post('/visits/reset', { confirm: 'RESET' })),
  testAi: (override: { apiUrl?: string; apiKey?: string; model?: string }) =>
    call<AiTestResult>(http.post('/ai-settings/test', override)),

  // ---- แบบสอบถาม ----
  getSurvey: () => call<{ content: Survey; custom: boolean }>(http.get('/survey')),
  saveSurvey: (content: Survey) => call<{ content: Survey; custom: boolean }>(http.put('/survey', { content })),
  resetSurvey: () => call<{ content: Survey; custom: boolean }>(http.put('/survey', { reset: true })),
  surveySummary: (range: { from?: string; to?: string }) => call<SurveySummary>(http.get('/survey/summary', { params: range })),
  clearSurveyResponses: () => call<{ deleted: number }>(http.post('/survey/clear', { confirm: 'DELETE' })),
  /** ดาวน์โหลดรายงาน PDF — คืน Blob (แนบ token ผ่าน interceptor เดิม) */
  async surveyReport(range: { from?: string; to?: string }, lang: 'th' | 'en'): Promise<Blob> {
    try {
      const res = await http.get('/survey/report.pdf', { params: { ...range, lang }, responseType: 'blob', timeout: 90_000 });
      return res.data as Blob;
    } catch (err) {
      const e = err as AxiosError;
      if (e.response?.status === 401 && memoryToken) {
        memoryToken = null;
        tokenStore.clear();
        onUnauthorized?.();
      }
      throw new Error(e.response ? `สร้างรายงานไม่สำเร็จ (HTTP ${e.response.status})` : e.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
    }
  },
};
