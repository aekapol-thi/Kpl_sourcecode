"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.db = void 0;
exports.checkDbConnection = checkDbConnection;
const knex_1 = __importDefault(require("knex"));
const knexfile_1 = __importDefault(require("../../knexfile"));
const index_1 = require("./index");
exports.db = (0, knex_1.default)(knexfile_1.default[index_1.config.env] ?? knexfile_1.default.development);
async function checkDbConnection() {
    try {
        await exports.db.raw('select 1');
        return true;
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=db.js.map