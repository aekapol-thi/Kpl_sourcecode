import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  adminApi,
  setUnauthorizedHandler,
  type AdminExhibition,
  type AdminUser,
  type AiModelInfo,
  type AiSettings,
  type AiTestResult,
  type StaffRole,
  type WebTestReport,
} from '@/services/adminApi';
import { SourcesPanel } from './AdminSources';
import { VisitorsPanel } from './AdminVisitors';
import { HomePanel } from './AdminHome';
import { SurveyPanel } from './AdminSurvey';
import { DashboardPanel, type AdminTab, type HealthInfo } from './AdminDashboard';
import { ChangePasswordModal, ForcePasswordChange, UsersPanel, canManageUsers } from './AdminUsers';
import { NewsPanel } from './AdminNews';
import { withBase } from '@/utils/base';
import { BASE } from '@/utils/base';
import '@/styles/admin.css';
import '@/styles/admin-vuexy.css';
import '@/styles/admin-login.css';
import '@/styles/admin-hall.css';

/**
 * Admin Portal (/admin) — สำหรับผู้ดูแลระบบ (Superadmin ที่สร้างตอนติดตั้ง)
 *  - เปิด/ปิดการแสดงนิทรรศการบนหน้าเว็บ
 *  - ตั้งค่าผู้ช่วย AI (BytePlus) โดยไม่ต้องแก้ไฟล์ .env หรือ Restart App
 * หน้าจอนี้ใช้ภาษาไทยอย่างเดียว (สำหรับเจ้าหน้าที่)
 */
const BASE_NAV_GROUPS: { label: string; items: { key: AdminTab; label: string; icon: string }[] }[] = [
  {
    label: 'เนื้อหา',
    items: [
      { key: 'exhibitions', label: 'นิทรรศการ', icon: '🏛' },
      { key: 'home', label: 'หน้าแรก', icon: '🏠' },
      { key: 'news', label: 'ข่าวสาร', icon: '📰' },
    ],
  },
  {
    label: 'รายงาน',
    items: [
      { key: 'visitors', label: 'สถิติผู้เข้าชม', icon: '📊' },
      { key: 'survey', label: 'แบบสอบถาม', icon: '📝' },
    ],
  },
];

/** เมนูขั้นสูงที่เกี่ยวกับ AI — แสดงเฉพาะ Superadmin (เซิร์ฟเวอร์บังคับซ้ำ: Administrator/Editor เรียก API ได้ 403) */
const AI_GROUP = {
  label: 'ขั้นสูง',
  items: [
    { key: 'ai' as AdminTab, label: 'ตั้งค่าผู้ช่วย AI', icon: '💬' },
    { key: 'sources' as AdminTab, label: 'แหล่งความรู้ AI', icon: '📚' },
  ],
};
const AI_TABS: AdminTab[] = ['ai', 'sources'];

/** เมนูตามบทบาท: "ขั้นสูง (AI)" เฉพาะ Superadmin · "ผู้ใช้งาน" เฉพาะ Superadmin / Administrator */
const navFor = (role?: StaffRole | null) => [
  ...BASE_NAV_GROUPS,
  ...(role === 'superadmin' ? [AI_GROUP] : []),
  ...(canManageUsers(role) ? [{ label: 'ระบบ', items: [{ key: 'users' as AdminTab, label: 'ผู้ใช้งาน', icon: '👥' }] }] : []),
];
const allItemsFor = (role?: StaffRole | null) => [{ key: 'dashboard' as AdminTab, label: 'ภาพรวม', icon: '▦' }, ...navFor(role).flatMap((g) => g.items)];

const QUICK_CREATE_USER = { key: 'users' as AdminTab, label: 'เพิ่มผู้ใช้งาน', hint: 'สร้างบัญชีและกำหนดบทบาท', icon: '👥' };
const QUICK_CREATE: { key: AdminTab; label: string; hint: string; icon: string }[] = [
  { key: 'news', label: 'เพิ่มข่าวสาร', hint: 'ประกาศข่าวและกิจกรรม', icon: '📰' },
  { key: 'survey', label: 'แก้แบบสอบถาม', hint: 'คำถามและสรุปผล', icon: '📝' },
  { key: 'home', label: 'แก้ข้อความหน้าแรก', hint: 'ชื่อ ประวัติ เส้นเวลา', icon: '🏠' },
];

