import { api } from '../api.js';
import { h, qs, render, toast, showError, withBusy, greeting, formatDate } from '../dom.js';
import { requireRole, updateStoredUser } from '../session.js';
import { mountHeaderUser, watchHeaderScroll, confirmDialog, actionMenu, pager, pagerSlot, scrollToList } from '../components.js';
import { loadReport } from '../reports.js';

const user = requireRole('admin');

const state = {
  modules: [],
  lecturers: [],
  users: [],
  editingModule: null,
  editingUser: null,
  modulePage: 1,
  userPage: 1,
};

/* ---------- Tabs (accessible: arrow keys move between tabs) ---------- */

const tabs = [...document.querySelectorAll('[role="tab"]')];
const loaders = { 'tab-overview': () => loadOverview(), 'tab-modules': () => loadModules(), 'tab-people': () => loadUsers() };

const selectTab = (tab) => {
  for (const t of tabs) {
    const selected = t === tab;
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
    qs(`#${t.getAttribute('aria-controls')}`).hidden = !selected;
  }
  loaders[tab.id]();
};

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    const next = tabs[(i + dir + tabs.length) % tabs.length];
    next.focus();
    selectTab(next);
  });
});

/* ---------- Dialog helpers ---------- */

const wireDialog = (dialog) => {
  dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
};

/**
 * One ⋮ button per row that opens an Edit / Delete menu. `name` labels it, e.g. "Actions for WEB201".
 * Pass onDelete = null to leave Delete out (your own account).
 */
const actionButtons = (name, onEdit, onDelete) =>
  h(
    'td',
    { class: 'c-table__actions' },
    actionMenu(`Actions for ${name}`, [
      { label: 'Edit', icon: 'edit', onSelect: onEdit },
      onDelete && { label: 'Delete', icon: 'trash', onSelect: onDelete, danger: true },
    ].filter(Boolean)),
  );

const emptyRow = (cols, text) => h('tr', {}, h('td', { colspan: cols, class: 'u-muted' }, text));

/* ---------- Overview ---------- */

const loadOverview = () =>
  loadReport({
    kpis: qs('[data-kpis]'),
    criteria: qs('[data-criteria]'),
    modules: qs('[data-report-modules]'),
    showLecturer: true,
  });

/* ---------- Modules ---------- */

const moduleRows = qs('[data-module-rows]');
const moduleDialog = qs('#module-dialog');
const moduleForm = qs('#module-form');
const moduleAlert = qs('[data-alert]', moduleForm);
wireDialog(moduleDialog);

const moduleTable = moduleRows.closest('.c-table-wrap');

/** Load one page of modules (default: the page already showing, e.g. after an edit). */
const loadModules = async (page = state.modulePage) => {
  render(moduleRows, emptyRow(6, 'Loading…'));
  try {
    const [{ modules, pagination }, { users: lecturers }] = await Promise.all([
      api.modules({ page }),
      // Every lecturer, for the "Assigned lecturer" dropdown (the API caps a page at 100).
      api.users({ role: 'lecturer', limit: 100 }),
    ]);
    // Deleting the last module on a page leaves it empty: step back one page.
    if (!modules.length && page > 1) return loadModules(page - 1);
    state.modulePage = pagination.page;
    state.modules = modules;
    state.lecturers = lecturers;
    render(
      pagerSlot(moduleTable),
      pager(pagination, (n) => loadModules(n).then(() => scrollToList(moduleTable)), 'Modules'),
    );
    render(
      moduleRows,
      modules.length
        ? modules.map((m) =>
            h(
              'tr',
              {},
              h('td', {}, h('strong', {}, m.code)),
              h('td', {}, m.title),
              h('td', {}, m.lecturer_name ?? h('span', { class: 'u-muted' }, 'Unassigned')),
              h('td', {}, m.semester ?? '–'),
              h('td', {}, h('span', { class: `c-chip ${m.is_open ? 'c-chip--success' : ''}` }, m.is_open ? 'Open' : 'Closed')),
              actionButtons(
                m.code,
                () => openModuleDialog(m),
                () => deleteModule(m),
              ),
            ),
          )
        : emptyRow(6, 'No modules yet. Add the first one.'),
    );
  } catch (err) {
    render(moduleRows, emptyRow(6, err.message));
  }
};

const openModuleDialog = (module = null) => {
  state.editingModule = module;
  moduleForm.reset();
  moduleAlert.hidden = true;
  qs('#module-title').textContent = module ? `Edit ${module.code}` : 'Add module';

  render(
    qs('#m-lecturer'),
    h('option', { value: '' }, 'Unassigned'),
    state.lecturers.map((l) => h('option', { value: l.id }, l.name)),
  );

  if (module) {
    moduleForm.elements.code.value = module.code;
    moduleForm.elements.title.value = module.title;
    moduleForm.elements.semester.value = module.semester ?? '';
    moduleForm.elements.lecturerId.value = module.lecturer_id ?? '';
    moduleForm.elements.isOpen.checked = module.is_open;
  }
  moduleDialog.showModal();
};

moduleForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  moduleAlert.hidden = true;
  const f = moduleForm.elements;
  const payload = {
    code: f.code.value.trim(),
    title: f.title.value.trim(),
    lecturerId: f.lecturerId.value ? Number(f.lecturerId.value) : null,
    isOpen: f.isOpen.checked,
  };
  if (f.semester.value.trim()) payload.semester = f.semester.value.trim();
  if (!payload.code || !payload.title) {
    showError(moduleAlert, { message: 'Code and title are required.' });
    return;
  }

  const editing = state.editingModule;
  try {
    await withBusy(qs('button[type=submit]', event.currentTarget), () =>
      editing ? api.updateModule(editing.id, payload) : api.createModule(payload),
    );
    moduleDialog.close();
    toast(editing ? 'Module updated' : 'Module created');
    loadModules();
  } catch (err) {
    showError(moduleAlert, err);
  }
});

