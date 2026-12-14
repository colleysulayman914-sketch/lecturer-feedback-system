import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { initSchema } from './db/init.js';
import { logger } from './utils/logger.js';
import { setSeedStatus } from './utils/status.js';

const start = async () => {
  // Creates tables if they don't exist yet (safe to run on every boot).
  await initSchema();

  // Optional: load demo data on hosts without a shell (e.g. Render free plan).
  // Only ADDS missing demo rows, so it is safe on every boot and never wipes data.
  const seedFlag = (process.env.SEED_DEMO ?? '').trim().toLowerCase();
  if (['true', '1', 'yes'].includes(seedFlag)) {
    try {
      const { seedDemo } = await import('./db/seed.js');
      const added = await seedDemo({ reset: false });
      setSeedStatus('ok', `added ${added.users} users, ${added.modules} modules, ${added.feedback} feedback`);
    } catch (err) {
      // Don't take the API down because of demo data; just report it clearly.
      logger.error('Demo seed failed (SEED_DEMO is on):', err.message);
      setSeedStatus('failed', err.message);
    }
  } else {
    logger.info(`Demo seed skipped (SEED_DEMO=${JSON.stringify(process.env.SEED_DEMO ?? '')})`);
    setSeedStatus('skipped', `SEED_DEMO=${JSON.stringify(process.env.SEED_DEMO ?? '')}`);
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
