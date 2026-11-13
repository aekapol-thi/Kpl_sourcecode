import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { adminApi, type AdminUser, type AuditEntry, type ManagedUser, type StaffRole } from '@/services/adminApi';

/** คำอธิบายบทบาท (ตรงกับกฎที่บังคับที่เซิร์ฟเวอร์ — userRoles.js) */
export const ROLE_INFO: Record<StaffRole, { label: string; desc: string }> = {
  superadmin: { label: 'Superadmin', desc: 'ทำได้ทุกอย่าง รวมถึงจัดการผู้ใช้ทุกบทบาท' },
  admin: { label: 'Administrator', desc: 'ทำได้ทุกอย่าง รวมถึงจัดการผู้ใช้' },
  editor: { label: 'Editor', desc: 'ทำได้ทุกอย่าง ยกเว้นจัดการผู้ใช้' },
};

/** บทบาทที่ผู้ใช้คนนี้กำหนดให้ผู้อื่นได้ — Administrator กำหนด Superadmin ไม่ได้ */
export const assignableRoles = (role?: StaffRole | null): StaffRole[] => (role === 'superadmin' ? ['superadmin', 'admin', 'editor'] : ['admin', 'editor']);
export const canManageUsers = (role?: StaffRole | null) => role === 'superadmin' || role === 'admin';

const fmtTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const ACTION_LABEL: Record<string, string> = {
  'user.create': 'สร้างผู้ใช้',
  'user.update': 'แก้ไขผู้ใช้',
  'user.delete': 'ลบผู้ใช้',
  'user.reset_password': 'รีเซ็ตรหัสผ่านให้',
  'user.change_own_password': 'เปลี่ยนรหัสผ่านของตนเอง',
};
const describe = (e: AuditEntry) => {
  const d = e.detail;
  if (!d) return '';
  const parts: string[] = [];
  if (d.role) parts.push(`บทบาท → ${ROLE_INFO[d.role as StaffRole]?.label ?? String(d.role)}`);
  if (typeof d.is_active === 'boolean') parts.push(d.is_active ? 'เปิดใช้งาน' : 'ระงับบัญชี');
  if ('display_name' in d) parts.push('แก้ชื่อที่แสดง');
  return parts.join(' · ');
};

