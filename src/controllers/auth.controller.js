import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import * as User from '../models/user.model.js';
import { signToken } from '../middlewares/auth.middleware.js';
import { badRequest, conflict, unauthorized } from '../utils/httpError.js';

// Compared against when the email is unknown, so a failed login takes the
// same time whether or not the account exists (no user enumeration).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const toPublic = ({ id, name, email, role }) => ({ id, name, email, role });

/** POST /api/auth/register: students sign themselves up. */
export const register = async (req, res) => {
  const { name, email, password } = req.body;

  if (env.studentEmailDomain && !email.endsWith(`@${env.studentEmailDomain}`)) {
    throw badRequest(`Use your @${env.studentEmailDomain} student email address`);
  }
  if (await User.findByEmail(email)) {
    throw conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  // Role is always forced to student: staff accounts are created by an admin.
  const user = await User.create({ name, email, passwordHash, role: 'student' });

  res.status(201).json({ token: signToken(user), user: toPublic(user) });
};

/** POST /api/auth/login */
export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findByEmail(email);
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);

  if (!user || !ok) throw unauthorized('Incorrect email or password');

  res.json({ token: signToken(user), user: toPublic(user) });
};

/** GET /api/auth/me */
export const me = (req, res) => {
  res.json({ user: toPublic(req.user) });
};
