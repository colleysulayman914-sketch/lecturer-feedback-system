// Report view shared by the lecturer dashboard and the admin overview tab.
import { api } from './api.js';
import { h, render, formatScore, toast } from './dom.js';
import {
  kpi,
  stars,
  criteriaBars,
  distributionBars,
  commentList,
  emptyState,
  skeletons,
} from './components.js';

/** Build (once) a dialog used to show one module's detailed report. */
const createDetailDialog = () => {
  const title = h('h2', { class: 'c-dialog__title' });
  const sub = h('p', { class: 'c-dialog__sub' });
  const body = h('div', { class: 'c-dialog__body' });
  const dialog = h(
    'dialog',
    { class: 'c-dialog', 'aria-label': 'Module report' },
    h(
      'div',
      { class: 'c-dialog__head' },
      h('div', {}, title, sub),
      h('button', { class: 'c-dialog__close', type: 'button', 'aria-label': 'Close', onClick: () => dialog.close() }, '×'),
    ),
    body,
  );
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  document.body.append(dialog);
  return { dialog, title, sub, body };
};

let detail;

const openDetail = async (moduleId) => {
  detail ??= createDetailDialog();
  render(detail.body, skeletons(1));
  detail.title.textContent = 'Loading…';
  detail.sub.textContent = '';
  detail.dialog.showModal();

  try {
    const { module, stats, distribution, comments } = await api.moduleReport(moduleId);
    detail.title.textContent = `${module.code} · ${module.title}`;
    detail.sub.textContent = `${module.lecturer_name ?? 'No lecturer'} · ${stats.responses} response${stats.responses === 1 ? '' : 's'}`;
    render(
      detail.body,
      stats.responses
        ? [
            h('h3', { class: 'c-section-title u-mt-0' }, 'Average per criterion'),
            criteriaBars(stats),
            h('h3', { class: 'c-section-title' }, 'Overall score distribution'),
            distributionBars(distribution),
            h('h3', { class: 'c-section-title' }, `Comments (${comments.length})`),
            commentList(comments),
          ]
        : emptyState('No feedback yet', 'Results appear here as soon as students submit feedback.'),
    );
  } catch (err) {
    detail.dialog.close();
    toast(err.message, { error: true });
  }
};

const moduleRow = (m, { showLecturer }) =>
  h(
    'article',
    { class: 'c-card c-card--interactive c-module' },
    h(
      'div',
      { class: 'c-module__top' },
      h('span', { class: 'c-module__code' }, m.code),
      h('span', { class: `c-chip ${m.is_open ? 'c-chip--success' : ''}` }, m.is_open ? 'Open' : 'Closed'),
    ),
    h('h3', { class: 'c-module__title' }, m.title),
    showLecturer ? h('p', { class: 'c-module__lecturer' }, m.lecturer_name ?? 'Unassigned') : null,
    h(
      'p',
      { class: 'o-cluster u-mb-0' },
      stars(m.overall),
      h('strong', {}, formatScore(m.overall)),
      h('span', { class: 'u-muted u-small' }, `${m.responses} response${m.responses === 1 ? '' : 's'}`),
    ),
    h(
      'div',
      { class: 'c-module__actions' },
      h(
        'button',
        { class: 'c-btn c-btn--ghost c-btn--sm', type: 'button', onClick: () => openDetail(m.module_id) },
        'View details ',
        h('span', { class: 'c-btn__arrow', 'aria-hidden': 'true' }, '→'),
      ),
    ),
  );

/**
 * Render the summary report into the given containers.
 * @param {{kpis: Element, criteria: Element, modules: Element, showLecturer?: boolean}} els
 */
export const loadReport = async ({ kpis, criteria, modules, showLecturer = false }) => {
  render(modules, skeletons(3));
  try {
    const { totals, modules: rows } = await api.summary();

    render(
      kpis,
      kpi('Average overall rating', formatScore(totals.overall), '/ 5', { dark: true }),
      kpi('Responses', totals.responses),
      kpi('Modules', totals.modules),
    );

    render(
      criteria,
      totals.responses
        ? h('div', { class: 'c-card' }, criteriaBars(totals))
        : emptyState('No feedback yet', 'Averages appear once students submit feedback.'),
    );

    render(
      modules,
      rows.length
        ? rows.map((m) => moduleRow(m, { showLecturer }))
        : emptyState('No modules', showLecturer ? 'Create a module to get started.' : 'You have not been assigned any modules yet.'),
    );
  } catch (err) {
    render(modules, emptyState('Could not load results', err.message));
  }
};
