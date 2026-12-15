import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { initSchema } from './db/init.js';
import { logger } from './utils/logger.js';
import { startKeepAlive } from './jobs/keepAlive.js';

const start = async () => {
  // Creates tables if they don't exist yet (safe to run on every boot).
  await initSchema();

  const server = createApp().listen(env.port, () => {
    logger.info(`Lecturer Feedback API listening on http://localhost:${env.port}`);
  });

  // On Render, ping our own public URL every 14 minutes so the free instance never sleeps.
  const keepAlive =
    env.keepAlive.enabled && env.keepAlive.url
      ? startKeepAlive({ baseUrl: env.keepAlive.url, minutes: env.keepAlive.minutes })
      : null;

  const shutdown = () => {
    logger.info('Shutting down...');
    keepAlive?.stop();
    server.close(() => pool.end().then(() => process.exit(0)));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

start().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});
