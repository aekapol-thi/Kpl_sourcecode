"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.readEnvFile = readEnvFile;
exports.writeEnvFile = writeEnvFile;
exports.envFileExists = envFileExists;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const ENV_PATH = node_path_1.default.join(process.cwd(), '.env');
/** ถอดเครื่องหมายคำพูดรอบค่า (รูปแบบเดียวกับที่ dotenv อ่าน) */
function unquote(raw) {
    const v = raw.trim();
    const q = v[0];
    if ((q === "'" || q === '"' || q === '`') && v.length >= 2 && v.endsWith(q))
        return v.slice(1, -1);
    // ค่าไม่มีเครื่องหมายคำพูด: dotenv ตัดทุกอย่างหลัง # ทิ้ง
    return v.replace(/\s*#.*$/, '');
}
/**
 * ครอบค่าด้วยเครื่องหมายคำพูดเสมอ — ไม่งั้นรหัสผ่านที่มี # จะถูก dotenv ตัดเป็นคอมเมนต์
 * ใช้ single quote เป็นหลัก (dotenv อ่านตามตัวอักษร ไม่แปลง escape)
 */
function quote(value) {
    if (/[\r\n]/.test(value))
        throw new Error('ค่าใน .env ต้องไม่มีการขึ้นบรรทัดใหม่');
    if (!value.includes("'"))
        return `'${value}'`;
    if (!value.includes('"'))
        return `"${value}"`;
    if (!value.includes('`'))
        return `\`${value}\``;
    throw new Error("ค่าใน .env มีทั้ง ' \" และ ` พร้อมกัน — กรุณาเปลี่ยนรหัสผ่าน");
}
/** อ่าน .env ปัจจุบันเป็น key/value (ไม่ผ่าน dotenv เพื่อไม่ให้ปนกับ process.env ที่โหลดไปแล้ว) */
function readEnvFile() {
    if (!node_fs_1.default.existsSync(ENV_PATH))
        return {};
    const content = node_fs_1.default.readFileSync(ENV_PATH, 'utf8');
    const out = {};
    for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#'))
            continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1)
            continue;
        out[trimmed.slice(0, eq).trim()] = unquote(trimmed.slice(eq + 1));
    }
    return out;
}
/** เขียนทับ .env โดย merge กับค่าเดิมที่มีอยู่ (คีย์ที่ไม่ได้ระบุใน patch จะคงค่าเดิมไว้) */
function writeEnvFile(patch) {
    const merged = { ...readEnvFile(), ...patch };
    const lines = Object.entries(merged).map(([k, v]) => `${k}=${quote(v)}`);
    node_fs_1.default.writeFileSync(ENV_PATH, lines.join('\n') + '\n', { mode: 0o600 });
}
function envFileExists() {
    return node_fs_1.default.existsSync(ENV_PATH);
}
//# sourceMappingURL=envFile.js.map