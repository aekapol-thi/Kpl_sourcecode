"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.asyncHandler = void 0;
exports.notFoundHandler = notFoundHandler;
exports.errorHandler = errorHandler;
const logger_1 = require("../config/logger");
const response_1 = require("../utils/response");
function notFoundHandler(req, res) {
    return (0, response_1.fail)(res, 404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.path} does not exist`);
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function errorHandler(err, req, res, _next) {
    if (err instanceof response_1.AppError) {
        if (err.status >= 500)
            logger_1.logger.error(err);
        return (0, response_1.fail)(res, err.status, err.code, err.message, err.details);
    }
    logger_1.logger.error(err);
    return (0, response_1.fail)(res, 500, 'INTERNAL_ERROR', 'เกิดข้อผิดพลาดภายในระบบ / Internal server error');
}
/** ห่อ async controller ให้ error ตกไปที่ errorHandler อัตโนมัติ */
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};
exports.asyncHandler = asyncHandler;
//# sourceMappingURL=errorHandler.js.map