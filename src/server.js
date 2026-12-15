import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { initSchema } from './db/init.js';
import { logger } from './utils/logger.js';

const start = async () => {
  // Creates tables if they don't exist yet (safe to run on every boot).
  await initSchema();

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
