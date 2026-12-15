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

let confirmCount = 0;

/**
 * Accessible confirmation modal (replacement for window.confirm).
 * Resolves true when the user confirms, false on Cancel, Esc or a backdrop click.
 * @example if (await confirmDialog({ title: 'Log out?', confirmText: 'Log out' })) logout();
 */
export const confirmDialog = ({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', tone = 'primary' }) =>
  new Promise((resolve) => {
    const id = `confirm-${(confirmCount += 1)}`;
    let settled = false;

    // Resolve directly from the user's action instead of relying only on the
    // dialog's async "close" event, which some embedded browsers never fire.
    const finish = (confirmed) => {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(confirmed);
    };

    const dialog = h(
      'dialog',
      {
        class: 'c-dialog c-dialog--sm',
        role: 'alertdialog',
        'aria-labelledby': `${id}-title`,
        'aria-describedby': message ? `${id}-text` : null,
      },
      h(
        'div',
        { class: 'c-dialog__body c-confirm' },
        h('h2', { class: 'c-dialog__title', id: `${id}-title` }, title),
        message ? h('p', { class: 'c-confirm__text', id: `${id}-text` }, message) : null,
      ),
      h(
        'div',
        { class: 'c-dialog__foot c-confirm__foot' },
        // Cancel gets focus first, so pressing Enter by accident does nothing harmful.
        h('button', { class: 'c-btn c-btn--ghost', type: 'button', autofocus: true, onClick: () => finish(false) }, cancelText),
        h('button', { class: `c-btn c-btn--${tone}`, type: 'button', onClick: () => finish(true) }, confirmText),
      ),
    );

    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    });
    dialog.addEventListener('click', (e) => e.target === dialog && finish(false)); // backdrop
    dialog.addEventListener('close', () => finish(false)); // any other way it gets closed

    document.body.append(dialog);
    dialog.showModal();
  });

const confirmLogout = async () => {
  const ok = await confirmDialog({
    title: 'Log out?',
    message: 'You will need to enter your email and password again to get back in.',
    confirmText: 'Log out',
  });
  if (ok) logout();
};

let menuCount = 0;

/**
 * A button that opens a small menu (the ⋮ row menu and the header account menu).
 * Built on the native Popover API: it sits in the top layer (never clipped by a
 * scrolling table) and closes on Esc or a click outside for free.
 * @param {object} options
 * @param {string} options.label         accessible name, e.g. "Actions for WEB201"
 * @param {Node|Node[]} options.content  what the button shows (an icon, an avatar…)
 * @param {string} [options.triggerClass]
 * @param {Node} [options.header]        non-interactive block at the top of the menu
 * @param {boolean} [options.tooltip]    show `label` as a hover tooltip
 * @param {{label: string, icon: string, onSelect: Function, danger?: boolean}[]} options.items
 */
export const menuButton = ({ label, content, triggerClass = '', header = null, tooltip = false, items }) => {
  const id = `menu-${(menuCount += 1)}`;

  const trigger = h(
    'button',
    {
      class: triggerClass,
      type: 'button',
      'aria-label': label,
      title: tooltip ? label : null,
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      'aria-controls': id,
      popovertarget: id,
    },
    content,
  );

  const menuItems = items.map((item) =>
    h(
      'button',
      {
        class: `c-menu__item${item.danger ? ' c-menu__item--danger' : ''}`,
        type: 'button',
        role: 'menuitem',
        tabindex: '-1',
        onClick: () => {
          menu.hidePopover();
          item.onSelect();
        },
      },
      icon(item.icon),
      h('span', {}, item.label),
    ),
  );

  const menu = h('div', { class: 'c-menu', id, role: 'menu', popover: 'auto', 'aria-label': label }, header, menuItems);

  // Place the menu under the button, right-aligned; flip above if there is no room below.
  const place = () => {
    const r = trigger.getBoundingClientRect();
    const gap = 6;
    const fitsBelow = r.bottom + gap + menu.offsetHeight <= window.innerHeight;
    Object.assign(menu.style, {
      top: `${fitsBelow ? r.bottom + gap : r.top - gap - menu.offsetHeight}px`,
      left: `${Math.max(8, r.right - menu.offsetWidth)}px`,
    });
  };
  const closeOnScroll = () => menu.hidePopover();

  menu.addEventListener('toggle', (e) => {
    const open = e.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      place();
      menuItems[0]?.focus();
      window.addEventListener('scroll', closeOnScroll, { capture: true, once: true });
      window.addEventListener('resize', closeOnScroll, { once: true });
    } else {
      window.removeEventListener('scroll', closeOnScroll, { capture: true });
      window.removeEventListener('resize', closeOnScroll);
      if (menu.contains(document.activeElement) || document.activeElement === document.body) trigger.focus();
    }
  });

  // Arrow keys move between items; Tab closes the menu.
  menu.addEventListener('keydown', (e) => {
    const i = menuItems.indexOf(document.activeElement);
    const last = menuItems.length - 1;
    const go = { ArrowDown: i >= last ? 0 : i + 1, ArrowUp: i <= 0 ? last : i - 1, Home: 0, End: last }[e.key];
    if (go !== undefined) {
      e.preventDefault();
      menuItems[go].focus();
    } else if (e.key === 'Tab') {
      menu.hidePopover();
    }
  });

  return h('div', { class: 'c-menu-wrap' }, trigger, menu);
};

