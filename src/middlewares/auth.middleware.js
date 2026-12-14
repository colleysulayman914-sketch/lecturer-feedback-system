import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import * as User from '../models/user.model.js';
import { forbidden, unauthorized } from '../utils/httpError.js';

export const signToken = (user) =>
  jwt.sign({ sub: String(user.id), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

/** Requires a valid `Authorization: Bearer <token>` header. Sets req.user. */
export const requireAuth = async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return next(unauthorized('Your session has expired, please log in again'));
  }

  // Re-load the user so deleted accounts or changed roles take effect immediately.
  const user = await User.findById(Number(payload.sub));
  if (!user) return next(unauthorized('Account no longer exists'));

  req.user = user;
  next();
};

/** Restrict a route to one or more roles. Use after requireAuth. */
export const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user?.role) ? next() : next(forbidden());
