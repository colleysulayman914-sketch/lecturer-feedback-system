import * as Feedback from '../models/feedback.model.js';
import * as Module from '../models/module.model.js';
import { forbidden, notFound } from '../utils/httpError.js';

/**
 * GET /api/reports/summary
 * Lecturers: their own modules. Admins: every module.
 * Only averages and counts, never who said what.
 */
export const summary = async (req, res) => {
  const modules = await Module.list();
  const visible =
    req.user.role === 'admin' ? modules : modules.filter((m) => m.lecturer_id === req.user.id);
  const rows = await Feedback.summaryForModules(visible.map((m) => m.id));

  const total = rows.reduce((n, r) => n + r.responses, 0);
  const weighted = (key) =>
    total === 0
      ? null
      : Math.round((rows.reduce((s, r) => s + (r[key] ?? 0) * r.responses, 0) / total) * 100) / 100;

  res.json({
    totals: {
      modules: rows.length,
      responses: total,
      ...Object.fromEntries(Feedback.CRITERIA.map((c) => [c, weighted(c)])),
    },
    modules: rows,
  });
};

/** GET /api/reports/modules/:id: detail for one module (owning lecturer or admin). */
export const moduleDetail = async (req, res) => {
  const module = await Module.findById(req.params.id);
  if (!module) throw notFound('Module not found');
  if (req.user.role !== 'admin' && module.lecturer_id !== req.user.id) throw forbidden();

  const [[stats], distribution, comments] = await Promise.all([
    Feedback.summaryForModules([module.id]),
    Feedback.distributionForModule(module.id),
    Feedback.commentsForModule(module.id),
  ]);

  res.json({ module, stats, distribution, comments });
};
