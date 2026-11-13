import { createHmac, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from '../config/db';
import { config } from '../config';

/**
 * โทเค็นเข้าสู่ระบบ Admin Portal แบบลงลายเซ็น (ไม่ต้องเก็บ session ในหน่วยความจำ)
 * — ใช้ได้แม้ Plesk/Passenger รันแอปหลาย process หรือรีสตาร์ต
 * — กุญแจลงลายเซ็นผูกกับ password hash ของผู้ใช้ เปลี่ยนรหัสผ่านเมื่อไหร่ โทเค็นเก่าใช้ไม่ได้ทันที
 */
const TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 ชั่วโมง

interface TokenPayload {
  uid: string;
  exp: number;
}

export interface AdminUser {
  id: string;
  email: string;
  display_name: string | null;
}

const b64 = (s: string) => Buffer.from(s).toString('base64url');
const signingKey = (passwordHash: string) => `jbics-admin:${config.db.password}:${passwordHash}`;
const sign = (body: string, passwordHash: string) =>
  createHmac('sha256', signingKey(passwordHash)).update(body).digest('base64url');

async function findAdmin(where: Record<string, unknown>) {
  return db('users').where({ ...where, role: 'admin', is_active: true }).first();
}

let dummyHash: string | undefined;

export async function login(email: string, password: string): Promise<{ token: string; user: AdminUser } | null> {
  const user = await findAdmin({ email: email.trim().toLowerCase() });
  if (!user) {
    // ใช้เวลาเท่ากับกรณีมีผู้ใช้ — กันเดาว่าอีเมลไหนมีอยู่จริง
    dummyHash ??= await bcrypt.hash('dummy-password-for-timing', 12);
    await bcrypt.compare(password, dummyHash);
    return null;
  }
  if (!(await bcrypt.compare(password, user.password_hash))) return null;

  const body = b64(JSON.stringify({ uid: user.id, exp: Date.now() + TOKEN_TTL_MS } satisfies TokenPayload));
  return {
    token: `${body}.${sign(body, user.password_hash)}`,
    user: { id: user.id, email: user.email, display_name: user.display_name ?? null },
  };
}

export async function verifyToken(token: string | undefined): Promise<AdminUser | null> {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;

  let payload: TokenPayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (typeof payload.uid !== 'string' || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;

  const user = await findAdmin({ id: payload.uid });
  if (!user) return null;

  const expected = Buffer.from(sign(body, user.password_hash));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  return { id: user.id, email: user.email, display_name: user.display_name ?? null };
}
