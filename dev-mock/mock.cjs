// เซิร์ฟเวอร์ API จำลองสำหรับทดสอบหน้าเว็บ (ไม่ต้องมี MySQL): เนื้อหานิทรรศการมาจาก deploy-windows/dist/src/content จริง
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const MODULES = path.join(ROOT, 'deploy-onefolder', 'jbics.thcodecraft.com', 'node_modules');
process.env.NODE_PATH = MODULES;
require('module').Module._initPaths();
// เซิร์ฟเวอร์จำลองสำหรับดูหน้า Admin เท่านั้น (ไม่ใช่ส่วนของระบบ)
const express = require('express');
const app = express();
app.use(express.json());
app.use((q, _r, n) => { if (q.url.startsWith('/kpl/api/')) q.url = q.url.slice(4); n(); }); // /kpl/api → /api
const ok = (res, data) => res.json({ success: true, data });
const now = new Date().toISOString();
const days = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10);
  return { day: d, date: d, visitors: 40 + ((i * 37) % 90), page_views: 100 + ((i * 53) % 200), views: 100 + ((i * 53) % 200) };
});
const day2 = { visitors: 128, page_views: 402, views: 402 };
app.get('/api/health', (_q, r) => r.json({ status: 'ok', db: 'up', redis: 'down', ai: 'configured', uptime_seconds: 5000, sync_error: null }));
app.post('/api/admin/login', (_q, r) => ok(r, { token: 'x', user: { id: '1', email: 'admin@kpi.go.th', display_name: 'ผู้ดูแลระบบ', role: 'superadmin', role_label: 'Superadmin' } }));
let mockRole = 'superadmin';
const ROLE_LABEL = { superadmin: 'Superadmin', admin: 'Administrator', editor: 'Editor' };
app.get('/api/dev/role/:role', (q, r) => { if (ROLE_LABEL[q.params.role]) mockRole = q.params.role; ok(r, { role: mockRole }); });
app.get('/api/admin/me', (_q, r) => ok(r, { id: '1', email: 'admin@kpi.go.th', display_name: 'ผู้ดูแลระบบ', role: mockRole, role_label: ROLE_LABEL[mockRole] }));
app.get('/api/admin/exhibitions', (_q, r) =>
  ok(r, [
    { id: 'a', slug: 'rambhai-exhibition', title: '100 ปี สถาปนาบรมราชินี', description: 'นำเสนอพระราชประวัติ', is_published: true, created_at: now, updated_at: now, room_count: 3, exhibit_count: 6, floor_count: 1 },
    { id: 'b', slug: 'rambhai-unesco-royal-works', title: 'ยูเนสโกเทิดพระเกียรติ', description: 'พระราชกรณียกิจ', is_published: true, created_at: now, updated_at: now, room_count: 3, exhibit_count: 6, floor_count: 1 },
    { id: 'c', slug: 'kpi-institute', title: 'สถาบันพระปกเกล้า', description: 'รู้จักสถาบัน', is_published: false, created_at: now, updated_at: now, room_count: 2, exhibit_count: 4, floor_count: 1 },
  ]));
app.get('/api/admin/visits/summary', (_q, r) =>
  ok(r, { today: days[13].day, range: 7, real_total: 5230, adjustment: 0, total: 5230, page_views_total: 12900, show_public: true,
    stats: { today: day2, last7: day2, last30: day2, range: day2 }, daily: days,
    pages: [{ page: '/', views: 400 }, { page: '/news', views: 120 }], languages: [{ lang: 'th', count: 300 }, { lang: 'en', count: 50 }],
    devices: [{ device: 'mobile', count: 200 }, { device: 'desktop', count: 150 }], history: [] }));
app.get('/api/admin/news', (_q, r) =>
  ok(r, [
    { id: 'n1', slug: 'launch', category: 'announcement', title_th: 'เปิดให้ชมนิทรรศการเสมือนจริง', title_en: 'Open', title_zh: null, summary_th: 's', body_th: 'b', image_url: null, is_published: 1, published_at: now, created_at: now },
    { id: 'n2', slug: 'draft', category: 'activity', title_th: 'ข่าวฉบับร่างทดสอบ', title_en: null, title_zh: null, summary_th: '', body_th: 'b', image_url: null, is_published: 0, published_at: now, created_at: now },
  ]));