const deleteModule = async (m) => {
  const ok = await confirmDialog({
    title: `Delete ${m.code}?`,
    message: `"${m.title}" and all of its feedback will be permanently deleted. This cannot be undone.`,
    confirmText: 'Delete module',
    tone: 'danger',
  });
  if (!ok) return;
  try {
    await api.deleteModule(m.id);
    toast('Module deleted');
    loadModules();
  } catch (err) {
    toast(err.message, { error: true });
  }
};

qs('[data-add-module]').addEventListener('click', () => openModuleDialog());

/* ---------- People ---------- */

const userRows = qs('[data-user-rows]');
const userDialog = qs('#user-dialog');
const userForm = qs('#user-form');
const userAlert = qs('[data-alert]', userForm);
const roleFilter = qs('#role-filter');
wireDialog(userDialog);

const roleChip = (role) =>
  h('span', { class: `c-chip ${{ admin: 'c-chip--info', lecturer: 'c-chip--success' }[role] ?? ''}` }, role);

const userTable = userRows.closest('.c-table-wrap');

/** Load one page of people for the selected role (default: the page already showing). */
const loadUsers = async (page = state.userPage) => {
  render(userRows, emptyRow(5, 'Loading…'));
  try {
    const { users, pagination } = await api.users({ role: roleFilter.value, page });
    if (!users.length && page > 1) return loadUsers(page - 1);
    state.userPage = pagination.page;
    state.users = users;
    render(
      pagerSlot(userTable),
      pager(pagination, (n) => loadUsers(n).then(() => scrollToList(userTable)), 'People'),
    );
    render(
      userRows,
      users.length
        ? users.map((u) =>
            h(
              'tr',
              {},
              h('td', {}, h('strong', {}, u.name), u.id === user.id ? h('span', { class: 'u-muted' }, ' (you)') : null),
              h('td', {}, u.email),
              h('td', {}, roleChip(u.role)),
              h('td', {}, formatDate(u.created_at)),
              actionButtons(
                u.name,
                () => openUserDialog(u),
                // You can't delete your own account (the API refuses too).
                u.id === user.id ? null : () => deleteUser(u),
              ),
            ),
          )
        : emptyRow(5, 'Nobody here yet.'),
    );
  } catch (err) {
    render(userRows, emptyRow(5, err.message));
  }
};

// A new filter starts again at page 1.
roleFilter.addEventListener('change', () => loadUsers(1));

const openUserDialog = (person = null) => {
  state.editingUser = person;
  userForm.reset();
  userAlert.hidden = true;
  qs('#user-title').textContent = person ? `Edit ${person.name}` : 'Add person';
  qs('[data-password-label]').textContent = person ? 'New password' : 'Password';
  qs('[data-password-hint]').textContent = person
    ? 'Leave empty to keep the current password.'
    : 'At least 8 characters. Share it with the person securely.';
  if (person) {
    userForm.elements.name.value = person.name;
    userForm.elements.email.value = person.email;
    userForm.elements.role.value = person.role;
  }
  // The API won't let you remove your own admin role, so don't offer it.
  const isSelf = person?.id === user.id;
  userForm.elements.role.disabled = isSelf;
  qs('#u-role-hint').hidden = !isSelf;
  userDialog.showModal();
};

userForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  userAlert.hidden = true;
  const f = userForm.elements;
  const editing = state.editingUser;
  const payload = { name: f.name.value.trim(), email: f.email.value.trim(), role: f.role.value };
  if (f.password.value) payload.password = f.password.value;

  if (!editing && !payload.password) {
    showError(userAlert, { message: 'Set an initial password for the new account.' });
    return;
  }
  try {
    const saved = await withBusy(qs('button[type=submit]', event.currentTarget), () =>
      editing ? api.updateUser(editing.id, payload) : api.createUser(payload),
    );
    // Edited your own account: refresh the stored session and the header too.
    if (editing?.id === user.id) showCurrentUser(saved.user);
    userDialog.close();
    toast(editing ? 'Account updated' : 'Account created');
    loadUsers();
  } catch (err) {
    showError(userAlert, err);
  }
});

const deleteUser = async (person) => {
  const warning =
    person.role === 'lecturer'
      ? 'Their modules will become unassigned.'
      : person.role === 'student'
        ? 'Their feedback will be deleted too.'
        : '';
  const ok = await confirmDialog({
    title: `Delete ${person.name}'s account?`,
    message: `${warning} This cannot be undone.`.trim(),
    confirmText: 'Delete account',
    tone: 'danger',
  });
  if (!ok) return;
  try {
    await api.deleteUser(person.id);
    toast('Account deleted');
    loadUsers();
  } catch (err) {
    toast(err.message, { error: true });
  }
};

qs('[data-add-user]').addEventListener('click', () => openUserDialog());

/* ---------- Current user (header + greeting) ---------- */

/** Show who is signed in; after a self-edit, also save the new details in the session. */
function showCurrentUser(updated) {
  if (updated !== user) {
    Object.assign(user, updated);
    updateStoredUser(user);
  }
  mountHeaderUser(user);
  qs('[data-greeting]').textContent = `${greeting()}, ${user.name.split(' ')[0]}`;
}

/* ---------- Boot ---------- */

if (user) {
  watchHeaderScroll();
  showCurrentUser(user);
  loadOverview();
}
