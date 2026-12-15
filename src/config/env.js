import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const required = (name, fallback) => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isTest = nodeEnv === 'test';

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest,
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: isTest
    ? required('TEST_DATABASE_URL')
    : required('DATABASE_URL'),
  databaseSsl: process.env.DATABASE_SSL === 'true',
  jwtSecret: required('JWT_SECRET', isTest ? 'test-secret' : undefined),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? (isTest ? 4 : 12)),
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  studentEmailDomain: process.env.STUDENT_EMAIL_DOMAIN?.trim().toLowerCase() || null,
  // Keep-alive ping (see src/jobs/keepAlive.js). Render sets RENDER_EXTERNAL_URL itself,
  // so it switches on automatically there; set KEEP_ALIVE=false to turn it off.
  keepAlive: {
    enabled: !isTest && process.env.KEEP_ALIVE !== 'false',
    url: process.env.KEEP_ALIVE_URL?.trim() || process.env.RENDER_EXTERNAL_URL?.trim() || null,
    minutes: Number(process.env.KEEP_ALIVE_MINUTES ?? 14),
  },
};
