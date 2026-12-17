import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, type AdminExhibition, type AdminUser, type VisitSummary } from '@/services/adminApi';

export type AdminTab = 'dashboard' | 'exhibitions' | 'home' | 'rooms' | 'layout' | 'visitors' | 'ai' | 'sources' | 'users' | 'survey' | 'news';

export interface HealthInfo {
  status: string;
  db: string;
  redis: string;
  uptime_seconds: number;
  sync_error?: string | null;
}

const nf = (n: number) => n.toLocaleString('th-TH');
const fmtUptime = (s: number) => {
  if (s < 90) return `${s} วินาที`;
  if (s < 5400) return `${Math.round(s / 60)} นาที`;
  if (s < 172800) return `${(s / 3600).toFixed(1)} ชั่วโมง`;
  return `${Math.round(s / 86400)} วัน`;
};
const shortDay = (d: string) => {
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
};

/** หน้าภาพรวมของ Admin: สถิติ, ผู้เข้าชม 7 วัน, สถานะระบบ, รายการนิทรรศการ, ทางลัด */
export function DashboardPanel({ onGo, health, version, user }: { onGo: (tab: AdminTab) => void; health: HealthInfo | null; version: string | null; user: AdminUser }) {
  const [exhibitions, setExhibitions] = useState<AdminExhibition[] | null>(null);
  const [visits, setVisits] = useState<VisitSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    adminApi
      .listExhibitions()
      .then((v) => alive && setExhibitions(v))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'โหลดข้อมูลนิทรรศการไม่สำเร็จ'));
    adminApi
      .visitsSummary(7)
      .then((v) => alive && setVisits(v))
      .catch(() => undefined); // สถิติผู้เข้าชมไม่บังคับ ไม่ให้ทั้งหน้าล้มเหลว
    return () => {
      alive = false;
    };
  }, []);

  const published = exhibitions?.filter((e) => e.is_published).length ?? 0;
  const rooms = exhibitions?.reduce((n, e) => n + (e.room_count || 0), 0) ?? 0;
  const exhibits = exhibitions?.reduce((n, e) => n + (e.exhibit_count || 0), 0) ?? 0;
  const daily = (visits?.daily ?? []).slice(-7);
  const maxDay = Math.max(1, ...daily.map((d) => d.visitors));

  const name = user.display_name || user.email;
  const donuts = [
    { label: 'เผยแพร่แล้ว', value: exhibitions?.length ? Math.round((published / exhibitions.length) * 100) : 0, color: '#c99a3a' },
    { label: 'วันนี้/สูงสุด', value: visits ? Math.min(100, Math.round((visits.stats.today.visitors / maxDay) * 100)) : 0, color: '#7a2f4e' },
    { label: 'ระบบปกติ', value: health?.status === 'ok' ? 100 : 0, color: '#2f9e6b' },
  ];
  const links: { tab: AdminTab; icon: string; label: string; color: string }[] = [
    { tab: 'home', icon: '🏠', label: 'แก้ข้อความหน้าแรก', color: '#f5e8d2' },
    { tab: 'news', icon: '📰', label: 'ข่าวสารและกิจกรรม', color: '#f9dbe6' },
    { tab: 'survey', icon: '📝', label: 'แบบสอบถาม', color: '#e8e0f5' },
    { tab: 'visitors', icon: '📊', label: 'สถิติผู้เข้าชม', color: '#dcefe6' },
  ];

  return (
    <div className="dsh">
      {error && <p className="admin-error">{error}</p>}
      <div className="dsh-layout">
      <div className="dsh-main">

      <section className="dsh-stats">
        <article className="dsh-stat">
          <span className="dsh-ico">🏛</span>
          <div>
            <small>นิทรรศการ</small>
            <strong>{exhibitions ? `${published}/${exhibitions.length}` : '…'}</strong>
            <em>เผยแพร่ / ทั้งหมด</em>
          </div>
        </article>
        <article className="dsh-stat">
          <span className="dsh-ico">🚪</span>
          <div>
            <small>ห้องจัดแสดง</small>
            <strong>{exhibitions ? nf(rooms) : '…'}</strong>
            <em>ทุกนิทรรศการ</em>
          </div>
        </article>
        <article className="dsh-stat">
          <span className="dsh-ico">🖼</span>
          <div>
            <small>บอร์ดนิทรรศการ</small>
            <strong>{exhibitions ? nf(exhibits) : '…'}</strong>
            <em>ภาพและคำบรรยาย</em>
          </div>
        </article>
        <article className="dsh-stat">
          <span className="dsh-ico">👥</span>
          <div>
            <small>ผู้เข้าชมทั้งหมด</small>
            <strong>{visits ? nf(visits.total) : '…'}</strong>
            <em>{visits ? `วันนี้ ${nf(visits.stats.today.visitors)} คน` : 'กำลังโหลด'}</em>
          </div>
        </article>
      </section>

      <section className="dsh-row">
        <article className="dsh-card">
          <header>
            <h3>ผู้เข้าชม 7 วันล่าสุด</h3>
            <button type="button" className="dsh-link" onClick={() => onGo('visitors')}>
              ดูสถิติทั้งหมด →
            </button>
          </header>
          {daily.length === 0 ? (
            <p className="dsh-muted">ยังไม่มีข้อมูลผู้เข้าชม</p>
          ) : (
            <div className="dsh-bars" role="img" aria-label="ผู้เข้าชมรายวัน 7 วันล่าสุด">
              {daily.map((d) => (
                <div className="dsh-bar" key={d.day} title={`${shortDay(d.day)}: ${d.visitors} คน`}>
                  <b>{d.visitors}</b>
                  <i style={{ height: `${Math.max(4, (d.visitors / maxDay) * 100)}%` }} />
                  <span>{shortDay(d.day)}</span>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="dsh-card">
          <header>
            <h3>สถานะระบบ</h3>
            <span className={`admin-pill ${health?.status === 'ok' ? 'is-ok' : 'is-warn'}`}>{health ? (health.status === 'ok' ? 'ปกติ' : 'ผิดปกติ') : 'กำลังตรวจ'}</span>
          </header>
          <dl className="dsh-kv">
            <div><dt>ฐานข้อมูล</dt><dd>{health ? (health.db === 'up' ? '✓ เชื่อมต่อแล้ว' : '✗ ขัดข้อง') : '…'}</dd></div>
            <div><dt>เวลาทำงานต่อเนื่อง</dt><dd>{health ? fmtUptime(health.uptime_seconds) : '…'}</dd></div>
            <div><dt>อัปเดตข้อมูลล่าสุด</dt><dd>{health ? (health.sync_error ? `⚠ ${health.sync_error}` : '✓ ไม่มีข้อผิดพลาด') : '…'}</dd></div>
            <div><dt>เวอร์ชันเว็บ</dt><dd>{version ?? '…'}</dd></div>
          </dl>
        </article>
      </section>

      <section className="dsh-card">
        <header>
          <h3>นิทรรศการ</h3>
          <button type="button" className="dsh-link" onClick={() => onGo('exhibitions')}>
            จัดการนิทรรศการ →
          </button>
        </header>
        {exhibitions === null ? (
          <p className="dsh-muted">กำลังโหลด…</p>
        ) : (
          <div className="dsh-table-wrap">
            <table className="dsh-table">
              <thead>
                <tr>
                  <th>ชื่อนิทรรศการ</th>
                  <th>สถานะ</th>
                  <th>ห้อง</th>
                  <th>บอร์ด</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {exhibitions.map((ex) => (
                  <tr key={ex.id}>
                    <td>{ex.title}</td>
                    <td>
                      <span className={`admin-pill ${ex.is_published ? 'is-ok' : 'is-warn'}`}>{ex.is_published ? 'เผยแพร่' : 'ซ่อน'}</span>
                    </td>
                    <td>{ex.room_count}</td>
                    <td>{ex.exhibit_count}</td>
                    <td className="dsh-act">
                      <Link to={`/exhibition/${ex.slug}`} className="dsh-link">
                        ดูหน้าเว็บ ↗
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      </div>

      <aside className="dsh-aside">
        <article className="dsh-card dsh-profile">
          <div className="dsh-ring" aria-hidden="true">
            <span>{name.slice(0, 1).toUpperCase()}</span>
          </div>
          <h3>{name}</h3>
          <small>{user.role_label ?? 'ผู้ดูแลระบบ'}</small>
          <div className="dsh-duo">
            <div>
              <b>{exhibitions ? nf(rooms) : '…'}</b>
              <span>ห้องจัดแสดง</span>
            </div>
            <div>
              <b>{visits ? nf(visits.total) : '…'}</b>
              <span>ผู้เข้าชม</span>
            </div>
          </div>
          <div className="dsh-contact">
            <i aria-hidden="true">✉</i>
            {user.email}
          </div>
          <div className="dsh-donuts">
            {donuts.map((d) => (
              <figure key={d.label}>
                <div style={{ '--v': d.value, '--c': d.color } as CSSProperties}>
                  <b>{d.value}%</b>
                </div>
                <figcaption>{d.label}</figcaption>
              </figure>
            ))}
          </div>
        </article>

        <article className="dsh-card dsh-links">
          <h3>ทางลัด</h3>
          {links.map((l) => (
            <button key={l.tab} type="button" onClick={() => onGo(l.tab)}>
              <i aria-hidden="true" style={{ '--c': l.color } as CSSProperties}>{l.icon}</i>
              {l.label}
            </button>
          ))}
        </article>
      </aside>
      </div>
    </div>
  );
}
