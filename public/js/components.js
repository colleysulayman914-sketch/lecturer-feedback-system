// Reusable UI pieces shared by the dashboards.
import { h, icon, formatScore, initials, formatDate, qs } from './dom.js';
import { logout } from './session.js';

export const CRITERIA = [
  { key: 'clarity', label: 'Clarity', help: 'Explains concepts clearly and understandably' },
  { key: 'engagement', label: 'Engagement', help: 'Keeps lectures interesting and interactive' },
  { key: 'preparation', label: 'Preparation', help: 'Well organised, good materials' },
  { key: 'support', label: 'Support', help: 'Approachable and helpful outside lectures' },
  { key: 'overall', label: 'Overall', help: 'Your overall rating of this lecturer' },
];

export const SCORE_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Fill the header's user area with avatar, name and a logout button. */
export const mountHeaderUser = (user) => {
  const slot = qs('[data-header-user]');
  if (!slot) return;
  slot.replaceChildren(
    h('span', { class: 'c-avatar', 'aria-hidden': 'true' }, initials(user.name)),
    h(
      'span',
      { class: 'c-header__user-name' },
      h('strong', {}, user.name),
      h('br'),
      h('span', { class: 'c-header__role' }, user.role[0].toUpperCase() + user.role.slice(1)),
    ),
    h('button', { class: 'c-btn c-btn--ghost c-btn--sm', type: 'button', onClick: logout }, 'Log out'),
  );
};

/** Read-only star display, e.g. 4.3 → ★★★★☆ */
export const stars = (value) =>
  h(
    'span',
    { class: 'c-stars', role: 'img', 'aria-label': `${formatScore(value)} out of 5` },
    [1, 2, 3, 4, 5].map((n) =>
      icon('star', `c-stars__star${value != null && Math.round(value) >= n ? ' is-on' : ''}`),
    ),
  );

/** Horizontal bars for each criterion average. */
export const criteriaBars = (stats) =>
  h(
    'dl',
    { class: 'c-bars' },
    CRITERIA.map(({ key, label }) =>
      h(
        'div',
        { class: 'c-bars__row' },
        h('dt', { class: 'c-bars__label' }, label),
        h(
          'dd',
          { class: 'c-bars__track' },
          h('div', {
            class: 'c-bars__fill',
            style: { width: `${((stats?.[key] ?? 0) / 5) * 100}%` },
          }),
        ),
        h('dd', { class: 'c-bars__value' }, formatScore(stats?.[key])),
      ),
    ),
  );

/** Bars showing how many responses gave each overall score. */
export const distributionBars = (distribution) => {
  const max = Math.max(1, ...distribution.map((d) => d.count));
  return h(
    'dl',
    { class: 'c-bars' },
    [...distribution].reverse().map(({ score, count }) =>
      h(
        'div',
        { class: 'c-bars__row' },
        h('dt', { class: 'c-bars__label' }, `${score} star${score > 1 ? 's' : ''}`),
        h(
          'dd',
          { class: 'c-bars__track' },
          h('div', { class: 'c-bars__fill', style: { width: `${(count / max) * 100}%` } }),
        ),
        h('dd', { class: 'c-bars__value' }, count),
      ),
    ),
  );
};

/** List of anonymous comments. */
export const commentList = (comments) =>
  comments.length
    ? h(
        'ul',
        { class: 'c-comments' },
        comments.map((c) =>
          h(
            'li',
            { class: 'c-comment' },
            h(
              'div',
              { class: 'c-comment__meta' },
              h('span', { class: 'o-cluster' }, stars(c.overall), 'Anonymous student'),
              h('time', { datetime: c.updated_at }, formatDate(c.updated_at)),
            ),
            h('p', { class: 'c-comment__text' }, c.comment),
          ),
        ),
      )
    : h('p', { class: 'u-muted u-small' }, 'No written comments yet.');

export const kpi = (label, value, suffix, { dark = false } = {}) =>
  h(
    'div',
    { class: `c-card c-kpi${dark ? ' c-kpi--dark' : ''}` },
    h('span', { class: 'c-kpi__label' }, label),
    h('span', { class: 'c-kpi__value' }, value, suffix ? h('small', {}, suffix) : null),
  );

export const emptyState = (title, text) =>
  h('div', { class: 'c-empty' }, h('p', { class: 'c-empty__title' }, title), h('p', { class: 'u-mb-0' }, text));

export const skeletons = (n = 3) => Array.from({ length: n }, () => h('div', { class: 'c-skeleton' }));

/** Shadowed header border when scrolled. */
export const watchHeaderScroll = () => {
  const header = qs('.c-header');
  if (!header) return;
  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 4);
  update();
  window.addEventListener('scroll', update, { passive: true });
};
