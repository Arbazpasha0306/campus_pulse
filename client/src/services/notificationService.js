import api from './api';

export const notificationService = {
  list: (params = {}) => api.get('/notifications', { params }).then((r) => r.data.data),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllAsRead: () => api.patch('/notifications/read-all').then((r) => r.data.data),
  remove: (id) => api.delete(`/notifications/${id}`).then((r) => r.data.data),
  getPreferences: () => api.get('/notifications/preferences').then((r) => r.data.data),
  updatePreferences: (payload) => api.put('/notifications/preferences', payload).then((r) => r.data.data),
  getVapidPublicKey: () => api.get('/notifications/vapid-public-key').then((r) => r.data.data),
  pushSubscribe: (subscription) => api.post('/notifications/push-subscribe', subscription).then((r) => r.data.data),
  pushUnsubscribe: (endpoint) => api.delete('/notifications/push-subscribe', { data: { endpoint } }).then((r) => r.data.data),
  sendTest: () => api.post('/notifications/test').then((r) => r.data.data),
};

export default notificationService;
