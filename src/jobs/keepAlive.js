import { logger } from '../utils/logger.js';

// Render's free plan puts the API to sleep after 15 minutes without requests, and
// waking it takes up to a minute. Pinging our own public URL every 14 minutes keeps
// it awake. The ping must go through the public URL (not localhost) to count as traffic.

export const KEEP_ALIVE_PATH = '/api/cron/keep-alive';

/** Starts the ping timer. Returns { ping, stop } so it can be triggered or stopped (e.g. in tests). */
export const startKeepAlive = ({ baseUrl, minutes = 14, fetchImpl = fetch }) => {
  const target = new URL(KEEP_ALIVE_PATH, baseUrl).toString();

  const ping = async () => {
    try {
      const res = await fetchImpl(target, {
        headers: { 'User-Agent': 'lectern-keep-alive' },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) logger.warn(`Keep-alive ping returned ${res.status}`);
      return res.ok;
    } catch (err) {
      // Never crash the server over a missed ping; the next one tries again.
      logger.warn(`Keep-alive ping failed: ${err.message}`);
      return false;
    }
  };

  const timer = setInterval(ping, minutes * 60_000);
  timer.unref(); // don't keep the process alive on shutdown just for this timer
  logger.info(`Keep-alive: pinging ${target} every ${minutes} minutes`);

  return { ping, stop: () => clearInterval(timer) };
};