const PAGE_INFO: Record<AdminTab, { title: string; desc: string }> = {
  dashboard: { title: 'ภาพรวมระบบ', desc: 'สรุปนิทรรศการ ผู้เข้าชม และสถานะของระบบ' },
  exhibitions: { title: 'นิทรรศการ', desc: 'เปิด/ซ่อนการแสดงนิทรรศการบนหน้าเว็บ' },
  home: { title: 'หน้าแรก', desc: 'แก้ไขข้อความและเนื้อหาส่วนวาระสำคัญบนหน้าแรก' },
  news: { title: 'ข่าวสาร', desc: 'เพิ่ม แก้ไข และเผยแพร่ข่าวสารและกิจกรรมบนหน้า /news' },
  rooms: { title: 'ห้องและประตู', desc: 'จัดการห้องจัดแสดง ประตู หน้าต่าง และภาพผนัง' },
  layout: { title: 'จัดวางภาพ', desc: 'อัปโหลดและวางบอร์ดนิทรรศการในแต่ละห้อง' },
  visitors: { title: 'สถิติผู้เข้าชม', desc: 'จำนวนผู้เข้าชมรายวัน รายเดือน และรายปี' },
  ai: { title: 'ตั้งค่าผู้ช่วย AI', desc: 'การตั้งค่าขั้นสูงของผู้ช่วย AI (ปัจจุบันไม่แสดงต่อผู้เข้าชม)' },
  sources: { title: 'แหล่งความรู้ AI', desc: 'เอกสารและเว็บที่ใช้เป็นฐานความรู้ของ AI' },
  survey: { title: 'แบบสอบถาม', desc: 'สร้างและแก้คำถาม สรุปผล รายงาน PDF และ QR Code ของแบบสอบถามความพึงพอใจ' },
  users: { title: 'ผู้ใช้งาน', desc: 'จัดการบัญชีผู้ใช้ Admin Portal บทบาท และรหัสผ่าน' },
};

