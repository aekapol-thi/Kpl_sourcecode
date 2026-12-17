"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GAMES = void 0;
exports.leaderboard = leaderboard;
exports.submitScore = submitScore;
exports.clearScores = clearScores;
exports.removeScore = removeScore;
const crypto_1 = require("crypto");
const zod_1 = require("zod");
const db_1 = require("../config/db");
const response_1 = require("../utils/response");
/**
 * ตารางคะแนนสูงสุดของเกม (10 อันดับ)
 *  - match: เกมจับคู่ แยกตามระดับ (easy 4 คู่ · normal 6 คู่ · hard 8 คู่)
 *      คะแนน = คู่ × 120 − (ครั้งที่เปิดเกินจำนวนคู่) × 15 − วินาที × 2 + โบนัสคอมโบ (คอมโบสูงสุด − 1) × 40   (ต่ำสุด 10)
 *  - quiz: เกมตอบคำถาม 8 ข้อ
 *      คะแนน = ข้อที่ถูก × 100 + โบนัสเวลา (240 − วินาที, ไม่ต่ำกว่า 0) + โบนัสตอบถูกติดกัน (สูงสุด − 1) × 30
 * เบราว์เซอร์ส่งเฉพาะผลการเล่น (ครั้ง/วินาที/ข้อถูก) เซิร์ฟเวอร์ตรวจความเป็นไปได้แล้วคำนวณคะแนนเอง
 */
exports.GAMES = {
    match: { levels: { easy: 4, normal: 6, hard: 8 } },
    quiz: { levels: { '': 8 } },
    jigsaw: { levels: { easy: 9, normal: 16, hard: 25 } },
};
const TOP = 10;
const nameSchema = zod_1.z
    .string()
    .transform((s) => s.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim())
    .pipe(zod_1.z.string().min(1, 'กรุณาใส่ชื่อ').max(24, 'ชื่อยาวได้ไม่เกิน 24 ตัวอักษร'));
const submitSchema = zod_1.z.object({
    level: zod_1.z.string().max(20).default(''),
    name: nameSchema,
    moves: zod_1.z.number().int().min(0).max(1000).optional(),
    correct: zod_1.z.number().int().min(0).max(100).optional(),
    seconds: zod_1.z.number().int().min(0).max(3600),
    combo: zod_1.z.number().int().min(0).max(100).optional(),
});
function levelOf(game, level) {
    const g = exports.GAMES[game];
    if (!g)
        throw new response_1.AppError(404, 'NOT_FOUND', 'ไม่พบเกมนี้');
    const lv = game === 'quiz' ? '' : level || 'normal';
    if (!(lv in g.levels))
        throw new response_1.AppError(400, 'VALIDATION_ERROR', 'ระดับไม่ถูกต้อง');
    return { lv, size: g.levels[lv] };
}
function computePoints(game, size, input) {
    if (game === 'match') {
        const moves = input.moves ?? -1;
        // จับคู่ครบต้องเปิดอย่างน้อยเท่าจำนวนคู่ และใช้เวลาอย่างน้อยราว 1 วินาทีต่อคู่
        if (moves < size || input.seconds < size)
            throw new response_1.AppError(400, 'VALIDATION_ERROR', 'ผลการเล่นไม่ถูกต้อง');
        // คอมโบ (จับคู่ถูกติดกัน) ไม่เกินจำนวนคู่
        const combo = Math.min(input.combo ?? 1, size);
        return Math.max(10, size * 120 - (moves - size) * 15 - input.seconds * 2 + Math.max(0, combo - 1) * 40);
    }
    if (game === 'jigsaw') {
        const moves = input.moves ?? -1;
        // ต่อครบต้องวางอย่างน้อยเท่าจำนวนชิ้น และใช้เวลาอย่างน้อยราวครึ่งวินาทีต่อชิ้น
        if (moves < size || input.seconds < Math.floor(size / 2))
            throw new response_1.AppError(400, 'VALIDATION_ERROR', 'ผลการเล่นไม่ถูกต้อง');
        return Math.max(10, size * 60 - (moves - size) * 10 - input.seconds);
    }
    const correct = input.correct ?? -1;
    if (correct < 0 || correct > size || input.seconds < size)
        throw new response_1.AppError(400, 'VALIDATION_ERROR', 'ผลการเล่นไม่ถูกต้อง');
    // ตอบถูกติดกันได้ไม่เกินจำนวนข้อที่ถูก
    const streak = Math.min(input.combo ?? 0, correct);
    return correct * 100 + Math.max(0, 240 - input.seconds) + Math.max(0, streak - 1) * 30;
}
const present = (r, i) => ({
    rank: i + 1,
    id: r.id,
    name: r.player,
    points: r.points,
    moves: r.moves ?? null,
    correct: r.correct ?? null,
    seconds: r.seconds,
    at: r.created_at,
});
async function top(game, lv) {
    const rows = await (0, db_1.db)('game_scores')
        .where({ game, level: lv })
        .orderBy([{ column: 'points', order: 'desc' }, { column: 'seconds', order: 'asc' }, { column: 'id', order: 'asc' }])
        .limit(TOP);
    return rows.map(present);
}
/** 10 อันดับแรกของเกม/ระดับ */
async function leaderboard(game, level) {
    const { lv } = levelOf(game, level);
    return { game, level: lv, top: await top(game, lv) };
}
/** บันทึกคะแนน → คืนคะแนนที่คำนวณได้ อันดับ (ถ้าติด 10 อันดับ) และตารางล่าสุด */
async function submitScore(game, body, ip) {
    const parsed = submitSchema.safeParse(body ?? {});
    if (!parsed.success)
        throw new response_1.AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'ข้อมูลไม่ถูกต้อง');
    const input = parsed.data;
    const { lv, size } = levelOf(game, input.level);
    const points = computePoints(game, size, input);
    const ip_hash = ip ? (0, crypto_1.createHash)('sha256').update(`game:${ip}`).digest('hex') : null;
    const [id] = await (0, db_1.db)('game_scores').insert({
        game,
        level: lv,
        player: input.name,
        points,
        moves: game === 'quiz' ? null : input.moves,
        correct: game === 'quiz' ? input.correct : null,
        seconds: input.seconds,
        ip_hash,
    });
    const list = await top(game, lv);
    const mine = list.find((r) => r.id === Number(id));
    return { points, rank: mine ? mine.rank : null, top: list };
}
/** ล้างตารางคะแนน (ผู้ดูแล) — ทั้งเกม หรือเฉพาะระดับ */
async function clearScores(game, level) {
    const q = (0, db_1.db)('game_scores').where({ game });
    if (level !== undefined)
        q.andWhere({ level: game === 'quiz' ? '' : level });
    return q.del();
}
/** ลบคะแนนรายการเดียว (ผู้ดูแล) */
async function removeScore(id) {
    if (!Number.isInteger(id) || id <= 0)
        throw new response_1.AppError(400, 'VALIDATION_ERROR', 'รหัสไม่ถูกต้อง');
    return (0, db_1.db)('game_scores').where({ id }).del();
}