/** ⋮ button with row actions, e.g. Edit / Delete in the admin tables. */
export const actionMenu = (label, items) =>
  menuButton({ label, items, tooltip: true, content: icon('more'), triggerClass: 'c-btn c-btn--icon c-btn--ghost' });

/** Header account menu: the avatar opens a menu with who is signed in and Log out. */
export const mountHeaderUser = (user) => {
  const slot = qs('[data-header-user]');
  if (!slot) return;
  const role = user.role[0].toUpperCase() + user.role.slice(1);
  slot.replaceChildren(
    menuButton({
      label: `Account menu for ${user.name}`,
      triggerClass: 'c-account',
      content: [
        h('span', { class: 'c-avatar', 'aria-hidden': 'true' }, initials(user.name)),
        h(
          'span',
          { class: 'c-header__user-name', 'aria-hidden': 'true' },
          h('strong', {}, user.name),
          h('span', { class: 'c-header__role' }, role),
        ),
        icon('chevron', 'c-account__chevron'),
      ],
      header: h(
        'div',
        { class: 'c-menu__header' },
        h('strong', {}, user.name),
        user.email ? h('span', {}, user.email) : null,
        h('span', { class: 'c-chip c-menu__role' }, role),
      ),
      items: [{ label: 'Log out', icon: 'logout', onSelect: confirmLogout, danger: true }],
    }),
  );
};

/**
 * Page controls for a server-paginated list: "Showing 11–20 of 23" and ‹ 1 2 3 ›.
 * Shows the first and last page and the ones around the current page; gaps become "…".
 * @param {{page: number, limit: number, total: number, totalPages: number}} pagination  from the API
 * @param {(page: number) => void} onPage
 * @param {string} label  names the list for screen readers, e.g. "Modules"
 */
export const pager = (pagination, onPage, label) => {
  const { page, limit, total, totalPages } = pagination ?? {};
  if (!total) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const go = (n) => () => n !== page && onPage(n);

  const shown = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((n) => n >= 1 && n <= totalPages)
    .sort((a, b) => a - b);
  const pages = shown.flatMap((n, i) => [
    i > 0 && n - shown[i - 1] > 1 ? h('span', { class: 'c-pager__gap', 'aria-hidden': 'true' }, '…') : null,
    h(
      'button',
      {
        class: 'c-pager__btn',
        type: 'button',
        'aria-label': `Page ${n}`,
        'aria-current': n === page ? 'page' : null,
        onClick: go(n),
      },
      String(n),
    ),
  ]);

  return h(
    'nav',
    { class: 'c-pager', 'aria-label': `${label} pages` },
    h('p', { class: 'c-pager__info' }, `Showing ${from}–${to} of ${total}`),
    h(
      'div',
      { class: 'c-pager__controls' },
      h(
        'button',
        { class: 'c-pager__btn', type: 'button', 'aria-label': 'Previous page', disabled: page <= 1, onClick: go(page - 1) },
        icon('chevron', 'c-pager__prev'),
      ),
      pages,
      h(
        'button',
        { class: 'c-pager__btn', type: 'button', 'aria-label': 'Next page', disabled: page >= totalPages, onClick: go(page + 1) },
        icon('chevron', 'c-pager__next'),
      ),
    ),
  );
};

/** The element right after `el` that holds its pager (created the first time). */
export const pagerSlot = (el) => {
  if (!el.nextElementSibling?.matches('[data-pager]')) el.after(h('div', { 'data-pager': '' }));
  return el.nextElementSibling;
};

/** After a page change, bring the top of the list back into view if it scrolled away. */
export const scrollToList = (el) => {
  if (el.getBoundingClientRect().top < 80) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
