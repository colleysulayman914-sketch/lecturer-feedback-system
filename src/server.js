import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { initSchema } from './db/init.js';
import { logger } from './utils/logger.js';

const start = async () => {
  // Creates tables if they don't exist yet (safe to run on every boot).
  await initSchema();

  // Optional: load demo data on hosts without a shell (e.g. Render free plan).
  // Only runs when the database has no users yet, so real data is never wiped.
  if (process.env.SEED_DEMO === 'true') {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
    if (rows[0].n === 0) {
      const { seedDemo } = await import('./db/seed.js');
      await seedDemo();
    } else {
      logger.info('SEED_DEMO is on, but users already exist; skipping demo seed');
    }
  }

  const server = createApp().listen(env.port, () => {
    logger.info(`Lecturer Feedback API listening on http://localhost:${env.port}`);
  });

  const shutdown = () => {
    logger.info('Shutting down...');
    server.close(() => pool.end().then(() => process.exit(0)));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

start().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});
