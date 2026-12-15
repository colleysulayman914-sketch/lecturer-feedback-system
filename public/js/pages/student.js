import { api } from '../api.js';
import { h, qs, render, icon, toast, showError, withBusy, greeting, formatDate } from '../dom.js';
import { requireRole } from '../session.js';
import {
  CRITERIA,
  SCORE_WORDS,
  mountHeaderUser,
  confirmDialog,
  kpi,
  emptyState,
  skeletons,
  stars,
  watchHeaderScroll,
  pager,
  pagerSlot,
  scrollToList,
} from '../components.js';

const user = requireRole('student');

const state = {
  modules: [],
  counts: { open: 0, rated: 0, todo: 0 },
  pagination: null,
  page: 1,
  feedbackById: new Map(),
  editing: null, // { module, feedback? }
};

const els = {
  kpis: qs('[data-kpis]'),
  modules: qs('[data-modules]'),
  dialog: qs('#feedback-dialog'),
  form: qs('#feedback-form'),
};
const alertEl = qs('[data-alert]', els.form);

/* ---------- Rendering ---------- */

// Counts come from the server so they cover every module, not just this page.
const renderKpis = () => {
  const { open, rated, todo } = state.counts;
  render(
    els.kpis,
    kpi('Feedback still to give', todo, todo === 1 ? 'module' : 'modules', { dark: true }),
    kpi('Feedback given', rated, `of ${state.pagination?.total ?? 0}`),
    kpi('Open for feedback', open, 'modules'),
  );
};

const statusChip = (module) => {
  if (module.feedback_id) return h('span', { class: 'c-chip c-chip--success' }, '✓ Feedback given');
  if (!module.is_open) return h('span', { class: 'c-chip' }, 'Closed');
  return h('span', { class: 'c-chip c-chip--warning' }, 'To do');
};

const moduleCard = (module) => {
  const feedback = state.feedbackById.get(module.feedback_id);
  let action;
  if (feedback && module.is_open) {
    action = h('button', { class: 'c-btn c-btn--ghost', type: 'button', onClick: () => openDialog(module, feedback) }, 'Edit feedback');
  } else if (!feedback && module.is_open) {
    action = h(
      'button',
      { class: 'c-btn c-btn--primary', type: 'button', onClick: () => openDialog(module) },
      'Give feedback ',
      h('span', { class: 'c-btn__arrow', 'aria-hidden': 'true' }, '→'),
    );
  }

  return h(
    'article',
    { class: 'c-card c-card--interactive c-module' },
    h('div', { class: 'c-module__top' }, h('span', { class: 'c-module__code' }, module.code), statusChip(module)),
    h('h3', { class: 'c-module__title' }, module.title),
    h('p', { class: 'c-module__lecturer' }, icon('user', 'c-stars__star'), module.lecturer_name ?? 'Lecturer to be announced'),
    module.semester ? h('p', { class: 'u-muted u-small u-mb-0' }, module.semester) : null,
    feedback
      ? h(
          'p',
          { class: 'o-cluster u-small u-mb-0' },
          stars(feedback.overall),
          h('span', { class: 'u-muted' }, `You rated ${feedback.overall}/5 · ${formatDate(feedback.updated_at)}`),
        )
      : null,
    action ? h('div', { class: 'c-module__actions' }, action) : null,
  );
};

const renderModules = () => {
  if (!state.modules.length) {
    render(els.modules, emptyState('No modules yet', 'Your modules will show up here once your faculty adds them.'));
    return;
  }
  // The server already orders them: open modules without feedback first, then rated, then closed.
  render(els.modules, state.modules.map(moduleCard));
};

/* ---------- Rating inputs ---------- */

const ratingFieldset = ({ key, label, help }) => {
  const valueEl = h('span', { class: 'c-rating__value', 'aria-hidden': 'true' }, 'Not rated');
  const starsEl = h('div', { class: 'c-rating__stars' });

  // Rendered 5→1 because the container is row-reverse (see CSS).
  for (let n = 5; n >= 1; n -= 1) {
    const id = `${key}-${n}`;
    starsEl.append(
      h('input', {
        class: 'c-rating__input',
        type: 'radio',
        name: key,
        id,
        value: n,
        required: true,
        onChange: () => (valueEl.textContent = SCORE_WORDS[n]),
      }),
      h('label', { class: 'c-rating__label', for: id, title: SCORE_WORDS[n] }, icon('star'), h('span', { class: 'u-visually-hidden' }, `${n} – ${SCORE_WORDS[n]}`)),
    );
  }

  return h(
    'fieldset',
    { class: 'c-rating', dataset: { key } },
    h('legend', { class: 'c-rating__legend' }, label),
    h(
      'div',
      { class: 'c-rating__row' },
      h('p', { class: 'c-rating__help' }, help),
      h('div', { class: 'c-rating__control' }, starsEl, valueEl),
    ),
  );
};

