import * as Feedback from '../models/feedback.model.js';
import * as Module from '../models/module.model.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/httpError.js';

/** Load a feedback entry and check the current user may change it. */
const loadOwned = async (req) => {
  const entry = await Feedback.findById(req.params.id);
  if (!entry) throw notFound('Feedback not found');
  const isOwner = entry.student_id === req.user.id;
  if (!isOwner && req.user.role !== 'admin') throw forbidden();
  return entry;
};

const assertOpen = async (moduleId) => {
  const module = await Module.findById(moduleId);
  if (!module) throw notFound('Module not found');
  if (!module.is_open) throw badRequest('Feedback for this module is closed');
  return module;
};

// Hide the student id in responses: the client never needs it.
const strip = ({ student_id: _omit, ...rest }) => rest;

/** GET /api/feedback/mine (student) */
export const mine = async (req, res) => {
  res.json({ feedback: await Feedback.listByStudent(req.user.id) });
};

/** POST /api/feedback (student) */
export const create = async (req, res) => {
  await assertOpen(req.body.moduleId);
  try {
    const entry = await Feedback.create(req.user.id, req.body);
    res.status(201).json({ feedback: strip(entry) });
  } catch (err) {
    if (err.code === '23505') throw conflict('You have already given feedback for this module');
    throw err;
  }
};

/** PUT /api/feedback/:id (owner) */
export const update = async (req, res) => {
  const entry = await loadOwned(req);
  if (entry.student_id !== req.user.id) throw forbidden('Only the author can edit feedback');
  await assertOpen(entry.module_id);
  const updated = await Feedback.update(entry.id, req.body);
  res.json({ feedback: strip(updated) });
};

/** DELETE /api/feedback/:id (owner or admin moderation) */
export const remove = async (req, res) => {
  const entry = await loadOwned(req);
  await Feedback.remove(entry.id);
  res.status(204).end();
};
