import path from 'node:path';
import type { Knex } from 'knex';
import { config } from './src/config';

// เมื่อคอมไพล์แล้วไฟล์นี้จะอยู่ใน dist/ — path จึงอิง __dirname เสมอ
// ทำให้ migration ทำงานได้ทั้งตอน dev (tsx) และตอนรันใน Docker (JS ที่คอมไพล์แล้ว)
const isCompiled = __filename.endsWith('.js');

const base: Knex.Config = {
  client: 'pg',
  connection: {
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
  },
  pool: { min: 2, max: 10 },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    extension: isCompiled ? 'js' : 'ts',
    loadExtensions: [isCompiled ? '.js' : '.ts'],
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
    loadExtensions: [isCompiled ? '.js' : '.ts'],
  },
};

const knexConfig: Record<string, Knex.Config> = {
  development: base,
  test: base,
  production: { ...base, pool: { min: 2, max: 20 } },
};

export default knexConfig;