render(qs('[data-ratings]', els.form), CRITERIA.map(ratingFieldset));

const setRating = (key, value) => {
  const input = qs(`input[name="${key}"][value="${value}"]`, els.form);
  if (input) {
    input.checked = true;
    input.dispatchEvent(new Event('change'));
  }
};

/* ---------- Dialog ---------- */

const commentEl = qs('#comment', els.form);
const countEl = qs('[data-count]', els.form);
commentEl.addEventListener('input', () => (countEl.textContent = commentEl.value.length));

const openDialog = (module, feedback) => {
  state.editing = { module, feedback };
  els.form.reset();
  alertEl.hidden = true;
  els.form.querySelectorAll('.c-rating__value').forEach((el) => (el.textContent = 'Not rated'));

  qs('#feedback-title').textContent = feedback ? 'Edit your feedback' : 'Give feedback';
  qs('[data-dialog-sub]').textContent = `${module.code} · ${module.title} · ${module.lecturer_name ?? 'TBA'}`;
  qs('[data-submit]').textContent = feedback ? 'Save changes' : 'Submit feedback';
  qs('[data-delete]').hidden = !feedback;

  if (feedback) {
    CRITERIA.forEach(({ key }) => setRating(key, feedback[key]));
    commentEl.value = feedback.comment ?? '';
  }
  countEl.textContent = commentEl.value.length;

  els.dialog.showModal();
};

els.dialog.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', () => els.dialog.close()));

// Close when clicking the backdrop.
els.dialog.addEventListener('click', (e) => {
  if (e.target === els.dialog) els.dialog.close();
});

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertEl.hidden = true;

  const data = Object.fromEntries(new FormData(els.form));
  const missing = CRITERIA.filter(({ key }) => !data[key]).map(({ label }) => label);
  if (missing.length) {
    showError(alertEl, { message: `Please rate: ${missing.join(', ')}.` });
    return;
  }

  const payload = {
    ...Object.fromEntries(CRITERIA.map(({ key }) => [key, Number(data[key])])),
    comment: data.comment.trim() || null,
  };

  const { module, feedback } = state.editing;
  try {
    await withBusy(qs('[data-submit]'), () =>
      feedback
        ? api.updateFeedback(feedback.id, payload)
        : api.createFeedback({ moduleId: module.id, ...payload }),
    );
    els.dialog.close();
    toast(feedback ? 'Feedback updated' : `Thanks! Your feedback for ${module.code} was sent`);
    await load();
  } catch (err) {
    showError(alertEl, err);
  }
});

qs('[data-delete]').addEventListener('click', async (event) => {
  const { module, feedback } = state.editing;
  const button = event.currentTarget; // currentTarget is null after the await below
  const ok = await confirmDialog({
    title: 'Delete your feedback?',
    message: `Your ratings and comment for ${module.code} will be removed. This cannot be undone.`,
    confirmText: 'Delete feedback',
    tone: 'danger',
  });
  if (!ok) return;
  try {
    await withBusy(button, () => api.deleteFeedback(feedback.id), 'Deleting…');
    els.dialog.close();
    toast('Feedback deleted');
    await load();
  } catch (err) {
    showError(alertEl, err);
  }
});

/* ---------- Data ---------- */

/** Load one page of modules (default: the page already showing, e.g. after giving feedback). */
const load = async (page = state.page) => {
  const [{ modules, counts, pagination }, { feedback }] = await Promise.all([
    api.modules({ page }),
    api.myFeedback(),
  ]);
  if (!modules.length && page > 1) return load(page - 1);
  Object.assign(state, { modules, counts, pagination, page: pagination.page });
  state.feedbackById = new Map(feedback.map((f) => [f.id, f]));
  renderKpis();
  renderModules();
  render(
    pagerSlot(els.modules),
    pager(
      pagination,
      (n) =>
        load(n)
          .then(() => scrollToList(els.modules))
          .catch((err) => toast(err.message, { error: true })),
      'Modules',
    ),
  );
};

if (user) {
  watchHeaderScroll();
  mountHeaderUser(user);
  qs('[data-greeting]').textContent = `${greeting()}, ${user.name.split(' ')[0]}`;
  render(els.modules, skeletons(3));
  load().catch((err) => {
    render(els.modules, emptyState('Could not load your modules', err.message));
    toast(err.message, { error: true });
  });
}
