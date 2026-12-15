const TOKEN_KEY = 'lectern.token';
const USER_KEY = 'lectern.user';

export const HOME_BY_ROLE = {
  student: '/student.html',
  lecturer: '/lecturer.html',
  admin: '/admin.html',
};

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
};

export const saveSession = ({ token, user }) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

/** Replace the stored user (e.g. after editing your own name or email); the token stays valid. */
export const updateStoredUser = (user) => {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export const logout = () => {
  clearSession();
  window.location.assign('/login.html');
};

/**
 * Page guard. Sends visitors who are not logged in to the login page,
 * and users with the wrong role to their own dashboard.
 * (The API enforces the same rules; this is just for a smooth UX.)
 */
export const requireRole = (...roles) => {
  const user = getUser();
  if (!getToken() || !user) {
    const next = encodeURIComponent(window.location.pathname);
    window.location.replace(`/login.html?next=${next}`);
    return null;
  }
  if (!roles.includes(user.role)) {
    window.location.replace(HOME_BY_ROLE[user.role] ?? '/');
    return null;
  }
  return user;
};