app.get('/api/admin/users', (_q, r) =>
  ok(r, [
    { id: '1', email: 'admin@kpi.go.th', display_name: 'ผู้ดูแลระบบ', role: 'superadmin', role_label: 'Superadmin', is_active: true, last_login_at: now, created_at: now },
    { id: '2', email: 'adm@kpi.go.th', display_name: 'เจ้าหน้าที่', role: 'admin', role_label: 'Administrator', is_active: true, last_login_at: null, created_at: now, locked_until: new Date(Date.now() + 9 * 60000).toISOString(), failed_login_count: 0, must_change_password: false },
    { id: '3', email: 'ed@kpi.go.th', display_name: 'บรรณาธิการ', role: 'editor', role_label: 'Editor', is_active: true, last_login_at: null, created_at: now, must_change_password: true, failed_login_count: 2 },
  ]));
app.get('/api/admin/users/audit', (_q, r) => ok(r, []));
// ความปลอดภัยของบัญชี: ประวัติการเข้าสู่ระบบ · ปลดล็อก · ออกจากระบบทุกเครื่อง
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36';
app.get('/api/admin/users/logins', (q, r) => {
  const rows = [
    { id: 'l1', user_id: '1', email: 'admin@kpi.go.th', success: true, reason: 'ok', ip: '203.150.10.4', user_agent: UA, created_at: now },
    { id: 'l2', user_id: '2', email: 'adm@kpi.go.th', success: false, reason: 'locked_now', ip: '49.228.7.12', user_agent: 'Mozilla/5.0 (Linux; Android 14) Chrome/129.0 Mobile', created_at: now },
    { id: 'l3', user_id: '2', email: 'adm@kpi.go.th', success: false, reason: 'wrong_password', ip: '49.228.7.12', user_agent: 'Mozilla/5.0 (Linux; Android 14) Chrome/129.0 Mobile', created_at: now },
    { id: 'l4', user_id: null, email: 'test@test.com', success: false, reason: 'unknown_email', ip: '185.220.101.3', user_agent: 'python-requests/2.31', created_at: now },
    { id: 'l5', user_id: '3', email: 'ed@kpi.go.th', success: true, reason: 'ok_must_change', ip: '203.150.10.9', user_agent: 'Mozilla/5.0 (Macintosh; Mac OS X 14) Safari/605.1', created_at: now },
  ];
  ok(r, q.query.failed === '1' ? rows.filter((x) => !x.success) : rows);
});
app.post('/api/admin/users/:id/unlock', (_q, r) => ok(r, {}));
let inactiveDays = 0;
app.get('/api/admin/users/policy', (_q, r) => ok(r, { inactive_days: inactiveDays, choices: [0, 30, 60, 90, 180, 365] }));
app.put('/api/admin/users/policy', express.json(), (q, r) => { inactiveDays = Number(q.body?.inactive_days) || 0; ok(r, { inactive_days: inactiveDays, choices: [0, 30, 60, 90, 180, 365], suspended: inactiveDays ? 1 : 0 }); });
app.get('/api/admin/users/export/:kind', (q, r) => {
  r.setHeader('Content-Type', 'text/csv; charset=utf-8');
  r.setHeader('Content-Disposition', `attachment; filename="${q.params.kind}-mock.csv"`);
  r.send('\uFEFFอีเมล,บทบาท\r\nadmin@kpi.go.th,Superadmin\r\n');
});
app.post('/api/admin/users/:id/revoke-sessions', (_q, r) => ok(r, { ok: true }));