export function AdminPage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(adminApi.hasToken());
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('admin-side-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const createRef = useRef<HTMLDivElement>(null);

  const go = useCallback((next: AdminTab) => {
    setTab(next);
    setQuery('');
    setSearchOpen(false);
    setCreateOpen(false);
    setMobileOpen(false);
  }, []);

  const manager = canManageUsers(user?.role);
  const isSuper = user?.role === 'superadmin';
  const results = allItemsFor(user?.role).filter((i) => i.label.toLowerCase().includes(query.trim().toLowerCase()));

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  useEffect(() => {
    try {
      localStorage.setItem('admin-side-collapsed', collapsed ? '1' : '0');
    } catch {
      /* ใช้งานต่อได้แม้เก็บค่าไม่ได้ */
    }
  }, [collapsed]);

  // ปิดเมนูเลื่อนลงเมื่อคลิกนอกกล่อง
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(t)) setSearchOpen(false);
      if (createRef.current && !createRef.current.contains(t)) setCreateOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  useEffect(() => {
    document.title = 'Admin Portal · เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี';
    setUnauthorizedHandler(() => setUser(null));
    if (adminApi.hasToken()) {
      adminApi
        .me()
        .then(setUser)
        .catch(() => setUser(null))
        .finally(() => setChecking(false));
    }
    return () => setUnauthorizedHandler(null);
  }, []);

  // สถานะระบบ + เวอร์ชันเว็บ (ใช้ในแถบข้างและหน้าภาพรวม) รีเฟรชทุก 60 วินาที
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const load = () => {
      fetch(`${BASE}/api/health`)
        .then((r) => r.json())
        .then((h) => alive && setHealth(h as HealthInfo))
        .catch(() => alive && setHealth({ status: 'down', db: 'down', redis: 'down', uptime_seconds: 0 }));
      fetch(`${BASE}/version.txt`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.text() : null))
        .then((v) => alive && setVersion(v ? v.trim() : null))
        .catch(() => undefined);
    };
    load();
    const id = window.setInterval(load, 60000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [user]);

  if (checking) {
    return (
      <main className="admin admin-center">
        <div className="admin-spinner" aria-label="กำลังโหลด" />
      </main>
    );
  }

  if (!user) return <LoginView onLogin={setUser} />;
  // บัญชีที่ผู้ดูแลสร้าง/รีเซ็ตรหัสให้: ต้องตั้งรหัสผ่านของตัวเองก่อนเข้าเมนูอื่น
  if (user.must_change_password)
    return (
      <ForcePasswordChange
        user={user}
        onDone={setUser}
        onLogout={() => {
          adminApi.logout();
          setUser(null);
        }}
      />
    );

  return (
    <main className={`admin ad-shell${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}>
      <aside className="ad-side" aria-label="เมนูหลัก">
        <div className="ad-side-head">
          <span className="ad-logo" aria-hidden="true">◆</span>
          <div className="ad-brand-text">
            <strong>Admin Portal</strong>
            <small>เทิดพระเกียรติ สมเด็จพระนางเจ้ารำไพพรรณี</small>
          </div>
          <button type="button" className="ad-icon-btn ad-collapse" onClick={() => setCollapsed((c) => !c)} aria-label="ย่อ/ขยายเมนู" title="ย่อ/ขยายเมนู">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v14H4Zm5 0v14" /></svg>
          </button>
        </div>

        <div className="ad-side-scroll">
          <nav className="ad-group" aria-label="ภาพรวม">
            <button type="button" className={`ad-item${tab === 'dashboard' ? ' is-on' : ''}`} onClick={() => go('dashboard')} aria-current={tab === 'dashboard' ? 'page' : undefined} title="ภาพรวม">
              <span className="ad-item-ico" aria-hidden="true">▦</span>
              <span className="ad-item-label">ภาพรวม</span>
            </button>
          </nav>

          {navFor(user.role).map((g) => (
            <nav className="ad-group" key={g.label} aria-label={g.label}>
              <h4>{g.label}</h4>
              {g.items.map((it) => (
                <button
                  key={it.key}
                  type="button"
                  className={`ad-item${tab === it.key ? ' is-on' : ''}`}
                  onClick={() => go(it.key)}
                  aria-current={tab === it.key ? 'page' : undefined}
                  title={it.label}
                >
                  <span className="ad-item-ico" aria-hidden="true">{it.icon}</span>
                  <span className="ad-item-label">{it.label}</span>
                </button>
              ))}
            </nav>
          ))}
        </div>

        <div className="ad-side-foot">
          <div className="ad-status">
            <div className="ad-status-top">
              <span className={`ad-dot ${health?.status === 'ok' ? 'ok' : health ? 'warn' : ''}`} />
              <b>สถานะระบบ</b>
            </div>
            <small>{health ? (health.status === 'ok' ? 'ทำงานปกติ · ฐานข้อมูลเชื่อมต่อแล้ว' : 'พบความผิดปกติ ตรวจที่ภาพรวม') : 'กำลังตรวจสอบ…'}</small>
          </div>
          <div className="ad-profile">
            <span className="ad-avatar" aria-hidden="true">{(user.display_name || user.email).slice(0, 1).toUpperCase()}</span>
            <div className="ad-profile-text">
              <b title={user.email}>{user.display_name || user.email}</b>
              <small>{user.role_label ?? 'ผู้ดูแลระบบ'}</small>
            </div>
            <button type="button" className="ad-icon-btn" onClick={() => setPwOpen(true)} aria-label="เปลี่ยนรหัสผ่านของฉัน" title="เปลี่ยนรหัสผ่านของฉัน">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5Z" /></svg>
            </button>
            <button
              type="button"
              className="ad-icon-btn"
              onClick={() => {
                adminApi.logout();
                setUser(null);
              }}
              aria-label="ออกจากระบบ"
              title="ออกจากระบบ"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" /></svg>
            </button>
          </div>
        </div>
      </aside>
      <div className="ad-overlay" onClick={() => setMobileOpen(false)} aria-hidden="true" />

      <div className="ad-main">
        <header className="ad-top">
          <button type="button" className="ad-icon-btn ad-burger" onClick={() => setMobileOpen(true)} aria-label="เปิดเมนู">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>

          <div className="ad-search" ref={searchRef}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 21-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" /></svg>
            <input
              type="search"
              value={query}
              placeholder="ค้นหาเมนู…"
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results[0]) go(results[0].key);
                if (e.key === 'Escape') setSearchOpen(false);
              }}
              aria-label="ค้นหาเมนู"
            />
            {searchOpen && query.trim() && (
              <div className="ad-pop ad-search-pop" role="listbox">
                {results.length === 0 ? (
                  <p>ไม่พบเมนูที่ตรงกัน</p>
                ) : (
                  results.map((r) => (
                    <button type="button" key={r.key} role="option" onClick={() => go(r.key)}>
                      <span aria-hidden="true">{r.icon}</span> {r.label}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="ad-top-actions">
            <div className="ad-create" ref={createRef}>
              <button type="button" className="ad-create-btn" aria-haspopup="menu" aria-expanded={createOpen} onClick={() => setCreateOpen((o) => !o)}>
                <span aria-hidden="true">＋</span> สร้างด่วน <i className="ad-caret" aria-hidden="true" />
              </button>
              {createOpen && (
                <div className="ad-pop ad-create-pop" role="menu">
                  {(manager ? [...QUICK_CREATE, QUICK_CREATE_USER] : QUICK_CREATE).map((q) => (
                    <button type="button" role="menuitem" key={q.label} onClick={() => go(q.key)}>
                      <span aria-hidden="true">{q.icon}</span>
                      <span>
                        <b>{q.label}</b>
                        <small>{q.hint}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Link to="/" className="ad-icon-btn" aria-label="ดูหน้าเว็บไซต์" title="ดูหน้าเว็บไซต์" target="_blank" rel="noopener noreferrer">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" /></svg>
            </Link>
            <button type="button" className="ad-icon-btn" onClick={toggleFullscreen} aria-label="เต็มจอ" title="เต็มจอ">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
            </button>
            <div className="ad-user">
              <span className="ad-avatar" aria-hidden="true">{(user.display_name || user.email).slice(0, 1).toUpperCase()}</span>
              <div>
                <b>{user.display_name || user.email}</b>
                <small>{user.role_label ?? 'ผู้ดูแลระบบ'}</small>
              </div>
            </div>
          </div>
        </header>

        <div className="ad-scroll">
          <div className="ad-pagehead">
            <div>
              <h1>{PAGE_INFO[tab].title}</h1>
              <p>{PAGE_INFO[tab].desc}</p>
            </div>
            <ol className="ad-crumbs" aria-label="breadcrumb">
              <li><button type="button" onClick={() => go('dashboard')}>แอดมิน</button></li>
              {tab !== 'dashboard' && <li aria-current="page">{PAGE_INFO[tab].title}</li>}
              {tab === 'dashboard' && <li aria-current="page">ภาพรวม</li>}
            </ol>
          </div>

          <section className={['dashboard', 'home', 'users'].includes(tab) ? 'admin-content admin-content-wide' : 'admin-content'}>
            {tab === 'dashboard' && <DashboardPanel onGo={go} health={health} version={version} user={user} />}
            {tab === 'exhibitions' && <ExhibitionsPanel />}
            {tab === 'home' && <HomePanel />}
            {tab === 'news' && <NewsPanel />}
            {tab === 'visitors' && <VisitorsPanel adminName={user.display_name || user.email} isSuper={isSuper} />}
            {tab === 'ai' && isSuper && <AiSettingsPanel />}
            {tab === 'sources' && isSuper && <SourcesPanel />}
            {AI_TABS.includes(tab) && !isSuper && <p className="admin-alert admin-alert-error">เมนูนี้สำหรับ Superadmin เท่านั้น</p>}
            {tab === 'survey' && <SurveyPanel />}
            {tab === 'users' && manager && <UsersPanel me={user} />}
            {tab === 'users' && !manager && <p className="admin-alert admin-alert-error">บทบาทของคุณไม่มีสิทธิ์จัดการผู้ใช้งาน</p>}
          </section>
        </div>
      </div>
      {pwOpen && <ChangePasswordModal onClose={() => setPwOpen(false)} onChanged={setUser} />}
    </main>
  );
}

// ---------------------------------------------------------------------------
/**
 * หน้าเข้าสู่ระบบ: ซ้าย = พระบรมฉายาลักษณ์ในกรอบทอง + ลายพระหัตถ์ทอง + ชื่องาน · ขวา = ฟอร์ม
 * (จอแคบ: ภาพย่อเป็นแถบหัวด้านบน ฟอร์มอยู่ใต้)
 */
function LoginView({ onLogin }: { onLogin: (u: AdminUser) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onLogin(await adminApi.login(email, password));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const caps = (e: ReactKeyboardEvent<HTMLInputElement>) => setCapsOn(e.getModifierState?.('CapsLock') ?? false);

  return (
    <main className="al">
      <section className="al-art" aria-hidden="true">
        <div className="al-glow" />
        <figure className="al-portrait">
          <img src={withBase('/images/exhibits/rambhai/boards/portrait.webp')} alt="" />
        </figure>
        <div className="al-sign" />
        <div className="al-art-text">
          <small>เทิดพระเกียรติ</small>
          <strong>สมเด็จพระนางเจ้ารำไพพรรณี</strong>
          <span>พระบรมราชินี ในรัชกาลที่ 7</span>
          <em>120 ปี พระราชสมภพ · 100 ปี สถาปนาพระบรมราชินี</em>
        </div>
      </section>

      <section className="al-panel">
        <form className="al-form" onSubmit={submit}>
          <div className="al-head">
            <img className="al-logo" src={withBase('/images/brand/king.png')} alt="ตราสถาบันพระปกเกล้า" width="300" height="300" decoding="async" />
            <div>
              <h1>Admin Portal</h1>
              <p>ระบบจัดการนิทรรศการเสมือนจริง</p>
            </div>
          </div>

          <h2>ยินดีต้อนรับ</h2>
          <p className="al-sub">เข้าสู่ระบบด้วยบัญชีเจ้าหน้าที่ที่ได้รับจากผู้ดูแลระบบ</p>

          {error && (
            <div className="al-error" role="alert">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M12 3 1.5 21h21L12 3Zm0 6v5m0 3.5v.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <label className="al-field">
            <span>อีเมล</span>
            <div className="al-input">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M3.5 6.5h17v11h-17zM3.5 7l8.5 6.5L20.5 7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              </svg>
              <input
                type="email"
                autoComplete="username"
                placeholder="name@example.go.th"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
          </label>

          <label className="al-field">
            <span>รหัสผ่าน</span>
            <div className="al-input">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <rect x="5" y="10.5" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
                <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
              </svg>
              <input
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyUp={caps}
                onKeyDown={caps}
                onBlur={() => setCapsOn(false)}
                required
              />
              <button type="button" className="al-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} aria-pressed={showPw}>
                {showPw ? (
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c5 0 8.5 4.5 9.5 6-.5.8-1.6 2.3-3.2 3.6M6.4 7.6C4.6 8.9 3.3 10.7 2.5 12c1 1.5 4.5 6 9.5 6 1.4 0 2.7-.3 3.8-.9M9.9 9.9a3 3 0 0 0 4.2 4.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path d="M2.5 12C3.5 10.5 7 6 12 6s8.5 4.5 9.5 6c-1 1.5-4.5 6-9.5 6s-8.5-4.5-9.5-6Z" fill="none" stroke="currentColor" strokeWidth="1.7" />
                    <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                )}
              </button>
            </div>
            {capsOn && <small className="al-caps">Caps Lock เปิดอยู่</small>}
          </label>

          <button type="submit" className="al-submit" disabled={busy}>
            {busy ? <span className="al-spin" aria-hidden="true" /> : null}
            {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
          </button>

          <p className="al-note">
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path d="M12 2.5 4.5 5.5v6c0 4.6 3.2 8.6 7.5 10 4.3-1.4 7.5-5.4 7.5-10v-6L12 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
            ใส่รหัสผ่านผิด 5 ครั้งติดกัน บัญชีจะถูกล็อก 15 นาที — ลืมรหัสผ่านให้ติดต่อผู้ดูแลระบบ
          </p>

          <Link to="/" className="al-back">
            ← กลับหน้าเว็บไซต์
          </Link>
        </form>
      </section>
    </main>
  );
}

// ---------------------------------------------------------------------------
function ExhibitionsPanel() {
  const [items, setItems] = useState<AdminExhibition[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    adminApi
      .listExhibitions()
      .then(setItems)
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const toggle = async (ex: AdminExhibition) => {
    setBusyId(ex.id);
    setError(null);
    try {
      const next = !ex.is_published;
      await adminApi.setPublished(ex.id, next);
      setItems((list) => list?.map((x) => (x.id === ex.id ? { ...x, is_published: next } : x)) ?? null);
      setNotice(`${next ? 'เปิดแสดง' : 'ซ่อน'} “${ex.title}” แล้ว`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  const shown = items?.filter((x) => x.is_published).length ?? 0;

  return (
    <>
      <div className="admin-section-head">
        <div>
          <h2>จัดการการแสดงนิทรรศการ</h2>
          <p>
            เปิด/ปิดการแสดงบนหน้าแรกของเว็บไซต์ — นิทรรศการที่ซ่อนไว้จะไม่แสดงในรายการ และเข้าผ่านลิงก์ตรงไม่ได้
            (ข้อมูลไม่ถูกลบ เปิดกลับได้ทุกเมื่อ)
          </p>
        </div>
        {items && (
          <span className="admin-pill">
            แสดงอยู่ {shown} / {items.length}
          </span>
        )}
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">{notice}</div>}
      {!items && !error && <div className="admin-spinner" aria-label="กำลังโหลด" />}

      <div className="admin-ex-list">
        {items?.map((ex) => (
          <article key={ex.id} className={ex.is_published ? 'admin-ex' : 'admin-ex is-hidden'}>
            <div className="admin-ex-banner">
              <img src={withBase('/images/slides/p1-01.webp')} alt="" />
              <span className={ex.is_published ? 'admin-status is-on' : 'admin-status'}>
                {ex.is_published ? '● แสดงบนเว็บไซต์' : '○ ซ่อนอยู่'}
              </span>
            </div>
            <div className="admin-ex-body">
              <div className="admin-ex-title">
                <h3>{ex.title}</h3>
              </div>
              <span className="admin-ex-slug">/{ex.slug}</span>
              {ex.description && <p className="admin-ex-desc">{ex.description}</p>}
              <div className="admin-ex-meta">
                <span>
                  <b>{ex.room_count}</b> ห้องจัดแสดง
                </span>
                <span>
                  <b>{ex.exhibit_count}</b> ชิ้นงาน
                </span>
                <span>
                  <b>{ex.floor_count}</b> ชั้น
                </span>
              </div>
            <div className="admin-ex-actions">
              <label className="admin-switch" title={ex.is_published ? 'คลิกเพื่อซ่อน' : 'คลิกเพื่อแสดง'}>
                <input
                  type="checkbox"
                  checked={ex.is_published}
                  disabled={busyId === ex.id}
                  onChange={() => void toggle(ex)}
                  aria-label={`แสดง ${ex.title} บนเว็บไซต์`}
                />
                <span className="admin-switch-track" aria-hidden="true">
                  <span className="admin-switch-thumb" />
                </span>
                <span className="admin-switch-label">{ex.is_published ? 'เปิด' : 'ปิด'}</span>
              </label>
              {ex.is_published ? (
                <a className="admin-btn admin-btn-ghost" href={`/exhibition/${ex.slug}`} target="_blank" rel="noreferrer">
                  เปิดดู ↗
                </a>
              ) : (
                <span className="admin-btn admin-btn-ghost is-disabled" title="เปิดแสดงก่อนจึงจะเข้าชมได้">
                  เปิดดู ↗
                </span>
              )}
            </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
type AiForm = Omit<AiSettings, 'apiKeySet' | 'apiKeyHint' | 'ready' | 'credentialsReady' | 'webApiKeySet' | 'webApiKeyHint'> & {
  apiKey: string;
  webApiKey: string;
};

function AiSettingsPanel() {
  const [saved, setSaved] = useState<AiSettings | null>(null);
  const [form, setForm] = useState<AiForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<AiTestResult | null>(null);
  const [models, setModels] = useState<AiModelInfo[]>([]);
  const [modelsMsg, setModelsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [webQuery, setWebQuery] = useState("สถาบันพระปกเกล้าก่อตั้งเมื่อใด");
  const [webReport, setWebReport] = useState<WebTestReport | null>(null);
  const [webTesting, setWebTesting] = useState(false);

  const fetchModels = useCallback(async (override: { apiUrl?: string; apiKey?: string } = {}) => {
    setLoadingModels(true);
    try {
      const r = await adminApi.listModels(override);
      setModels(r.models);
      setModelsMsg({ ok: r.ok, text: r.message });
    } catch (err) {
      setModelsMsg({ ok: false, text: (err as Error).message });
    } finally {
      setLoadingModels(false);
    }
  }, []);

  const apply = (s: AiSettings) => {
    setSaved(s);
    const { apiKeySet: _a, apiKeyHint: _b, ready: _c, credentialsReady: _f, webApiKeySet: _d, webApiKeyHint: _e, ...rest } = s;
    setForm({ ...rest, apiKey: '', webApiKey: '' });
  };

  useEffect(() => {
    adminApi
      .getAiSettings()
      .then((s) => {
        apply(s);
        // ตั้ง URL + Key ไว้แล้ว → ดึงรายชื่อโมเดลมาให้เลือกทันที
        if (s.apiUrl && s.apiKeySet) void fetchModels();
      })
      .catch((e: Error) => setError(e.message));
  }, [fetchModels]);

  if (!form || !saved) {
    return error ? <div className="admin-alert admin-alert-error">{error}</div> : <div className="admin-spinner" />;
  }

  const set = <K extends keyof AiForm>(key: K, value: AiForm[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { apiKey, webApiKey, ...rest } = form;
      // ช่อง API Key ว่าง = ใช้ key เดิม
      const result = await adminApi.saveAiSettings({
        ...rest,
        ...(apiKey.trim() ? { apiKey } : {}),
        ...(webApiKey.trim() ? { webApiKey } : {}),
      });
      apply(result);
      setNotice('บันทึกการตั้งค่าแล้ว — มีผลกับแชทของผู้เข้าชมภายในไม่กี่วินาที ไม่ต้อง Restart App');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const runWebTest = async () => {
    setWebTesting(true);
    setWebReport(null);
    try {
      setWebReport(
        await adminApi.testWeb({
          query: webQuery,
          provider: form.webProvider,
          apiKey: form.webApiKey || undefined,
          scopeTerms: form.webScopeTerms,
        })
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setWebTesting(false);
    }
  };

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    try {
      setTest(await adminApi.testAi({ apiUrl: form.apiUrl, model: form.model, apiKey: form.apiKey || undefined }));
    } catch (err) {
      setTest({ ok: false, message: (err as Error).message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <form onSubmit={save}>
      <div className="admin-section-head">
        <div>
          <h2>ตั้งค่าผู้ช่วย AI</h2>
          <p>ผู้ช่วยตอบคำถามผู้เข้าชมผ่าน BytePlus ModelArk — ค่าที่บันทึกที่นี่ใช้แทนค่าในไฟล์ .env</p>
        </div>
        <span className={saved.ready ? 'admin-pill is-ok' : 'admin-pill is-warn'}>
          {saved.ready
            ? '● พร้อมใช้งาน'
            : saved.credentialsReady
              ? '○ แชทปิดอยู่ · แปลภาษาใช้ได้'
              : saved.enabled
                ? '○ ตั้งค่ายังไม่ครบ'
                : '○ ปิดใช้งาน'}
        </span>
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">{notice}</div>}

      <div className="admin-card">
        <h3>การทำงาน</h3>
        <ToggleRow
          label="เปิดใช้ผู้ช่วย AI"
          hint="ปิดแล้วปุ่มแชทจะหายไปจากหน้านิทรรศการ — ไม่กระทบการแปลภาษาใน Admin (ใช้การเชื่อมต่อด้านล่างเหมือนกัน ขอแค่ URL/คีย์/โมเดลครบ)"
          checked={form.enabled}
          onChange={(v) => set('enabled', v)}
        />
        <ToggleRow
          label="ตอบเฉพาะเรื่องในนิทรรศการ (แนะนำ)"
          hint="ถ้าไม่พบข้อมูลใน Knowledge Base หรือชิ้นงาน จะตอบปฏิเสธทันทีด้วยข้อความด้านล่าง โดยไม่เรียก AI — กันการตอบนอกเรื่องและประหยัดค่าใช้จ่าย"
          checked={form.strictMode}
          onChange={(v) => set('strictMode', v)}
        />
      </div>

      <div className="admin-card">
        <h3>การเชื่อมต่อ BytePlus ModelArk</h3>
        <label className="admin-field">
          <span>API URL</span>
          <input
            value={form.apiUrl}
            onChange={(e) => set('apiUrl', e.target.value)}
            placeholder="https://ark.ap-southeast.bytepluses.com/api/v3/chat/completions"
          />
          <small className="admin-muted">กรอกถึง /chat/completions หรือกรอกแค่ .../api/v3 ก็ได้ — ระบบเติมส่วนท้ายให้เอง</small>
        </label>
        <div className="admin-grid-2">
          <div className="admin-field">
            <span>Model / Endpoint ID</span>
            {models.length > 0 && (
              <select
                className="admin-select"
                value={models.some((m) => m.id === form.model) ? form.model : ''}
                onChange={(e) => e.target.value && set('model', e.target.value)}
                aria-label="เลือกโมเดลจากรายการ"
              >
                <option value="">— เลือกจากรายการ ({models.length} โมเดล) —</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id}
                    {m.task ? `  ·  ${m.task}` : ''}
                    {m.ownedBy ? `  ·  ${m.ownedBy}` : ''}
                  </option>
                ))}
              </select>
            )}
            <input
              value={form.model}
              onChange={(e) => set('model', e.target.value)}
              placeholder={models.length ? 'หรือพิมพ์ชื่อโมเดล / Endpoint ID เอง' : 'เช่น seed-1-6-250615 หรือ ep-xxxx'}
              aria-label="ชื่อโมเดล"
            />
          </div>
          <label className="admin-field">
            <span>
              API Key{' '}
              {saved.apiKeySet && <em className="admin-muted">(ใช้อยู่: {saved.apiKeyHint})</em>}
            </span>
            <input
              type="password"
              autoComplete="new-password"
              value={form.apiKey}
              onChange={(e) => set('apiKey', e.target.value)}
              placeholder={saved.apiKeySet ? 'เว้นว่างไว้ = ใช้ key เดิม' : 'วาง API Key ที่นี่'}
            />
          </label>
        </div>
        <div className="admin-test-row">
          <button
            type="button"
            className="admin-btn admin-btn-ghost"
            onClick={() => void fetchModels({ apiUrl: form.apiUrl, apiKey: form.apiKey || undefined })}
            disabled={loadingModels}
          >
            {loadingModels ? 'กำลังดึงรายชื่อ…' : '🔄 ดึงรายชื่อโมเดลจาก API'}
          </button>
          {modelsMsg && (
            <span className={modelsMsg.ok ? 'admin-test is-ok' : 'admin-test is-fail'}>
              {modelsMsg.ok ? '✓' : '✕'} {modelsMsg.text}
            </span>
          )}
        </div>
        <div className="admin-test-row">
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void runTest()} disabled={testing}>
            {testing ? 'กำลังทดสอบ…' : '⚡ ทดสอบการเชื่อมต่อ'}
          </button>
          {test && (
            <span className={test.ok ? 'admin-test is-ok' : 'admin-test is-fail'}>
              {test.ok ? '✓' : '✕'} {test.message}
              {test.ok && test.latencyMs !== undefined && ` · ${test.latencyMs} ms`}
              {test.ok && test.reply && ` · ตอบว่า “${test.reply}”`}
            </span>
          )}
        </div>
      </div>

      <div className="admin-card">
        <h3>รูปแบบคำตอบ</h3>
        <div className="admin-grid-3">
          <label className="admin-field">
            <span>
              ความสร้างสรรค์ (Temperature): <b>{form.temperature.toFixed(1)}</b>
            </span>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.1}
              value={form.temperature}
              onChange={(e) => set('temperature', Number(e.target.value))}
            />
            <small className="admin-muted">ต่ำ = ตอบตรงข้อมูล · สูง = ภาษาหลากหลายขึ้น</small>
          </label>
          <label className="admin-field">
            <span>ความยาวคำตอบสูงสุด (tokens)</span>
            <input
              type="number"
              min={64}
              max={4096}
              step={32}
              value={form.maxTokens}
              onChange={(e) => set('maxTokens', Number(e.target.value))}
            />
          </label>
          <label className="admin-field">
            <span>เวลารอสูงสุด (วินาที)</span>
            <input
              type="number"
              min={3}
              max={120}
              value={Math.round(form.timeoutMs / 1000)}
              onChange={(e) => set('timeoutMs', Number(e.target.value) * 1000)}
            />
          </label>
        </div>
        <label className="admin-field">
          <span>คำสั่งเพิ่มเติมสำหรับผู้ช่วย (ไม่บังคับ)</span>
          <textarea
            rows={3}
            value={form.extraInstructions}
            onChange={(e) => set('extraInstructions', e.target.value)}
            placeholder="เช่น ใช้ภาษาสุภาพ เป็นกันเอง เรียกตัวเองว่า “น้องศาลา” และชวนผู้ชมเดินชมโซนถัดไปเสมอ"
          />
        </label>
      </div>

      <div className="admin-card">
        <h3>🌐 ค้นข้อมูลจากเว็บ เมื่อไม่มีใน Knowledge</h3>
        <ToggleRow
          label="ให้ AI ค้นข้อมูลจากเว็บ"
          hint="ใช้เฉพาะเมื่อไม่พบคำตอบใน Knowledge / ชิ้นงาน / แหล่งความรู้ และ เฉพาะคำถามที่อยู่ในขอบเขตด้านล่างเท่านั้น คำตอบจะระบุว่ามาจากเว็บ พร้อมลิงก์อ้างอิง (ยังไม่ผ่านการตรวจสอบโดยนิทรรศการ)"
          checked={form.webEnabled}
          onChange={(v) => set('webEnabled', v)}
        />
        <div className="admin-grid-2">
          <label className="admin-field">
            <span>แหล่งค้นหา</span>
            <select
              className="admin-select"
              value={form.webProvider}
              onChange={(e) => set('webProvider', e.target.value as AiForm['webProvider'])}
            >
              <option value="wikipedia">Wikipedia (ฟรี ไม่ต้องมี API Key)</option>
              <option value="tavily">Tavily Search (ค้นทั่วเว็บ — ต้องมี API Key)</option>
              <option value="brave">Brave Search (ค้นทั่วเว็บ — ต้องมี API Key)</option>
            </select>
          </label>
          {form.webProvider !== 'wikipedia' && (
            <label className="admin-field">
              <span>
                API Key ของ {form.webProvider === 'tavily' ? 'Tavily' : 'Brave Search'}{' '}
                {saved.webApiKeySet && <em className="admin-muted">(ใช้อยู่: {saved.webApiKeyHint})</em>}
              </span>
              <input
                type="password"
                autoComplete="new-password"
                value={form.webApiKey}
                onChange={(e) => set('webApiKey', e.target.value)}
                placeholder={saved.webApiKeySet ? 'เว้นว่างไว้ = ใช้ key เดิม' : 'วาง API Key ที่นี่'}
              />
            </label>
          )}
        </div>
        <label className="admin-field">
          <span>คำบอกขอบเขตเรื่อง (บรรทัดละ 1 คำ)</span>
          <textarea rows={6} value={form.webScopeTerms} onChange={(e) => set('webScopeTerms', e.target.value)} />
          <small className="admin-muted">
            ค้นเว็บก็ต่อเมื่อคำถามมีคำเหล่านี้อย่างน้อย 1 คำ และผลที่ได้ต้องมีคำเหล่านี้ด้วย — เพิ่มชื่อสถานที่ บุคคล หรือหัวข้อที่เกี่ยวกับนิทรรศการได้
            ยิ่งเฉพาะเจาะจง AI ยิ่งไม่หลุดไปตอบเรื่องอื่น
          </small>
        </label>
        <div className="admin-grid-3">
          <label className="admin-field">
            <span>จำนวนผลที่ให้ AI อ่าน (1–5)</span>
            <input
              type="number"
              min={1}
              max={5}
              value={form.webMaxResults}
              onChange={(e) => set('webMaxResults', Math.min(5, Math.max(1, Number(e.target.value) || 3)))}
            />
          </label>
        </div>
        <div className="admin-search-row">
          <input value={webQuery} onChange={(e) => setWebQuery(e.target.value)} aria-label="คำถามทดลองค้นเว็บ" />
          <button type="button" className="admin-btn admin-btn-ghost" onClick={() => void runWebTest()} disabled={webTesting}>
            {webTesting ? 'กำลังค้น…' : '🔍 ทดลองค้นเว็บ'}
          </button>
        </div>
        {webReport && (
          <div className="admin-web-report">
            <p className={webReport.results.length ? 'admin-test is-ok' : 'admin-test is-fail'}>
              {webReport.inScope ? `อยู่ในขอบเขต (พบคำว่า “${webReport.matchedTerm}”)` : 'อยู่นอกขอบเขต'} · {webReport.message}
              {webReport.dropped > 0 && ` · ตัดผลที่ไม่เกี่ยวข้องออก ${webReport.dropped} รายการ`}
            </p>
            {webReport.results.map((r) => (
              <article key={r.url} className="admin-hit">
                <header>
                  <strong>{r.title}</strong>
                </header>
                <p>{r.snippet.slice(0, 260)}…</p>
                <a href={r.url} target="_blank" rel="noreferrer" className="admin-link-btn">
                  {r.url.length > 80 ? `${r.url.slice(0, 80)}…` : r.url} ↗
                </a>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="admin-card">
        <h3>ข้อความปฏิเสธเมื่อถามนอกเรื่อง</h3>
        {(['th', 'en', 'zh'] as const).map((lang) => (
          <label className="admin-field" key={lang}>
            <span>{{ th: 'ภาษาไทย', en: 'English', zh: '中文' }[lang]}</span>
            <textarea
              rows={2}
              value={form.refusal[lang]}
              onChange={(e) => set('refusal', { ...form.refusal, [lang]: e.target.value })}
            />
          </label>
        ))}
      </div>

      <div className="admin-savebar">
        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => apply(saved)} disabled={saving}>
          ยกเลิกการแก้ไข
        </button>
        <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
          {saving ? 'กำลังบันทึก…' : 'บันทึกการตั้งค่า'}
        </button>
      </div>
    </form>
  );
}

function ToggleRow(props: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="admin-toggle-row">
      <span>
        <strong>{props.label}</strong>
        <small>{props.hint}</small>
      </span>
      <span className="admin-switch">
        <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
        <span className="admin-switch-track" aria-hidden="true">
          <span className="admin-switch-thumb" />
        </span>
      </span>
    </label>
  );
}
