import * as Feedback from '../models/feedback.model.js';
import * as Module from '../models/module.model.js';
import { forbidden, notFound } from '../utils/httpError.js';
import { pageMeta, toLimitOffset } from '../utils/pagination.js';

/**
 * GET /api/reports/summary?page=1&limit=10
 * Lecturers: their own modules. Admins: every module.
 * `totals` cover every visible module; `modules` is one page of per-module results.
 * Only averages and counts, never who said what.
 */
export const summary = async (req, res) => {
  const ids = await Module.idsVisibleTo(req.user);
  const [rows, totals] = await Promise.all([
    Feedback.summaryForModules(ids, toLimitOffset(req.validatedQuery)),
    Feedback.totalsForModules(ids),
  ]);

  res.json({
    totals: { modules: ids.length, ...totals },
    modules: rows,
    pagination: pageMeta(req.validatedQuery, ids.length),
  });
};

/** Load a module the current user may see reports for (owning lecturer or admin). */
const findReportableModule = async (req) => {
  const module = await Module.findById(req.params.id);
  if (!module) throw notFound('Module not found');
  if (req.user.role !== 'admin' && module.lecturer_id !== req.user.id) throw forbidden();
  return module;
};

/**
 * GET /api/reports/modules/:id?page=1&limit=10
 * Detail for one module; `comments` is the requested page of anonymous comments.
 */
export const moduleDetail = async (req, res) => {
  const module = await findReportableModule(req);

  const [[stats], distribution, comments] = await Promise.all([
    Feedback.summaryForModules([module.id]),
    Feedback.distributionForModule(module.id),
    Feedback.commentsForModule(module.id, toLimitOffset(req.validatedQuery)),
  ]);

  res.json({
    module,
    stats,
    distribution,
    comments: comments.rows,
    pagination: pageMeta(req.validatedQuery, comments.total),
  });
};

/** GET /api/reports/modules/:id/comments?page=2: just the comments, for paging in the report. */
export const moduleComments = async (req, res) => {
  const module = await findReportableModule(req);
  const { rows, total } = await Feedback.commentsForModule(module.id, toLimitOffset(req.validatedQuery));
  res.json({ comments: rows, pagination: pageMeta(req.validatedQuery, total) });
};
