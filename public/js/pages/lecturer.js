import { qs, greeting } from '../dom.js';
import { requireRole } from '../session.js';
import { mountHeaderUser, watchHeaderScroll } from '../components.js';
import { loadReport } from '../reports.js';

const user = requireRole('lecturer');

if (user) {
  watchHeaderScroll();
  mountHeaderUser(user);
  qs('[data-greeting]').textContent = `${greeting()}, ${user.name}`;
  loadReport({
    kpis: qs('[data-kpis]'),
    criteria: qs('[data-criteria]'),
    modules: qs('[data-modules]'),
  });
}
