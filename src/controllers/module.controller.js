import * as Module from '../models/module.model.js';
import * as User from '../models/user.model.js';
import { badRequest, notFound } from '../utils/httpError.js';

const assertLecturer = async (lecturerId) => {
  if (lecturerId == null) return;
  const user = await User.findById(lecturerId);
  if (!user || user.role !== 'lecturer') throw badRequest('Assigned lecturer does not exist');
};

/**
 * GET /api/modules
 * Students also get `feedback_id` so the UI knows which modules they have rated.
 * Lecturers only see the modules they teach.
 */
export const list = async (req, res) => {
  const { role, id } = req.user;
  let modules;
  if (role === 'student') modules = await Module.listForStudent(id);
  else if (role === 'lecturer') modules = (await Module.list()).filter((m) => m.lecturer_id === id);
  else modules = await Module.list();
  res.json({ modules });
};

/** GET /api/modules/:id */
export const get = async (req, res) => {
  const module = await Module.findById(req.params.id);
  if (!module) throw notFound('Module not found');
  res.json({ module });
};

/** POST /api/modules (admin) */
export const create = async (req, res) => {
  await assertLecturer(req.body.lecturerId);
  const module = await Module.create(req.body);
  res.status(201).json({ module });
};

/** PUT /api/modules/:id (admin) */
export const update = async (req, res) => {
  await assertLecturer(req.body.lecturerId);
  const module = await Module.update(req.params.id, req.body);
  if (!module) throw notFound('Module not found');
  res.json({ module });
};

/** DELETE /api/modules/:id (admin) */
export const remove = async (req, res) => {
  if (!(await Module.remove(req.params.id))) throw notFound('Module not found');
  res.status(204).end();
};
