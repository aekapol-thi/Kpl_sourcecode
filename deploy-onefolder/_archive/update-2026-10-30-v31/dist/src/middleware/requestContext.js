"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestContext = requestContext;
const node_crypto_1 = require("node:crypto");
const logger_1 = require("../config/logger");
const config_1 = require("../config");
function requestContext(req, res, next) {
    req.requestId = req.header('x-request-id') || (0, node_crypto_1.randomUUID)();
    res.setHeader('X-Request-Id', req.requestId);
    const raw = req.query.lang ||
        req.header('x-language') ||
        req.header('accept-language')?.split(',')[0]?.split('-')[0] ||
        config_1.DEFAULT_LANGUAGE;
    req.language = config_1.SUPPORTED_LANGUAGES.includes(raw)
        ? raw
        : config_1.DEFAULT_LANGUAGE;
    req.sessionId = req.header('x-session-id') || 'anonymous';
    const start = Date.now();
    res.on('finish', () => {
        logger_1.logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms [${req.requestId}]`);
    });
    next();
}
//# sourceMappingURL=requestContext.js.map