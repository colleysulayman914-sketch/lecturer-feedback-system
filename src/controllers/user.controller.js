import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import * as User from '../models/user.model.js';
import { badRequest, conflict, notFound } from '../utils/httpError.js';
import { pageMeta, toLimitOffset } from '../utils/pagination.js';

/** GET /api/users?role=lecturer&page=1&limit=10 (admin) */
export const list = async (req, res) => {
  const { role } = req.validatedQuery;
  const { rows, total } = await User.list({ role, ...toLimitOffset(req.validatedQuery) });
  res.json({ users: rows, pagination: pageMeta(req.validatedQuery, total) });
};

/** POST /api/users (admin): create a student, lecturer or admin account. */
export const create = async (req, res) => {
  const { name, email, password, role } = req.body;
  if (await User.findByEmail(email)) throw conflict('An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  const user = await User.create({ name, email, passwordHash, role });
  res.status(201).json({ user });
};

/** PUT /api/users/:id (admin) */
export const update = async (req, res) => {
  const { id } = req.params;
  const { password, ...rest } = req.body;

  if (id === req.user.id && rest.role && rest.role !== 'admin') {
    throw badRequest('You cannot remove your own admin role');
  }

  const passwordHash = password ? await bcrypt.hash(password, env.bcryptRounds) : undefined;
  const user = await User.update(id, { ...rest, passwordHash });
  if (!user) throw notFound('User not found');
  res.json({ user });
};

/** DELETE /api/users/:id (admin) */
export const remove = async (req, res) => {
  const { id } = req.params;
  if (id === req.user.id) throw badRequest('You cannot delete your own account');
  if (!(await User.remove(id))) throw notFound('User not found');
  res.status(204).end();
};
