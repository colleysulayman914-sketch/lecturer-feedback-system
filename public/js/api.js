import { API_BASE } from './config.js';
import { getToken, clearSession } from './session.js';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/**
 * Thin wrapper around fetch: adds the JSON headers and auth token,
 * parses the response and throws ApiError for non-2xx answers.
 */
export const request = async (path, { method = 'GET', body } = {}) => {
  const headers = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    // Expired or invalid session: send the user back to log in.
    if (res.status === 401 && token) {
      clearSession();
      window.location.assign(`/login.html?expired=1`);
    }
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.details);
  }
  return data;
};

/** { page: 2, role: '' } → "?page=2" (empty values are left out). */
const toQuery = (params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v != null && v !== ''),
  ).toString();
  return qs ? `?${qs}` : '';
};

export const api = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (details) => request('/auth/register', { method: 'POST', body: details }),
  me: () => request('/auth/me'),

  modules: (params) => request(`/modules${toQuery(params)}`),
  createModule: (data) => request('/modules', { method: 'POST', body: data }),
  updateModule: (id, data) => request(`/modules/${id}`, { method: 'PUT', body: data }),
  deleteModule: (id) => request(`/modules/${id}`, { method: 'DELETE' }),

  myFeedback: () => request('/feedback/mine'),
  createFeedback: (data) => request('/feedback', { method: 'POST', body: data }),
  updateFeedback: (id, data) => request(`/feedback/${id}`, { method: 'PUT', body: data }),
  deleteFeedback: (id) => request(`/feedback/${id}`, { method: 'DELETE' }),

  summary: (params) => request(`/reports/summary${toQuery(params)}`),
  moduleReport: (id, params) => request(`/reports/modules/${id}${toQuery(params)}`),
  moduleComments: (id, params) => request(`/reports/modules/${id}/comments${toQuery(params)}`),

  users: (params) => request(`/users${toQuery(params)}`),
  createUser: (data) => request('/users', { method: 'POST', body: data }),
  updateUser: (id, data) => request(`/users/${id}`, { method: 'PUT', body: data }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),
};
