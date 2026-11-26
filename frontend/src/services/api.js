import axios from 'axios';

// Same-origin in dev (Vite proxies /api to the Express server), so the httpOnly cookie just works.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 20000,
});

/** Turns an axios error into { status, message, fieldErrors } for forms and toasts. */
export function parseError(err) {
  const status = err?.response?.status;
  const data = err?.response?.data;
  let message = data?.message;
  if (!message) {
    if (err?.code === 'ECONNABORTED') message = 'The server took too long to respond. Please try again.';
    else if (!err?.response) message = 'Cannot reach the server. Check your connection and try again.';
    else message = 'Something went wrong. Please try again.';
  }
  const fieldErrors = {};
  (data?.errors || []).forEach((e) => { if (e.field && !fieldErrors[e.field]) fieldErrors[e.field] = e.message; });
  return { status, message, fieldErrors };
}

export const authApi = {
  me: () => api.get('/auth/me'),
  login: (body) => api.post('/auth/login', body),
  register: (body) => api.post('/auth/register', body),
  logout: () => api.post('/auth/logout'),
  forgotPassword: (body) => api.post('/auth/forgot-password', body),
  resetPassword: (token, body) => api.put(`/auth/reset-password/${token}`, body),
};

export const propertyApi = {
  list: (params) => api.get('/properties', { params }),
  filters: () => api.get('/properties/filters'),
  get: (id) => api.get(`/properties/${id}`),
  availability: (id, date) => api.get(`/properties/${id}/availability`, { params: { date } }),
};

export const viewingApi = {
  create: (body) => api.post('/viewings', body),
};

export const inquiryApi = {
  create: (body) => api.post('/inquiries', body),
};

export const userApi = {
  addFavorite: (id) => api.post(`/users/favorites/${id}`),
  removeFavorite: (id) => api.delete(`/users/favorites/${id}`),
};

export default api;
