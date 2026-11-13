"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BadRequest = exports.NotFound = exports.AppError = void 0;
exports.ok = ok;
exports.fail = fail;
function ok(res, data, meta, status = 200) {
    const body = { success: true, data, ...(meta ? { meta } : {}) };
    return res.status(status).json(body);
}
function fail(res, status, code, message, details) {
    const body = { success: false, error: { code, message, ...(details ? { details } : {}) } };
    return res.status(status).json(body);
}
class AppError extends Error {
    status;
    code;
    details;
    constructor(status, code, message, details) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
    }
}
exports.AppError = AppError;
const NotFound = (what) => new AppError(404, 'NOT_FOUND', `${what} not found`);
exports.NotFound = NotFound;
const BadRequest = (msg, details) => new AppError(400, 'BAD_REQUEST', msg, details);
exports.BadRequest = BadRequest;
//# sourceMappingURL=response.js.map