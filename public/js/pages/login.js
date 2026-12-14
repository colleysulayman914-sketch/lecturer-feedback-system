import { api } from '../api.js';
import { qs, showError, withBusy } from '../dom.js';
import { getToken, getUser, saveSession, HOME_BY_ROLE } from '../session.js';

const params = new URLSearchParams(window.location.search);

// Only follow same-site relative paths (prevents open-redirects via ?next=).
const safeNext = (role) => {
  const next = params.get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : HOME_BY_ROLE[role];
};

// Already logged in? Go straight to the dashboard.
const existing = getUser();
if (getToken() && existing) window.location.replace(HOME_BY_ROLE[existing.role]);

const form = qs('#login-form');
const alertEl = qs('[data-alert]', form);

if (params.has('expired')) {
  alertEl.textContent = 'Your session has expired. Please log in again.';
  alertEl.hidden = false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertEl.hidden = true;

  const { email, password } = Object.fromEntries(new FormData(form));
  if (!email || !password) {
    showError(alertEl, { message: 'Please enter your email and password.' });
    return;
  }

  const button = qs('button[type=submit]', form);
  try {
    const session = await withBusy(button, () => api.login({ email, password }), 'Logging in…');
    saveSession(session);
    window.location.assign(safeNext(session.user.role));
  } catch (err) {
    showError(alertEl, err);
    qs('#password', form).select();
  }
});
