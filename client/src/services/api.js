import axios from 'axios';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  'http://127.0.0.1:8787'
).replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'campuspulse_tokens';

export function getStoredTokens() {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens) {
  if (!tokens) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return;
  }
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const tokens = getStoredTokens();
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      !originalRequest?._retry &&
      !originalRequest?.url?.includes('/auth/login') &&
      !originalRequest?.url?.includes('/auth/refresh')
    ) {
      const tokens = getStoredTokens();
      if (!tokens?.refreshToken) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_BASE_URL}/api/auth/refresh`, {
              refreshToken: tokens.refreshToken,
            })
            .then((res) => {
              const nextTokens = res.data?.data;
              if (nextTokens?.accessToken) {
                setStoredTokens({
                  accessToken: nextTokens.accessToken,
                  refreshToken: nextTokens.refreshToken,
                });
                return nextTokens.accessToken;
              }
              throw new Error('Invalid refresh response');
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const newAccessToken = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        setStoredTokens(null);
        window.dispatchEvent(new CustomEvent('campuspulse:unauthorized'));
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export async function checkHealth() {
  const startedAt = performance.now();
  const response = await api.get('/health');
  const latencyMs = Math.round(performance.now() - startedAt);
  return {
    ...(response.data?.data || {}),
    latencyMs,
  };
}

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  getDemoAccounts: () => api.get('/auth/demo-accounts').then((r) => r.data.data),
};

export const usersApi = {
  getProfile: () => api.get('/users/me').then((r) => r.data.data),
  updateMe: (payload) => api.patch('/users/me', payload).then((r) => r.data.data),
  updateProfile: (payload) => api.patch('/users/me', payload).then((r) => r.data.data),
  changePassword: (payload) => api.put('/users/password', payload).then((r) => r.data.data),
  getPreferences: () => api.get('/users/preferences').then((r) => r.data.data),
  updatePreferences: (payload) => api.put('/users/preferences', payload).then((r) => r.data.data),
};

export const adminApi = {
  getDashboard: () => api.get('/admin/dashboard').then((r) => r.data.data),
  listUsers: (params) => api.get('/admin/users', { params }).then((r) => r.data),
  createUser: (payload) => api.post('/admin/users', payload).then((r) => r.data.data),
  updateUser: (id, payload) => api.patch(`/admin/users/${id}`, payload).then((r) => r.data.data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`).then((r) => r.data.data),
  listAuditLogs: (params) => api.get('/admin/audit-logs', { params }).then((r) => r.data),
};

export const departmentsApi = {
  list: () => api.get('/departments').then((r) => r.data.data),
  get: (id) => api.get(`/departments/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/departments', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/departments/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/departments/${id}`).then((r) => r.data.data),
};

export const announcementsApi = {
  list: (params) => api.get('/announcements', { params }).then((r) => r.data),
  get: (id) => api.get(`/announcements/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/announcements', payload).then((r) => r.data.data),
  update: (id, payload) => api.patch(`/announcements/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/announcements/${id}`).then((r) => r.data.data),
  markAsRead: (id) => api.post(`/announcements/${id}/read`).then((r) => r.data.data),
};

export const dashboardApi = {
  getSummary: () => api.get('/dashboard/summary').then((r) => r.data.data),
};

export const eventsApi = {
  list: (params) => api.get('/events', { params }).then((r) => r.data),
  get: (id) => api.get(`/events/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/events', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/events/${id}`, payload).then((r) => r.data.data),
  remove: (id) => api.delete(`/events/${id}`).then((r) => r.data.data),
  register: (id, payload = {}) => api.post(`/events/${id}/register`, payload).then((r) => r.data.data),
  cancelRegistration: (id) => api.delete(`/events/${id}/register`).then((r) => r.data.data),
  listRegistrations: (id) => api.get(`/events/${id}/registrations`).then((r) => r.data.data),
};

export const notificationsApi = {
  list: (params) => api.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllRead: () => api.patch('/notifications/read-all').then((r) => r.data.data),
  remove: (id) => api.delete(`/notifications/${id}`).then((r) => r.data.data),
  broadcast: (payload) => api.post('/notifications/broadcast', payload).then((r) => r.data.data),
};

export const filesApi = {
  upload: (file, category = 'attachment', isPublic = false) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);
    formData.append('is_public', isPublic ? '1' : '0');
    return api
      .post('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data);
  },
  remove: (id) => api.delete(`/files/${id}`).then((r) => r.data.data),
  getUrl: (id, { download = false } = {}) => {
    if (!id) return null;
    const tokens = getStoredTokens();
    const params = new URLSearchParams();
    if (download) params.set('download', '1');
    if (tokens?.accessToken) params.set('token', tokens.accessToken);
    const qs = params.toString();
    return `${API_BASE_URL}/api/files/${id}${qs ? `?${qs}` : ''}`;
  },
};

export default api;
