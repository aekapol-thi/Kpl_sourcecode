import knexFactory from 'knex';
import knexConfig from '../../knexfile';
import { config } from './index';

export const db = knexFactory(knexConfig[config.env] ?? knexConfig.development);

export async function checkDbConnection(): Promise<boolean> {
  try {
    await db.raw('select 1');
    return true;
  } catch {
    return false;
  }
}
