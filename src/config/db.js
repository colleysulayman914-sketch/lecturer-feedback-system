import pg from 'pg';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  ssl: env.databaseSsl ? { rejectUnauthorized: false } : false,
  max: 10,
});

pool.on('error', (err) => logger.error('Unexpected Postgres error', err));

/**
 * Run a parameterised query. Always pass user input through `params`,
 * never by string concatenation; this is what blocks SQL injection.
 */
export const query = (text, params = []) => pool.query(text, params);

/** Run `fn` inside a transaction, handing it a dedicated client. */
export const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};
