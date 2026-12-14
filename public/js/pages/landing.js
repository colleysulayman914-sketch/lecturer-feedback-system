import { qs } from '../dom.js';
import { getToken, getUser, HOME_BY_ROLE } from '../session.js';
import { watchHeaderScroll } from '../components.js';

watchHeaderScroll();

// Logged-in visitors get a shortcut to their dashboard instead of "Log in".
const user = getUser();
const cta = qs('[data-cta]');
if (getToken() && user && cta) {
  cta.textContent = 'My dashboard';
  cta.href = HOME_BY_ROLE[user.role];
}
