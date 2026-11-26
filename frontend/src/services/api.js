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
  create: (body) => api.post('/properties', body),
  update: (id, body) => api.put(`/properties/${id}`, body),
  remove: (id) => api.delete(`/properties/${id}`),
};

export const viewingApi = {
  create: (body) => api.post('/viewings', body),
  list: (params) => api.get('/viewings', { params }),
  setStatus: (id, status, note) => api.put(`/viewings/${id}/status`, { status, ...(note ? { note } : {}) }),
  cancel: (id, reason) => api.put(`/viewings/${id}/cancel`, reason ? { reason } : {}),
  get: (id) => api.get(`/viewings/${id}`),
  pay: (id, phone) => api.post(`/viewings/${id}/pay`, { phone }),
};

export const inquiryApi = {
  create: (body) => api.post('/inquiries', body),
  list: (params) => api.get('/inquiries', { params }),
  setStatus: (id, status) => api.put(`/inquiries/${id}/status`, { status }),
  remove: (id) => api.delete(`/inquiries/${id}`),
};

export const userApi = {
  favorites: () => api.get('/users/favorites'),
  addFavorite: (id) => api.post(`/users/favorites/${id}`),
  removeFavorite: (id) => api.delete(`/users/favorites/${id}`),
  updateProfile: (body) => api.put('/users/me', body),
  changePassword: (body) => api.put('/users/me/password', body),
};

export const adminApi = {
  stats: () => api.get('/admin/stats'),
  users: (params) => api.get('/admin/users', { params }),
  setRole: (id, role) => api.put(`/admin/users/${id}/role`, { role }),
  removeUser: (id) => api.delete(`/admin/users/${id}`),
};

/* Reports are downloaded as a blob so the auth cookie is sent and errors can be shown. */
export async function downloadReport(entity, format, params = {}) {
  const res = await api.get(`/reports/${entity}`, { params: { format, ...params }, responseType: 'blob' });
  const cd = res.headers['content-disposition'] || '';
  const name = /filename="?([^";]+)"?/.exec(cd)?.[1] || `${entity}-report.${format}`;
  const url = URL.createObjectURL(res.data);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}

export default api;
