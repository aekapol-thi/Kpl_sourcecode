"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
const winston_1 = __importDefault(require("winston"));
const index_1 = require("./index");
exports.logger = winston_1.default.createLogger({
    level: index_1.config.logLevel,
    format: winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.errors({ stack: true }), index_1.config.env === 'production'
        ? winston_1.default.format.json()
        : winston_1.default.format.printf(({ level, message, timestamp, stack }) => `${timestamp} [${level}] ${stack ?? message}`)),
    transports: [new winston_1.default.transports.Console()],
});
//# sourceMappingURL=logger.js.map