"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IngestError = exports.MAX_FILE_BYTES = exports.SUPPORTED_EXTENSIONS = exports.SOURCES_DIR = void 0;
exports.htmlToText = htmlToText;
exports.extractText = extractText;
exports.normalizeText = normalizeText;
exports.chunkText = chunkText;
exports.fetchUrl = fetchUrl;
exports.saveSource = saveSource;
exports.ingestUrl = ingestUrl;
exports.ingestFile = ingestFile;
exports.scanFolder = scanFolder;
exports.markSourceError = markError;
const node_crypto_1 = require("node:crypto");
const node_dns_1 = require("node:dns");
const node_fs_1 = __importDefault(require("node:fs"));
const node_net_1 = __importDefault(require("node:net"));
const node_path_1 = __importDefault(require("node:path"));
const axios_1 = __importDefault(require("axios"));
const uuid_1 = require("uuid");
const db_1 = require("../config/db");
const logger_1 = require("../config/logger");
/**
 * แหล่งความรู้สำหรับ AI Chat — อ่านข้อความจากลิงก์ / ไฟล์ / โฟลเดอร์ แล้วตัดเป็นช่วงเก็บลงฐานข้อมูล
 * ไฟล์ที่รองรับ: .pdf .docx .txt .md .csv .html .htm
 */
