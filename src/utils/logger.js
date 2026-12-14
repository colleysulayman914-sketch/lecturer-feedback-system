const timestamp = () => new Date().toISOString();
const silent = process.env.NODE_ENV === 'test';

export const logger = {
  info: (...args) => !silent && console.log(`[${timestamp()}] INFO`, ...args),
  warn: (...args) => !silent && console.warn(`[${timestamp()}] WARN`, ...args),
  error: (...args) => console.error(`[${timestamp()}] ERROR`, ...args),
};
