"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_path_1 = __importDefault(require("node:path"));
const config_1 = require("./src/config");
const base = {
    client: 'mysql2',
    connection: {
        host: config_1.config.db.host,
        port: config_1.config.db.port,
        user: config_1.config.db.user,
        password: config_1.config.db.password,
        database: config_1.config.db.database,
        // cPanel MySQL มักตั้ง collation เป็น utf8mb4 อยู่แล้ว แต่กำหนดชัดเจนกันเหนียว
        charset: 'utf8mb4',
    },
    pool: { min: 1, max: 5 }, // shared hosting มักจำกัดจำนวน connection ต่อฐานข้อมูลไว้ต่ำ
    migrations: {
        directory: node_path_1.default.join(__dirname, 'migrations'),
        extension: 'js',
        loadExtensions: ['.js'],
    },
    seeds: {
        directory: node_path_1.default.join(__dirname, 'seeds'),
        loadExtensions: ['.js'],
    },
};
const knexConfig = {
    development: base,
    production: base,
};
exports.default = knexConfig;
//# sourceMappingURL=knexfile.js.map