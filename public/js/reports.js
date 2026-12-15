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
  pager,
  pagerSlot,
  scrollToList,
} from './components.js';

/** Build (once) a dialog used to show one module's detailed report. */
const createDetailDialog = () => {
  const title = h('h2', { class: 'c-dialog__title' });
  const sub = h('p', { class: 'c-dialog__sub' });
  const body = h('div', { class: 'c-dialog__body' });
  const dialog = h(
    'dialog',
    { class: 'c-dialog c-dialog--xl', 'aria-label': 'Module report' },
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
    const { module, stats, distribution, comments, pagination } = await api.moduleReport(moduleId);
    detail.title.textContent = `${module.code} · ${module.title}`;
    detail.sub.textContent = `${module.lecturer_name ?? 'No lecturer'} · ${stats.responses} response${stats.responses === 1 ? '' : 's'}`;
    render(
      detail.body,
      stats.responses
        ? [
            h(
              'div',
              { class: 'c-report-grid' },
              h('section', {}, h('h3', { class: 'c-section-title u-mt-0' }, 'Average per criterion'), criteriaBars(stats)),
              h('section', {}, h('h3', { class: 'c-section-title' }, 'Overall score distribution'), distributionBars(distribution)),
            ),
            h('h3', { class: 'c-section-title' }, `Comments (${pagination.total})`),
            commentsSection(moduleId, comments, pagination),
          ]
        : emptyState('No feedback yet', 'Results appear here as soon as students submit feedback.'),
    );
  } catch (err) {
    detail.dialog.close();
    toast(err.message, { error: true });
  }
};

/** Comments with their own pager; changing page only reloads the comments. */
const commentsSection = (moduleId, comments, pagination) => {
  const section = h('div', { class: 'c-report-comments' });
  const show = (items, paging) =>
    render(
      section,
      commentList(items),
      pager(paging, async (page) => {
        try {
          const next = await api.moduleComments(moduleId, { page });
          show(next.comments, next.pagination);
          section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (err) {
          toast(err.message, { error: true });
        }
      }, 'Comments'),
    );
  show(comments, pagination);
  return section;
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
 * Totals cover every module; the module cards are one page (10) at a time.
 * @param {{kpis: Element, criteria: Element, modules: Element, showLecturer?: boolean}} els
 * @param {number} [page]
 */
export const loadReport = async (els, page = 1) => {
  const { kpis, criteria, modules, showLecturer = false } = els;
  render(modules, skeletons(3));
  try {
    const { totals, modules: rows, pagination } = await api.summary({ page });
    if (!rows.length && page > 1) return loadReport(els, page - 1);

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
    render(
      pagerSlot(modules),
      pager(pagination, (n) => loadReport(els, n).then(() => scrollToList(modules)), 'Modules'),
    );
  } catch (err) {
    render(modules, emptyState('Could not load results', err.message));
  }
};
