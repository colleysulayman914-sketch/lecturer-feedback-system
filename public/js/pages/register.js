import { api } from '../api.js';
import { qs, showError, withBusy } from '../dom.js';
import { saveSession, HOME_BY_ROLE } from '../session.js';

const form = qs('#register-form');
const alertEl = qs('[data-alert]', form);

const validate = ({ name, email, password, confirm }) => {
  if (name.trim().length < 2) return 'Please enter your full name.';
  if (!/^\S+@\S+\.\S+$/.test(email)) return 'Please enter a valid email address.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (password !== confirm) return 'Passwords do not match.';
  return null;
};

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertEl.hidden = true;

  const values = Object.fromEntries(new FormData(form));
  const problem = validate(values);
  if (problem) {
    showError(alertEl, { message: problem });
    return;
  }

  const { name, email, password } = values;
  const button = qs('button[type=submit]', form);
  try {
    const session = await withBusy(button, () => api.register({ name, email, password }), 'Creating account…');
    saveSession(session);
    window.location.assign(HOME_BY_ROLE[session.user.role]);
  } catch (err) {
    showError(alertEl, err);
  }
});