const l3 = (th) => ({ th, en: th + ' (EN)', zh: th + ' (中)' });
app.get('/api/admin/knowledge-sources', (_q, r) => ok(r, { folder: 'C:/app/knowledge-sources', extensions: ['.pdf', '.docx', '.txt'], sources: [
  { id: 's1', kind: 'file', title: 'เอกสารตัวอย่าง.pdf', origin: 'a.pdf', file_size: 12000, status: 'ready', error: null, char_count: 900, chunk_count: 5, is_active: true, created_at: now, updated_at: now },
  { id: 's2', kind: 'url', title: 'kpi.ac.th', origin: 'https://kpi.ac.th', file_size: null, status: 'error', error: 'เปิดลิงก์ไม่ได้ (HTTP 403)', char_count: 0, chunk_count: 0, is_active: false, created_at: now, updated_at: now } ] }));
app.get('/api/admin/ai-settings', (_q, r) => ok(r, { enabled: true, apiUrl: 'https://ark.example/api/v3/chat/completions', model: 'doubao', timeoutMs: 20000, temperature: 0.6, maxTokens: 512, strictMode: true, extraInstructions: '', refusal: l3('ขออภัย'), webEnabled: false, webProvider: 'wikipedia', webScopeTerms: '', webMaxResults: 3, webApiKeySet: false, webApiKeyHint: '', apiKeySet: true, apiKeyHint: '••••1234', ready: true, credentialsReady: true }));
const rooms = [0, 1, 2].map((i) => ({ id: 'r' + i, slug: 'zone-' + i, name: 'โซนที่ ' + (i + 1), floor_level: 1, position_x: i * 20, position_z: 0, size_width: 16, size_height: 12, display_order: i + 1, room_style: null, is_custom: false, doors_custom: false, show_niches: null, show_windows: null, windows: null, doors: null, name_i18n: l3('โซนที่ ' + (i + 1)), wall_images: null }));
const exhibits = [0, 1, 2, 3].map((i) => ({ id: 'e' + i, room_id: 'r' + (i % 3), slug: 'b' + i, category: 'history', title: l3('บอร์ด ' + (i + 1)), description: l3('คำบรรยายบอร์ด'), image_urls: ['/images/exhibits/rambhai/kpi-institute--zone-1-about-kpi--mission.svg'], layout_wall: 0, layout_offset: 0, layout_width: 2, layout_mount: 'standee', layout_height: null, hidden_in_room: false, is_custom: false, display_order: i }));
app.get('/api/admin/exhibitions/:id/layout', (_q, r) => ok(r, { exhibition: { id: 'a', title: '100 ปี สถาปนาบรมราชินี' }, rooms, exhibits }));
app.get('/api/admin/home-history', (_q, r) => ok(r, { custom: false, content: { title: l3('ประวัติ'), intro: l3('บทนำ'), highlights: [{ icon: '🏛', title: l3('ไฮไลต์'), text: l3('รายละเอียด') }], timeline: [{ year: l3('2568'), title: l3('เหตุการณ์'), text: l3('รายละเอียด') }], source: l3('ที่มา') } }));
const q = (id, type, th, opts) => ({ id, type, text: l3(th), required: true, options: (opts || []).map((o, i) => ({ id: 'o' + i, text: l3(o) })) });
app.get('/api/admin/survey', (_q, r) => ok(r, { custom: false, content: { enabled: true, title: l3('แบบสอบถามความพึงพอใจ'), intro: l3('ขอบคุณ'), thanks: l3('ขอบคุณที่ตอบ'), questions: [q('q1', 'rating', 'ความพึงพอใจโดยรวม'), q('q2', 'single', 'ท่านทราบข้อมูลจากช่องทางใด', ['เว็บไซต์', 'โซเชียล']), q('q3', 'text', 'ข้อเสนอแนะ')] } }));
app.get('/api/admin/survey/summary', (_q, r) => ok(r, { total: 42, firstAt: now, lastAt: now, daily: days.map((d) => ({ day: d.day, count: 3 })), questions: [{ id: 'q1', type: 'rating', text: l3('ความพึงพอใจโดยรวม'), required: true, answered: 42, average: 4.4, distribution: [0, 1, 4, 14, 23] }, { id: 'q2', type: 'single', text: l3('ช่องทาง'), required: true, answered: 40, options: [{ id: 'o0', text: l3('เว็บไซต์'), count: 25 }, { id: 'o1', text: l3('โซเชียล'), count: 15 }] }] }));
app.post('/api/admin/ai-settings/models', (_q, r) => ok(r, { ok: true, message: 'พบ 2 โมเดล', models: [{ id: 'doubao-1', name: 'doubao-1' }, { id: 'skylark', name: 'skylark' }] }));
app.use('/api/admin', (_q, r) => ok(r, []));