/** โฟลเดอร์บนเซิร์ฟเวอร์สำหรับวางไฟล์ผ่าน FTP / Plesk File Manager (อยู่ข้าง app.js) */
exports.SOURCES_DIR = node_path_1.default.join(process.cwd(), 'knowledge-sources');
exports.SUPPORTED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md', '.csv', '.html', '.htm'];
exports.MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_CHARS = 400_000; // ราว 400 หน้า A4 — กันไฟล์ใหญ่เกินจนฐานข้อมูลบวม
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 150;
class IngestError extends Error {
}
exports.IngestError = IngestError;
// ---------------------------------------------------------------------------
// แปลงไฟล์ → ข้อความ
const decodeEntities = (s) => s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
/** ดึงข้อความหลักจาก HTML แบบเบา ๆ (ไม่ต้องใช้ไลบรารีเพิ่ม) */
function htmlToText(html) {
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
    let body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
    // ตัดส่วนที่ไม่ใช่เนื้อหา: สคริปต์ สไตล์ เมนู ส่วนท้าย ฟอร์ม
    body = body
        .replace(/<!--[\s\S]*?-->/g, ' ')
        .replace(/<(script|style|noscript|svg|template|iframe|form|nav|footer|header|aside)\b[\s\S]*?<\/\1>/gi, ' ')
        // ต้องการ article/main ถ้ามี — มักเป็นเนื้อหาหลักของหน้า
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|section|article|li|tr|h[1-6]|blockquote|pre|table|ul|ol)>/gi, '\n\n')
        .replace(/<li[^>]*>/gi, '• ')
        .replace(/<[^>]+>/g, ' ');
    const text = decodeEntities(body);
    const cleanTitle = (ogTitle ?? title)?.replace(/\s+/g, ' ').trim();
    return { title: cleanTitle ? decodeEntities(cleanTitle) : null, text };
}
async function extractText(buffer, filename, contentType = '') {
    const ext = node_path_1.default.extname(filename).toLowerCase();
    const type = contentType.toLowerCase();
    if (ext === '.pdf' || type.includes('application/pdf')) {
        // import ตรงไฟล์ lib — ตัว index ของ pdf-parse v1 พยายามอ่านไฟล์ทดสอบตอนโหลด
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const pdfParse = require('pdf-parse/lib/pdf-parse.js');
        try {
            // ต้องส่งเป็น Uint8Array ธรรมดา ไม่ใช่ Buffer: pdf.js รุ่นเก่าใน pdf-parse อ่านผิด ("bad XRef entry")
            // เมื่อมีไลบรารีอย่าง axios / mysql2 / express ถูกโหลดก่อน (ทดสอบแล้วว่าเกิดกับ Buffer เท่านั้น)
            const data = await pdfParse(new Uint8Array(buffer));
            return { title: data.info?.Title ? String(data.info.Title) : null, text: data.text };
        }
        catch (err) {
            const msg = err?.message ?? '';
            throw new IngestError(/password/i.test(msg)
                ? 'PDF นี้ตั้งรหัสผ่านไว้ — กรุณาปลดรหัสผ่านก่อนอัปโหลด'
                : `อ่านไฟล์ PDF ไม่ได้ — ไฟล์อาจเสียหาย ลองเปิดแล้วบันทึก (Save as PDF) ใหม่ (${msg.slice(0, 80)})`);
        }
    }
    if (ext === '.docx' || type.includes('wordprocessingml')) {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const mammoth = require('mammoth');
        try {
            const { value } = await mammoth.extractRawText({ buffer });
            return { title: null, text: value };
        }
        catch (err) {
            throw new IngestError(`อ่านไฟล์ Word ไม่ได้ — ไฟล์อาจเสียหาย (${(err?.message ?? '').slice(0, 80)})`);
        }
    }
    if (ext === '.doc') {
        throw new IngestError('ไฟล์ .doc แบบเก่ายังไม่รองรับ — กรุณาบันทึกเป็น .docx หรือ .pdf ก่อน');
    }
    const raw = buffer.toString('utf8').replace(/^﻿/, '');
    if (ext === '.html' || ext === '.htm' || type.includes('text/html') || /^\s*<(!doctype|html)/i.test(raw)) {
        return htmlToText(raw);
    }
    if (['.txt', '.md', '.csv', ''].includes(ext) || type.startsWith('text/')) {
        return { title: null, text: raw };
    }
    throw new IngestError(`ยังไม่รองรับไฟล์ชนิด ${ext || type} — รองรับ ${exports.SUPPORTED_EXTENSIONS.join(' ')}`);
}
/** จัดช่องว่างให้เรียบร้อย คงการแบ่งย่อหน้าไว้ */
function normalizeText(text) {
    return text
        .replace(/\r\n?/g, '\n')
        .replace(/[\t\f\v ]+/g, ' ')
        .replace(/[ ]{2,}/g, ' ')
        .split('\n')
        .map((l) => l.trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
/** ตัดเป็นช่วงละ ~1000 ตัวอักษร ตามขอบย่อหน้า และซ้อนกันเล็กน้อยไม่ให้ประโยคขาดกลางช่วง */
function chunkText(text) {
    const paragraphs = text.split(/\n{2,}/).flatMap((p) => {
        if (p.length <= CHUNK_SIZE)
            return [p];
        // ย่อหน้ายาวมาก — ตัดตามช่องว่าง/ขึ้นบรรทัดใกล้ขอบ
        const parts = [];
        let rest = p;
        while (rest.length > CHUNK_SIZE) {
            let cut = Math.max(rest.lastIndexOf(' ', CHUNK_SIZE), rest.lastIndexOf('\n', CHUNK_SIZE));
            if (cut < CHUNK_SIZE * 0.5)
                cut = CHUNK_SIZE;
            parts.push(rest.slice(0, cut).trim());
            rest = rest.slice(cut).trim();
        }
        if (rest)
            parts.push(rest);
        return parts;
    });
    const chunks = [];
    let current = '';
    for (const p of paragraphs) {
        if (!p.trim())
            continue;
        if (current && current.length + p.length + 2 > CHUNK_SIZE) {
            chunks.push(current);
            // ยกท้ายช่วงเดิมมาต่อ เพื่อให้บริบทต่อเนื่อง
            const tail = current.slice(-CHUNK_OVERLAP);
            const space = tail.indexOf(' ');
            current = (space > 0 ? tail.slice(space + 1) : tail) + '\n\n' + p;
        }
        else {
            current = current ? `${current}\n\n${p}` : p;
        }
    }
    if (current.trim())
        chunks.push(current);
    return chunks.filter((c) => c.replace(/\s/g, '').length >= 20);
}
// ---------------------------------------------------------------------------
// ดึงเนื้อหาจากลิงก์ (กันการชี้เข้าเครือข่ายภายในของเซิร์ฟเวอร์ — SSRF)
function isPrivateAddress(ip) {
    if (node_net_1.default.isIPv4(ip)) {
        const [a, b] = ip.split('.').map(Number);
        return (a === 0 ||
            a === 10 ||
            a === 127 ||
            (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            a >= 224);
    }
    const v6 = ip.toLowerCase();
    if (v6.startsWith('::ffff:'))
        return isPrivateAddress(v6.slice(7));
    return v6 === '::' || v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80');
}
async function assertPublicUrl(raw) {
    let url;
    try {
        url = new URL(raw);
    }
    catch {
        throw new IngestError('ลิงก์ไม่ถูกต้อง');
    }
    if (!['http:', 'https:'].includes(url.protocol))
        throw new IngestError('รองรับเฉพาะลิงก์ http:// หรือ https://');
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addrs = node_net_1.default.isIP(host) ? [host] : (await node_dns_1.promises.lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
    if (!addrs.length)
        throw new IngestError('หาเว็บไซต์ของลิงก์นี้ไม่พบ (DNS)');
    if (addrs.some(isPrivateAddress))
        throw new IngestError('ไม่อนุญาตลิงก์ที่ชี้เข้าเครือข่ายภายในของเซิร์ฟเวอร์');
    return url;
}
const http_1 = require('node:http');
const https_1 = require('node:https');
/** lookup ที่ใช้ตอนเชื่อมต่อจริง: ปฏิเสธ IP ภายในซ้ำอีกครั้ง ปิดช่อง DNS rebinding (DNS ตอบต่างจากที่ตรวจไว้ก่อนหน้า) */
function safeLookup(hostname, options, callback) {
    node_dns_1.lookup(hostname, options, (err, address, family) => {
        if (err)
            return callback(err);
        const list = Array.isArray(address) ? address.map((a) => a.address) : [address];
        if (list.some((ip) => isPrivateAddress(ip)))
            return callback(new Error('ไม่อนุญาตลิงก์ที่ชี้เข้าเครือข่ายภายในของเซิร์ฟเวอร์'));
        callback(null, address, family);
    });
}
exports.safeLookup = safeLookup;
const pinnedAgents = { httpAgent: new http_1.Agent({ lookup: safeLookup }), httpsAgent: new https_1.Agent({ lookup: safeLookup }) };
async function fetchUrl(raw) {
    let url = await assertPublicUrl(raw);
    // ตามการ redirect เองทีละขั้น เพื่อตรวจปลายทางทุกครั้ง
    for (let hop = 0; hop < 5; hop++) {
        const res = await axios_1.default.get(url.toString(), {
            responseType: 'arraybuffer',
            timeout: 25_000,
            maxRedirects: 0,
            ...pinnedAgents,
            maxContentLength: exports.MAX_FILE_BYTES,
            validateStatus: (s) => s < 400 || (s >= 300 && s < 400),
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; RambhaiVirtualExhibitionBot/1.0; +knowledge-ingest)',
                Accept: 'text/html,application/xhtml+xml,application/pdf,text/plain;q=0.9,*/*;q=0.5',
            },
        }).catch((err) => {
            const status = err?.response?.status;
            throw new IngestError(status ? `เปิดลิงก์ไม่ได้ (HTTP ${status})` : `เปิดลิงก์ไม่ได้: ${err.message}`.slice(0, 200));
        });
        if (res.status >= 300 && res.status < 400 && res.headers.location) {
            url = await assertPublicUrl(new URL(String(res.headers.location), url).toString());
            continue;
        }
        return {
            buffer: Buffer.from(res.data),
            contentType: String(res.headers['content-type'] ?? ''),
            finalUrl: url.toString(),
        };
    }
    throw new IngestError('ลิงก์ redirect หลายต่อเกินไป');
}
/** สร้าง/แทนที่แหล่งความรู้พร้อมช่วงเนื้อหาทั้งหมด (ใน transaction เดียว) */
async function saveSource(input) {
    const text = normalizeText(input.text).slice(0, MAX_CHARS);
    const chunks = chunkText(text);
    if (!chunks.length) {
        throw new IngestError('ไม่พบข้อความในเนื้อหานี้ — ถ้าเป็น PDF ที่สแกนเป็นภาพ ระบบอ่านตัวอักษรไม่ได้ / ถ้าเป็นเว็บที่โหลดเนื้อหาด้วย JavaScript ลองคัดลอกข้อความมาใส่ไฟล์ .txt แทน');
    }
    const id = input.id ?? (0, uuid_1.v4)();
    await db_1.db.transaction(async (trx) => {
        const row = {
            exhibition_id: input.exhibitionId,
            kind: input.kind,
            title: input.title.slice(0, 255),
            origin: input.origin.slice(0, 1024),
            file_size: input.fileSize ?? null,
            checksum: input.checksum ?? null,
            status: 'ready',
            error: null,
            char_count: text.length,
            chunk_count: chunks.length,
            updated_at: new Date(),
        };
        const exists = await trx('knowledge_sources').where({ id }).first('id');
        if (exists) {
            await trx('knowledge_sources').where({ id }).update(row);
            await trx('knowledge_chunks').where({ source_id: id }).del();
        }
        else {
            await trx('knowledge_sources').insert({ id, ...row, is_active: true, created_at: new Date() });
        }
        const rows = chunks.map((content, position) => ({
            id: (0, uuid_1.v4)(),
            source_id: id,
            exhibition_id: input.exhibitionId,
            position,
            content,
        }));
        for (let i = 0; i < rows.length; i += 200)
            await trx('knowledge_chunks').insert(rows.slice(i, i + 200));
    });
    return (0, db_1.db)('knowledge_sources').where({ id }).first();
}
const sha256 = (b) => (0, node_crypto_1.createHash)('sha256').update(b).digest('hex');
const titleFromName = (name) => node_path_1.default.basename(name, node_path_1.default.extname(name)).replace(/[_-]+/g, ' ').trim();
async function ingestUrl(url, opts = {}) {
    const { buffer, contentType, finalUrl } = await fetchUrl(url);
    const { title, text } = await extractText(buffer, new URL(finalUrl).pathname, contentType);
    return saveSource({
        id: opts.id,
        kind: 'url',
        title: opts.title?.trim() || title || new URL(finalUrl).hostname,
        origin: url,
        exhibitionId: opts.exhibitionId ?? null,
        fileSize: buffer.length,
        checksum: sha256(buffer),
        text,
    });
}
async function ingestFile(buffer, filename, opts = {}) {
    if (buffer.length > exports.MAX_FILE_BYTES)
        throw new IngestError('ไฟล์ใหญ่เกิน 15 MB');
    const { title, text } = await extractText(buffer, filename);
    return saveSource({
        kind: 'file',
        title: opts.title?.trim() || title || titleFromName(filename),
        origin: filename,
        exhibitionId: opts.exhibitionId ?? null,
        fileSize: buffer.length,
        checksum: sha256(buffer),
        text,
    });
}
/** บันทึกสถานะผิดพลาดไว้ให้แอดมินเห็นในรายการ */
async function markError(input) {
    const id = input.id ?? (0, uuid_1.v4)();
    const exists = await (0, db_1.db)('knowledge_sources').where({ id }).first('id');
    const row = { status: 'error', error: input.message.slice(0, 1000), updated_at: new Date() };
    if (exists)
        await (0, db_1.db)('knowledge_sources').where({ id }).update(row);
    else
        await (0, db_1.db)('knowledge_sources').insert({
            id,
            kind: input.kind,
            title: input.title.slice(0, 255),
            origin: input.origin.slice(0, 1024),
            exhibition_id: null,
            is_active: true,
            char_count: 0,
            chunk_count: 0,
            created_at: new Date(),
            ...row,
        });
}
/**
 * อ่านไฟล์ทั้งหมดในโฟลเดอร์ knowledge-sources (รวมโฟลเดอร์ย่อย)
 * ไฟล์ใหม่ → เพิ่ม, ไฟล์ที่แก้ไข → อ่านใหม่, ไฟล์ที่ถูกลบออก → ลบออกจากความรู้ของ AI
 */
async function scanFolder() {
    const report = { folder: exports.SOURCES_DIR, added: [], updated: [], removed: [], unchanged: 0, failed: [] };
    if (!node_fs_1.default.existsSync(exports.SOURCES_DIR)) {
        node_fs_1.default.mkdirSync(exports.SOURCES_DIR, { recursive: true });
        node_fs_1.default.writeFileSync(node_path_1.default.join(exports.SOURCES_DIR, 'อ่านก่อน.txt.readme'), 'วางไฟล์ .pdf .docx .txt .md .csv .html ในโฟลเดอร์นี้ (หรือโฟลเดอร์ย่อย)\nแล้วกด "สแกนโฟลเดอร์" ใน Admin Portal หรือ Restart App — AI Chat จะนำเนื้อหามาใช้ตอบคำถาม\n');
    }
    const files = [];
    const walk = (dir) => {
        for (const entry of node_fs_1.default.readdirSync(dir, { withFileTypes: true })) {
            if (entry.name.startsWith('.'))
                continue;
            const full = node_path_1.default.join(dir, entry.name);
            if (entry.isDirectory())
                walk(full);
            else if (exports.SUPPORTED_EXTENSIONS.includes(node_path_1.default.extname(entry.name).toLowerCase()))
                files.push(full);
        }
    };
    walk(exports.SOURCES_DIR);
    const existing = await (0, db_1.db)('knowledge_sources').where({ kind: 'folder' });
    const byOrigin = new Map(existing.map((s) => [s.origin, s]));
    const seen = new Set();
    for (const full of files) {
        const rel = node_path_1.default.relative(exports.SOURCES_DIR, full).split(node_path_1.default.sep).join('/');
        seen.add(rel);
        const prev = byOrigin.get(rel);
        try {
            const buffer = node_fs_1.default.readFileSync(full);
            if (buffer.length > exports.MAX_FILE_BYTES)
                throw new IngestError('ไฟล์ใหญ่เกิน 15 MB');
            const checksum = sha256(buffer);
            if (prev && prev.checksum === checksum && prev.status === 'ready') {
                report.unchanged++;
                continue;
            }
            const { title, text } = await extractText(buffer, full);
            await saveSource({
                id: prev?.id,
                kind: 'folder',
                title: prev?.title && prev.status === 'ready' ? prev.title : title || titleFromName(rel),
                origin: rel,
                exhibitionId: prev?.exhibition_id ?? null,
                fileSize: buffer.length,
                checksum,
                text,
            });
            (prev ? report.updated : report.added).push(rel);
        }
        catch (err) {
            const message = err.message;
            report.failed.push({ file: rel, message });
            await markError({ id: prev?.id, kind: 'folder', origin: rel, title: titleFromName(rel), message }).catch(() => undefined);
        }
    }
    for (const s of existing) {
        if (!seen.has(s.origin)) {
            await (0, db_1.db)('knowledge_sources').where({ id: s.id }).del();
            report.removed.push(s.origin);
        }
    }
    if (report.added.length || report.updated.length || report.removed.length || report.failed.length) {
        logger_1.logger.info(`Knowledge folder scan: +${report.added.length} ~${report.updated.length} -${report.removed.length} ` +
            `unchanged ${report.unchanged} failed ${report.failed.length}`);
    }
    return report;
}
//# sourceMappingURL=sourceIngestService.js.map