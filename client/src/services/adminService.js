import api from './api';

export const adminService = {
  parseNotice: (payload) =>
    api.post('/admin/parse-notice', payload).then((r) => r.data.data),
  getAnalytics: (params = {}) =>
    api.get('/admin/analytics', { params }).then((r) => r.data.data),
  listAuditLogs: (params = {}) =>
    api.get('/admin/audit-logs', { params }).then((r) => r.data),
  listUsers: (params = {}) =>
    api.get('/admin/users', { params }).then((r) => r.data),
  createUser: (payload) =>
    api.post('/admin/users', payload).then((r) => r.data.data),
  updateUser: (id, payload) =>
    api.patch(`/admin/users/${id}`, payload).then((r) => r.data.data),
  updateUserRole: (id, role) =>
    api.patch(`/admin/users/${id}/role`, { role }).then((r) => r.data.data),
  deleteUser: (id) =>
    api.delete(`/admin/users/${id}`).then((r) => r.data.data),
};

export default adminService;
