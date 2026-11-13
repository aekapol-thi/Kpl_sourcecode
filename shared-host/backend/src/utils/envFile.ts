import fs from 'node:fs';
import path from 'node:path';

const ENV_PATH = path.join(process.cwd(), '.env');

/** ถอดเครื่องหมายคำพูดรอบค่า (รูปแบบเดียวกับที่ dotenv อ่าน) */
function unquote(raw: string): string {
  const v = raw.trim();
  const q = v[0];
  if ((q === "'" || q === '"' || q === '`') && v.length >= 2 && v.endsWith(q)) return v.slice(1, -1);
  // ค่าไม่มีเครื่องหมายคำพูด: dotenv ตัดทุกอย่างหลัง # ทิ้ง
  return v.replace(/\s*#.*$/, '');
}

/**
 * ครอบค่าด้วยเครื่องหมายคำพูดเสมอ — ไม่งั้นรหัสผ่านที่มี # จะถูก dotenv ตัดเป็นคอมเมนต์
 * ใช้ single quote เป็นหลัก (dotenv อ่านตามตัวอักษร ไม่แปลง escape)
 */
function quote(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error('ค่าใน .env ต้องไม่มีการขึ้นบรรทัดใหม่');
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes('`')) return `\`${value}\``;
  throw new Error("ค่าใน .env มีทั้ง ' \" และ ` พร้อมกัน — กรุณาเปลี่ยนรหัสผ่าน");
}

/** อ่าน .env ปัจจุบันเป็น key/value (ไม่ผ่าน dotenv เพื่อไม่ให้ปนกับ process.env ที่โหลดไปแล้ว) */
export function readEnvFile(): Record<string, string> {
  if (!fs.existsSync(ENV_PATH)) return {};
  const content = fs.readFileSync(ENV_PATH, 'utf8');
  const out: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    out[trimmed.slice(0, eq).trim()] = unquote(trimmed.slice(eq + 1));
  }
  return out;
}

/** เขียนทับ .env โดย merge กับค่าเดิมที่มีอยู่ (คีย์ที่ไม่ได้ระบุใน patch จะคงค่าเดิมไว้) */
export function writeEnvFile(patch: Record<string, string>): void {
  const merged = { ...readEnvFile(), ...patch };
  const lines = Object.entries(merged).map(([k, v]) => `${k}=${quote(v)}`);
  fs.writeFileSync(ENV_PATH, lines.join('\n') + '\n', { mode: 0o600 });
}

export function envFileExists(): boolean {
  return fs.existsSync(ENV_PATH);
}
