import path from 'node:path';
import type { Knex } from 'knex';
import { config } from './src/config';

const base: Knex.Config = {
  client: 'mysql2',
  connection: {
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    // cPanel MySQL มักตั้ง collation เป็น utf8mb4 อยู่แล้ว แต่กำหนดชัดเจนกันเหนียว
    charset: 'utf8mb4',
  },
  pool: { min: 1, max: 5 }, // shared hosting มักจำกัดจำนวน connection ต่อฐานข้อมูลไว้ต่ำ
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    extension: 'js',
    loadExtensions: ['.js'],
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
    loadExtensions: ['.js'],
  },
};

const knexConfig: Record<string, Knex.Config> = {
  development: base,
  production: base,
};

export default knexConfig;
