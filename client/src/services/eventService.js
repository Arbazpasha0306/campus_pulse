import api from './api';

export const eventService = {
  list: (params = {}) => api.get('/events', { params }).then((r) => r.data),
  getMyRegistrations: () => api.get('/events/my-registrations').then((r) => r.data.data.registrations || []),
  get: (id) => api.get(`/events/${id}`).then((r) => r.data.data.event),
  create: (payload) => api.post('/events', payload).then((r) => r.data.data.event),
  update: (id, payload) => api.patch(`/events/${id}`, payload).then((r) => r.data.data.event),
  remove: (id) => api.delete(`/events/${id}`).then((r) => r.data.data),
  register: (id, payload = {}) => api.post(`/events/${id}/register`, payload).then((r) => r.data.data),
  cancelRegistration: (id) => api.delete(`/events/${id}/register`).then((r) => r.data.data),
  listAttendees: (id) => api.get(`/events/${id}/attendees`).then((r) => r.data.data),
  checkIn: (id, payload) => api.post(`/events/${id}/checkin`, payload).then((r) => r.data.data),
  exportCsv: async (id, fallbackName = 'attendees.csv') => {
    const response = await api.get(`/events/${id}/attendees/export`, {
      responseType: 'blob',
    });
    const disposition = response.headers['content-disposition'] || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match?.[1] || fallbackName;

    const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
    return filename;
  },
};

export default eventService;