/** สร้างรหัสผ่านสุ่ม 12 ตัว (ตัวอักษรและตัวเลข ไม่ใช้ตัวที่อ่านสับสน) ด้วยตัวสุ่มของเบราว์เซอร์ */
function genPassword(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = letters + digits;
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  const chars = [pick(letters), pick(digits), ...Array.from({ length: 10 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="usr-modal-bg" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="usr-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <h3>{title}</h3>
          <button type="button" className="ad-icon-btn" onClick={onClose} aria-label="ปิด">
            ✕
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

function PasswordField({ value, onChange, label = 'รหัสผ่าน', autoComplete = 'new-password' }: { value: string; onChange: (v: string) => void; label?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="admin-field">
      <span>{label}</span>
      <div className="usr-pw">
        <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} required minLength={8} maxLength={72} />
        <button type="button" className="admin-btn admin-btn-ghost" onClick={() => setShow((s) => !s)}>
          {show ? 'ซ่อน' : 'แสดง'}
        </button>
        <button
          type="button"
          className="admin-btn admin-btn-ghost"
          onClick={() => {
            onChange(genPassword());
            setShow(true);
          }}
        >
          สุ่มรหัส
        </button>
      </div>
      <small className="admin-hint-left">อย่างน้อย 8 ตัวอักษร มีทั้งตัวอักษรและตัวเลข</small>
    </label>
  );
}

/** เปลี่ยนรหัสผ่านของตัวเอง — ใช้ได้ทุกบทบาท (เรียกจากโปรไฟล์ในแถบเมนูซ้าย) */
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next !== again) return setError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน');
    setBusy(true);
    try {
      await adminApi.changeMyPassword(cur, next);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="เปลี่ยนรหัสผ่านของฉัน" onClose={onClose}>
      {done ? (
        <div className="usr-form">
          <div className="admin-alert admin-alert-success">เปลี่ยนรหัสผ่านเรียบร้อยแล้ว</div>
          <div className="usr-actions">
            <button type="button" className="admin-btn admin-btn-primary" onClick={onClose}>
              ปิด
            </button>
          </div>
        </div>
      ) : (
        <form className="usr-form" onSubmit={submit}>
          {error && <div className="admin-alert admin-alert-error">{error}</div>}
          <label className="admin-field">
            <span>รหัสผ่านปัจจุบัน</span>
            <input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required />
          </label>
          <PasswordField value={next} onChange={setNext} label="รหัสผ่านใหม่" />
          <label className="admin-field">
            <span>ยืนยันรหัสผ่านใหม่</span>
            <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
          </label>
          <div className="usr-actions">
            <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose}>
              ยกเลิก
            </button>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
              {busy ? 'กำลังบันทึก…' : 'เปลี่ยนรหัสผ่าน'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; user: ManagedUser }
  | { kind: 'password'; user: ManagedUser }
  | { kind: 'delete'; user: ManagedUser }
  | null;

/** หน้า "ผู้ใช้งาน" (superadmin / admin เท่านั้น) */
export function UsersPanel({ me }: { me: AdminUser }) {
  const [users, setUsers] = useState<ManagedUser[] | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const noticeTimer = useRef<number | undefined>(undefined);

  const load = useCallback(() => {
    adminApi
      .listUsers()
      .then((u) => {
        setUsers(u);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
    adminApi
      .listAudit()
      .then(setAudit)
      .catch(() => undefined);
  }, []);
  useEffect(load, [load]);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

  const done = (msg: string) => {
    setDialog(null);
    setNotice(msg);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 5000);
    load();
  };

  const active = users?.filter((u) => u.is_active).length ?? 0;

  return (
    <div className="usr">
      <div className="usr-toolbar">
        <button type="button" className="admin-btn admin-btn-primary" onClick={() => setDialog({ kind: 'create' })}>
          ＋ เพิ่มผู้ใช้
        </button>
      </div>

      {error && <div className="admin-alert admin-alert-error">{error}</div>}
      {notice && <div className="admin-alert admin-alert-success">{notice}</div>}

      <div className="usr-roles">
        {(['admin', 'editor'] as StaffRole[]).map((r) => (
          <div key={r} className={`usr-role-card r-${r}`}>
            <b>{ROLE_INFO[r].label}</b>
            <span>{ROLE_INFO[r].desc}</span>
          </div>
        ))}
      </div>

      <div className="dsh-card">
        <header>
          <h3>
            รายชื่อผู้ใช้ {users ? `(${users.length} คน · ใช้งาน ${active})` : ''}
          </h3>
        </header>
        {users === null ? (
          <p className="dsh-muted">กำลังโหลด…</p>
        ) : (
          <div className="dsh-table-wrap">
            <table className="dsh-table usr-table">
              <thead>
                <tr>
                  <th>ผู้ใช้</th>
                  <th>บทบาท</th>
                  <th>สถานะ</th>
                  <th>เข้าสู่ระบบล่าสุด</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id} className={u.is_active ? '' : 'is-off'}>
                      <td>
                        <div className="usr-who">
                          <span className="ad-avatar" aria-hidden="true">{(u.display_name || u.email).slice(0, 1).toUpperCase()}</span>
                          <div>
                            <b>
                              {u.display_name || u.email} {self && <em className="usr-me">คุณ</em>}
                            </b>
                            <small>{u.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`usr-pill r-${u.role}`}>{u.role_label}</span>
                      </td>
                      <td>
                        <span className={`admin-pill ${u.is_active ? 'is-ok' : 'is-warn'}`}>{u.is_active ? 'ใช้งาน' : 'ระงับ'}</span>
                      </td>
                      <td>{fmtTime(u.last_login_at)}</td>
                      <td className="dsh-act usr-btns">
                        <button type="button" className="dsh-link" onClick={() => setDialog({ kind: 'edit', user: u })}>
                          แก้ไข
                        </button>
                        {!self && (
                          <>
                            <button type="button" className="dsh-link" onClick={() => setDialog({ kind: 'password', user: u })}>
                              รีเซ็ตรหัส
                            </button>
                            <button type="button" className="dsh-link usr-danger" onClick={() => setDialog({ kind: 'delete', user: u })}>
                              ลบ
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="dsh-card">
        <header>
          <h3>ประวัติการจัดการผู้ใช้ล่าสุด</h3>
        </header>
        {audit.length === 0 ? (
          <p className="dsh-muted">ยังไม่มีรายการ</p>
        ) : (
          <ul className="usr-audit">
            {audit.map((e) => (
              <li key={e.id}>
                <time>{fmtTime(e.created_at)}</time>
                <span>
                  <b>{e.actor_email ?? 'ระบบ'}</b> {ACTION_LABEL[e.action] ?? e.action}
                  {e.target_email && e.action !== 'user.change_own_password' ? <> <b>{e.target_email}</b></> : null}
                  {describe(e) && <small> — {describe(e)}</small>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {dialog?.kind === 'create' && <CreateDialog me={me} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'edit' && <EditDialog me={me} user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'password' && <ResetDialog user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'delete' && <DeleteDialog user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}
    </div>
  );
}

function RoleSelect({ value, onChange, options, disabled }: { value: StaffRole; onChange: (r: StaffRole) => void; options: StaffRole[]; disabled?: boolean }) {
  return (
    <label className="admin-field">
      <span>บทบาท</span>
      <select value={value} onChange={(e) => onChange(e.target.value as StaffRole)} disabled={disabled}>
        {options.map((r) => (
          <option key={r} value={r}>
            {ROLE_INFO[r].label} — {ROLE_INFO[r].desc}
          </option>
        ))}
      </select>
    </label>
  );
}

function CreateDialog({ me, onClose, onDone }: { me: AdminUser; onClose: () => void; onDone: (msg: string) => void }) {
  const options = assignableRoles(me.role);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminApi.createUser({ email, display_name: name || undefined, password, role });
      onDone(`เพิ่มผู้ใช้ ${email} แล้ว — แจ้งรหัสผ่านให้ผู้ใช้ด้วยตนเอง (ระบบไม่ส่งอีเมล)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เพิ่มผู้ใช้ไม่สำเร็จ');
      setBusy(false);
    }
  };

  return (
    <Modal title="เพิ่มผู้ใช้" onClose={onClose}>
      <form className="usr-form" onSubmit={submit}>
        {error && <div className="admin-alert admin-alert-error">{error}</div>}
        <label className="admin-field">
          <span>อีเมล (ใช้เข้าสู่ระบบ)</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" required autoFocus />
        </label>
        <label className="admin-field">
          <span>ชื่อที่แสดง</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </label>
        <RoleSelect value={role} onChange={setRole} options={options} />
        <PasswordField value={password} onChange={setPassword} label="รหัสผ่านเริ่มต้น" />
        <div className="usr-actions">
          <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
            {busy ? 'กำลังบันทึก…' : 'เพิ่มผู้ใช้'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditDialog({ me, user, onClose, onDone }: { me: AdminUser; user: ManagedUser; onClose: () => void; onDone: (msg: string) => void }) {
  const self = user.id === me.id;
  // รวมบทบาทปัจจุบันไว้ในตัวเลือกเสมอ (กรณี Superadmin แก้ Superadmin คนอื่น)
  const options = Array.from(new Set<StaffRole>([user.role, ...assignableRoles(me.role)]));
  const [name, setName] = useState(user.display_name ?? '');
  const [role, setRole] = useState<StaffRole>(user.role);
  const [activeFlag, setActiveFlag] = useState(user.is_active);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminApi.updateUser(user.id, {
        display_name: name.trim() || null,
        ...(self ? {} : { role, is_active: activeFlag }),
      });
      onDone(`บันทึกข้อมูล ${user.email} แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
      setBusy(false);
    }
  };

  return (
    <Modal title={`แก้ไขผู้ใช้ · ${user.email}`} onClose={onClose}>
      <form className="usr-form" onSubmit={submit}>
        {error && <div className="admin-alert admin-alert-error">{error}</div>}
        <label className="admin-field">
          <span>ชื่อที่แสดง</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        </label>
        <RoleSelect value={role} onChange={setRole} options={options} disabled={self} />
        <label className="usr-check">
          <input type="checkbox" checked={activeFlag} onChange={(e) => setActiveFlag(e.target.checked)} disabled={self} />
          <span>เปิดใช้งานบัญชี (ถ้าปิด ผู้ใช้จะเข้าสู่ระบบไม่ได้และถูกออกจากระบบทันที)</span>
        </label>
        {self && <small className="admin-hint-left">บัญชีของคุณเอง: แก้ได้เฉพาะชื่อที่แสดง (เปลี่ยนบทบาทหรือระงับตัวเองไม่ได้)</small>}
        <div className="usr-actions">
          <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
            {busy ? 'กำลังบันทึก…' : 'บันทึก'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResetDialog({ user, onClose, onDone }: { user: ManagedUser; onClose: () => void; onDone: (msg: string) => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminApi.resetUserPassword(user.id, password);
      onDone(`ตั้งรหัสผ่านใหม่ให้ ${user.email} แล้ว — ผู้ใช้ถูกออกจากระบบ แจ้งรหัสผ่านใหม่ให้ผู้ใช้ด้วยตนเอง`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'รีเซ็ตรหัสผ่านไม่สำเร็จ');
      setBusy(false);
    }
  };

  return (
    <Modal title={`รีเซ็ตรหัสผ่าน · ${user.email}`} onClose={onClose}>
      <form className="usr-form" onSubmit={submit}>
        {error && <div className="admin-alert admin-alert-error">{error}</div>}
        <PasswordField value={password} onChange={setPassword} label="รหัสผ่านใหม่" />
        <div className="usr-actions">
          <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
            {busy ? 'กำลังบันทึก…' : 'ตั้งรหัสผ่านใหม่'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ user, onClose, onDone }: { user: ManagedUser; onClose: () => void; onDone: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await adminApi.deleteUser(user.id);
      onDone(`ลบผู้ใช้ ${user.email} แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบไม่สำเร็จ');
      setBusy(false);
    }
  };
  return (
    <Modal title="ลบผู้ใช้" onClose={onClose}>
      <div className="usr-form">
        {error && <div className="admin-alert admin-alert-error">{error}</div>}
        <p>
          ต้องการลบ <b>{user.display_name || user.email}</b> ({user.email}) หรือไม่? การลบไม่สามารถกู้คืนได้ — หากเพียงต้องการไม่ให้เข้าสู่ระบบ ให้ใช้ “แก้ไข → ปิดใช้งานบัญชี” แทน
        </p>
        <div className="usr-actions">
          <button type="button" className="admin-btn admin-btn-ghost" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="button" className="admin-btn usr-btn-danger" onClick={go} disabled={busy}>
            {busy ? 'กำลังลบ…' : 'ลบผู้ใช้'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
