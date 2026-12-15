import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { status } from '../utils/status.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.js';
import * as s from '../validators/schemas.js';
import * as auth from '../controllers/auth.controller.js';
import * as users from '../controllers/user.controller.js';
import * as modules from '../controllers/module.controller.js';
import * as feedback from '../controllers/feedback.controller.js';
import * as reports from '../controllers/report.controller.js';

// Slow down password guessing: 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again in a few minutes' },
});

const byId = validate(s.idParam, 'params');
const admin = requireRole('admin');
const paged = validate(s.pageQuery, 'query');

/* ---------- Auth ---------- */
const authRoutes = Router()
  .post('/register', authLimiter, validate(s.registerSchema), auth.register)
  .post('/login', authLimiter, validate(s.loginSchema), auth.login)
  .get('/me', requireAuth, auth.me);

/* ---------- Users (admin only) ---------- */
const userRoutes = Router()
  .use(requireAuth, admin)
  .get('/', validate(s.userListQuery, 'query'), users.list)
  .post('/', validate(s.createUserSchema), users.create)
  .put('/:id', byId, validate(s.updateUserSchema), users.update)
  .delete('/:id', byId, users.remove);

/* ---------- Modules ---------- */
const moduleRoutes = Router()
  .use(requireAuth)
  .get('/', paged, modules.list)
  .get('/:id', byId, modules.get)
  .post('/', admin, validate(s.createModuleSchema), modules.create)
  .put('/:id', admin, byId, validate(s.updateModuleSchema), modules.update)
  .delete('/:id', admin, byId, modules.remove);

/* ---------- Feedback ---------- */
const feedbackRoutes = Router()
  .use(requireAuth)
  .get('/mine', requireRole('student'), feedback.mine)
  .post('/', requireRole('student'), validate(s.createFeedbackSchema), feedback.create)
  .put('/:id', requireRole('student'), byId, validate(s.updateFeedbackSchema), feedback.update)
  .delete('/:id', requireRole('student', 'admin'), byId, feedback.remove);

/* ---------- Reports (lecturer / admin) ---------- */
const reportRoutes = Router()
  .use(requireAuth, requireRole('lecturer', 'admin'))
  .get('/summary', paged, reports.summary)
  .get('/modules/:id', byId, paged, reports.moduleDetail)
  .get('/modules/:id/comments', byId, paged, reports.moduleComments);

/* ---------- Cron ---------- */
// Hit every 14 minutes by the keep-alive timer and the GitHub Actions cron so the free
// Render instance doesn't sleep. Deliberately touches no database, so Neon can still idle.
const cronRoutes = Router().get('/keep-alive', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'awake', uptimeSeconds: Math.round(process.uptime()), at: new Date().toISOString() });
});

export const apiRouter = Router()
  .get('/health', (_req, res) => res.json({ status: 'ok', ...status }))
  .use('/cron', cronRoutes)
  .use('/auth', authRoutes)
  .use('/users', userRoutes)
  .use('/modules', moduleRoutes)
  .use('/feedback', feedbackRoutes)
  .use('/reports', reportRoutes);
