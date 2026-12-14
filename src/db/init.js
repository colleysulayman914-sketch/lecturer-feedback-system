import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { pool } from '../config/db.js';
import { logger } from '../utils/logger.js';

const schemaUrl = new URL('./schema.sql', import.meta.url);

export const initSchema = async ({ reset = false } = {}) => {
  if (reset) {
    await pool.query('DROP TABLE IF EXISTS feedback, modules, users CASCADE');
  }
  const sql = await readFile(schemaUrl, 'utf8');
  await pool.query(sql);
};

// Run directly: `npm run db:init` (add --reset to drop tables first)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reset = process.argv.includes('--reset');
  initSchema({ reset })
    .then(() => logger.info(`Schema ${reset ? 'reset and ' : ''}created`))
    .catch((err) => {
      logger.error(err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
