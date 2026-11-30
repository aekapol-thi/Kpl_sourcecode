"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditLog = exports.changeMyPassword = exports.remove = exports.resetPassword = exports.update = exports.create = exports.list = void 0;
const zod_1 = require("zod");
const response_1 = require("../utils/response");
const users = require("../services/userAdminService");
const roleEnum = zod_1.z.enum(['superadmin', 'admin', 'editor']);
const createSchema = zod_1.z.object({
    email: zod_1.z.string().min(3).max(255),
    display_name: zod_1.z.string().max(120).optional().nullable(),
    password: zod_1.z.string().min(1).max(200),
    role: roleEnum,
});
const updateSchema = zod_1.z.object({
    display_name: zod_1.z.string().max(120).nullable().optional(),
    role: roleEnum.optional(),
    is_active: zod_1.z.boolean().optional(),
});
const passwordSchema = zod_1.z.object({ password: zod_1.z.string().min(1).max(200) });
const ownPasswordSchema = zod_1.z.object({ current_password: zod_1.z.string().min(1).max(200), new_password: zod_1.z.string().min(1).max(200) });
const parse = (schema, body) => {
    const r = schema.safeParse(body);
    if (!r.success)
        throw (0, response_1.BadRequest)('ข้อมูลไม่ถูกต้อง', r.error.flatten());
    return r.data;
};
const idOf = (req) => {
    const id = String(req.params.id ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(id))
        throw (0, response_1.BadRequest)('รหัสผู้ใช้ไม่ถูกต้อง');
    return id;
};
const list = async (req, res) => (0, response_1.ok)(res, await users.listUsers(req.admin));
exports.list = list;
const create = async (req, res) => (0, response_1.ok)(res, await users.createUser(req.admin, parse(createSchema, req.body)), undefined, 201);
exports.create = create;
const update = async (req, res) => (0, response_1.ok)(res, await users.updateUser(req.admin, idOf(req), parse(updateSchema, req.body)));
exports.update = update;
const resetPassword = async (req, res) => (0, response_1.ok)(res, await users.resetPassword(req.admin, idOf(req), parse(passwordSchema, req.body).password));
exports.resetPassword = resetPassword;
const remove = async (req, res) => (0, response_1.ok)(res, await users.deleteUser(req.admin, idOf(req)));
exports.remove = remove;
const changeMyPassword = async (req, res) => {
    const body = parse(ownPasswordSchema, req.body);
    return (0, response_1.ok)(res, await users.changeOwnPassword(req.admin, body.current_password, body.new_password));
};
exports.changeMyPassword = changeMyPassword;
const auditLog = async (req, res) => (0, response_1.ok)(res, await users.listAudit(req.admin, Number(req.query.limit) || 50));
exports.auditLog = auditLog;
const unlock = async (req, res) => (0, response_1.ok)(res, await users.unlockUser(req.admin, idOf(req)));
exports.unlock = unlock;
const revokeSessions = async (req, res) => (0, response_1.ok)(res, await users.revokeSessions(req.admin, idOf(req)));
exports.revokeSessions = revokeSessions;
const loginLog = async (req, res) => {
    const userId = req.query.user_id ? String(req.query.user_id) : undefined;
    if (userId && !/^[0-9a-f-]{36}$/i.test(userId))
        throw (0, response_1.BadRequest)('รหัสผู้ใช้ไม่ถูกต้อง');
    return (0, response_1.ok)(res, await users.listLogins(req.admin, { limit: Number(req.query.limit) || 100, userId, failedOnly: req.query.failed === '1' }));
};
exports.loginLog = loginLog;
const exportCsv = async (req, res) => {
    const out = await users.exportCsv(req.admin, String(req.params.kind ?? ''));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${out.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(out.csv);
};
exports.exportCsv = exportCsv;
const getPolicy = async (req, res) => (0, response_1.ok)(res, await users.getPolicy(req.admin));
exports.getPolicy = getPolicy;
const setPolicy = async (req, res) => (0, response_1.ok)(res, await users.setPolicy(req.admin, req.body ?? {}));
exports.setPolicy = setPolicy;