module.paths.push(MODULES);
const RB = require(path.join(ROOT, 'deploy-windows', 'dist', 'src', 'content', 'rambhai.js'));
const built = RB.buildExhibitionDef();
const laid = RB.layoutRooms(built).map((r, i) => ({ ...r, id: 'r' + i }));
const boardsN = built.zones.reduce((s, z) => s + z.boards.length, 0);
const one = { id: 'ex1', slug: built.slug, title: built.title.th, description: built.description.th, floor_plan_url: null, is_published: true, room_count: built.zones.length, exhibit_count: boardsN, floor_count: new Set(laid.map((r) => r.floor)).size };
const doorDefs = RB.layoutDoors(laid);
const roomsPub = laid.map((r) => ({ doors: doorDefs.filter((d) => laid[d.from].id === r.id).map((d, k) => ({ id: 'd' + k, wall: d.wall, offset: d.offset, to_room_id: laid[d.to].id })), id: r.id, exhibition_id: 'ex1', slug: r.zone.slug, name: r.zone.name.th, description: r.zone.group.th, floor_level: r.floor, position_x: r.x, position_y: 0, position_z: r.z, size_width: r.w, size_height: r.h, thumbnail_url: r.zone.thumbnail, display_order: r.order, exhibit_count: r.zone.boards.length }));
const exhibitsPub = laid.flatMap((r) => RB.layoutBoards(r).map((b, k) => ({ id: r.id + '-b' + k, room_id: r.id, slug: b.slug, title: b.title.th, description: b.description.th, category: b.category, image_urls: b.images, model_3d_url: null, audio_url: null, video_url: b.video || null, position_x: b.x, position_y: 1.6, position_z: b.z, display_order: b.order, layout_wall: b.wall, layout_offset: b.offset, layout_width: b.width, layout_mount: b.mount || 'standee', layout_height: b.centerY ?? null, hidden_in_room: false })));
const pub = [one];
app.get('/api/exhibitions', (_q, r) => ok(r, pub));
// ภาษา: X-Language = en/zh → ใช้ภาพบอร์ดฉบับอังกฤษ (imagesEn) ถ้ามี (zh ใช้ชุดเดียวกับ en ในข้อมูลตัวอย่าง)
const imgEn = new Map(laid.flatMap((r) => RB.layoutBoards(r).map((b, k) => [r.id + '-b' + k, b.imagesEn])));
app.get('/api/exhibitions/:id/exhibits', (q, r) => {
  const lang = q.get('x-language') || 'th';
  ok(r, exhibitsPub.map((e) => (lang !== 'th' && imgEn.get(e.id) ? { ...e, image_urls: imgEn.get(e.id) } : e)));
});
app.get('/api/exhibitions/:id/hotspots', (_q, r) => ok(r, []));
app.get('/api/exhibits/:id', (q, r) => { const e = exhibitsPub.find((x) => x.id === q.params.id) || exhibitsPub[0]; ok(r, { ...e, hotspots: [], related_exhibits: [] }); });
// ทดสอบสไตล์ห้อง: /api/dev/style/r0/arched (gallery · arched · timber) — เปลี่ยนสไตล์ห้องในข้อมูลจำลอง
app.get('/api/dev/style/:room/:style', (q, r) => { const rm = roomsPub.find((x) => x.id === q.params.room); if (rm) rm.room_style = q.params.style === 'gallery' ? null : q.params.style; ok(r, rm ?? null); });
app.get('/api/exhibitions/:id', (q, r) => ok(r, { ...one, rooms: roomsPub, floors: [...new Set(roomsPub.map((r) => r.floor_level))].sort() }));
// แบบสอบถามฝั่งผู้เข้าชม (ตัวอย่างสำหรับทดสอบหน้าจอ)
app.get('/api/survey', (_q, r) => ok(r, { enabled: true, title: l3('แบบสอบถามความพึงพอใจ'), intro: l3('ขอเชิญตอบแบบสอบถามสั้น ๆ'), thanks: l3('ขอบคุณที่ตอบ'), questions: [q('q1', 'rating', 'ความพึงพอใจโดยรวม'), q('q2', 'single', 'ท่านทราบข้อมูลจากช่องทางใด', ['เว็บไซต์', 'โซเชียล']), q('q3', 'text', 'ข้อเสนอแนะ')] }));
app.get('/api/home/history', (_q, r) => ok(r, require('./history.json')));
app.get('/api/visits/summary', (_q, r) => ok(r, { enabled: true, total: 5230 }));
// ตารางคะแนนเกม (จำลองในหน่วยความจำ — สูตรเดียวกับ gameScoreService)
const scores = []; let scoreId = 1;
const PAIRS = { easy: 4, normal: 6, hard: 8 };
const topOf = (game, level) => scores.filter((s) => s.game === game && s.level === level).sort((a, b) => b.points - a.points || a.seconds - b.seconds || a.id - b.id).slice(0, 10).map((s, i) => ({ ...s, rank: i + 1 }));
[['มะลิ', 6, 25], ['ต้นกล้า', 8, 40], ['ใบเตย', 9, 55]].forEach(([name, moves, seconds]) => scores.push({ id: scoreId++, game: 'match', level: 'normal', name, moves, correct: null, seconds, points: Math.max(10, 720 - (moves - 6) * 15 - seconds * 2), at: now }));
scores.push({ id: scoreId++, game: 'quiz', level: '', name: 'ครูนก', moves: null, correct: 7, seconds: 70, points: 870, at: now });
app.get('/api/games/:game/leaderboard', (q, r) => { const level = q.params.game === 'quiz' ? '' : String(q.query.level || 'normal'); ok(r, { game: q.params.game, level, top: topOf(q.params.game, level) }); });
app.post('/api/games/:game/scores', (q, r) => {
  const game = q.params.game; const b = q.body || {}; const name = String(b.name || '').trim().slice(0, 24);
  if (!name) return r.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'กรุณาใส่ชื่อ' } });
  const level = game === 'quiz' ? '' : b.level || 'normal';
  const points = game === 'quiz' ? b.correct * 100 + Math.max(0, 240 - b.seconds) + Math.max(0, Math.min(b.combo || 0, b.correct) - 1) * 30 : Math.max(10, PAIRS[level] * 120 - (b.moves - PAIRS[level]) * 15 - b.seconds * 2 + Math.max(0, Math.min(b.combo || 1, PAIRS[level]) - 1) * 40);
  const row = { id: scoreId++, game, level, name, moves: b.moves ?? null, correct: b.correct ?? null, seconds: b.seconds, points, at: new Date().toISOString() };
  scores.push(row); const top = topOf(game, level); const mine = top.find((s) => s.id === row.id);
  r.status(201).json({ success: true, data: { points, rank: mine ? mine.rank : null, top } });
});
app.use('/api', (_q, r) => ok(r, []));
const PORT = Number(process.env.MOCK_PORT || 5000);
// ทดสอบโฟลเดอร์ย่อย: SERVE_DIST=1 → เสิร์ฟ frontend/dist (build ด้วย base /kpl/) ที่ /kpl/ พร้อม SPA fallback
if (process.env.SERVE_DIST) {
  const path = require('path');
  const dist = path.join(__dirname, '..', 'frontend', 'dist');
  app.use('/kpl', express.static(dist));
  // จำลองการเปิดที่รากโดเมน (เช่น kpl.thcodecraft.com/exhibition/...)
  app.use(express.static(dist, { index: false }));
  app.get(['/', '/exhibition/*'], (q, r) => r.sendFile(path.join(dist, 'index.html')));
  app.get('/kpl/*', (q, r, n) => (path.extname(q.path) ? n() : r.sendFile(path.join(dist, 'index.html'))));
}
app.listen(PORT, () => console.log('mock API on http://localhost:' + PORT));
