import axios, { type AxiosInstance } from 'axios';
import i18n from '@/i18n';
import type { ChatResponse, Exhibit, Exhibition, ExhibitionSummary, GameKey, HomeHistory, Hotspot, LeaderEntry, Leaderboard, Room, Survey, SurveyAnswers, Tour } from '@/types';

import type { NewsItem } from '@/data/newsDefault';
import { BASE, addBase } from '@/utils/base';

const BASE_URL = import.meta.env.VITE_API_URL ?? `${BASE}/api`;

/** session id ต่อผู้เข้าชมหนึ่งคน — ใช้ผูกประวัติแชทและ analytics */
export function getSessionId(): string {
  const KEY = 'kpi-session-id';
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

const http: AxiosInstance = axios.create({ baseURL: BASE_URL, timeout: 15_000 });

// พาธไฟล์สาธารณะในข้อมูล (/images/... /uploads/...) → เติมโฟลเดอร์ย่อยของเว็บ (เช่น /kpl)
http.interceptors.response.use((res) => {
  res.data = addBase(res.data);
  return res;
});

http.interceptors.request.use((cfg) => {
  cfg.headers['X-Language'] = i18n.language?.split('-')[0] ?? 'th';
  cfg.headers['X-Session-Id'] = getSessionId();
  return cfg;
});

type Envelope<T> = { success: true; data: T } | { success: false; error: { code: string; message: string } };

async function unwrap<T>(p: Promise<{ data: Envelope<T> }>): Promise<T> {
  const { data } = await p;
  if (!data.success) throw new Error(data.error.message);
  return data.data;
}

export const api = {
  listExhibitions: () => unwrap<ExhibitionSummary[]>(http.get('/exhibitions')),
  listNews: () => unwrap<NewsItem[]>(http.get('/news')),
  /** นับผู้เข้าชม — ห้ามทำให้ UX พัง จึงกลืน error ทั้งหมด */
  hitVisit: (visitorId: string, path: string, lang: string) =>
    http.post('/visits/hit', { visitor_id: visitorId, path, lang }).catch(() => undefined),
  getVisitSummary: () => unwrap<{ enabled: boolean; total: number }>(http.get('/visits/summary')),
  getHomeHistory: () => unwrap<HomeHistory>(http.get('/home/history')),
  /** แบบสอบถาม: ปิดอยู่ = { enabled:false } */
  getSurvey: () => unwrap<Survey | { enabled: false }>(http.get('/survey')),
  submitSurvey: (answers: SurveyAnswers, lang: string) => unwrap<{ saved: boolean }>(http.post('/survey/responses', { answers, lang })),
  getChatConfig: () => unwrap<{ enabled: boolean }>(http.get('/chat/config')),
  /** ตารางคะแนนเกม 10 อันดับ (match แยกระดับ · quiz) */
  getLeaderboard: (game: GameKey, level = '') => unwrap<Leaderboard>(http.get(`/games/${game}/leaderboard`, { params: { level } })),
  submitScore: (game: GameKey, body: { level?: string; name: string; moves?: number; correct?: number; seconds: number; combo?: number }) =>
    unwrap<{ points: number; rank: number | null; top: LeaderEntry[] }>(http.post(`/games/${game}/scores`, body)),
  getExhibition: (idOrSlug: string) => unwrap<Exhibition>(http.get(`/exhibitions/${idOrSlug}`)),
  getExhibitionHotspots: (id: string) => unwrap<Hotspot[]>(http.get(`/exhibitions/${id}/hotspots`)),
  getExhibitionExhibits: (id: string) => unwrap<Exhibit[]>(http.get(`/exhibitions/${id}/exhibits`)),

  getRoom: (id: string) => unwrap<Room>(http.get(`/rooms/${id}`)),
  getRoomExhibits: (id: string) => unwrap<Exhibit[]>(http.get(`/rooms/${id}/exhibits`)),

  getExhibit: (id: string) => unwrap<Exhibit>(http.get(`/exhibits/${id}`)),
  searchExhibits: (q: string) => unwrap<Exhibit[]>(http.get('/exhibits/search', { params: { q } })),

  listTours: (exhibitionId?: string) =>
    unwrap<Tour[]>(http.get('/tours', { params: { exhibition_id: exhibitionId } })),
  getTour: (id: string) => unwrap<Tour>(http.get(`/tours/${id}`)),

  sendChatMessage: (payload: { message: string; room_id?: string; exhibit_id?: string }) =>
    unwrap<ChatResponse>(http.post('/chat/message', { ...payload, session_id: getSessionId() })),
  getChatHistory: () =>
    unwrap<Array<{ id: string; role: string; content: string; created_at: string }>>(
      http.get(`/chat/history/${getSessionId()}`)
    ),
  clearChatHistory: () => unwrap<{ deleted: number }>(http.delete(`/chat/history/${getSessionId()}`)),

  track: (events: Array<Record<string, unknown>>) =>
    http
      .post('/analytics/track', {
        events: events.map((e) => ({ ...e, session_id: getSessionId() })),
      })
      .catch(() => undefined), // analytics ห้ามทำให้ UX พัง
};
