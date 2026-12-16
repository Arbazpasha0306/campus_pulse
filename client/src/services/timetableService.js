import api from './api';

export const timetableService = {
  getWeeklyTimetable: (params = {}) =>
    api.get('/timetable', { params }).then((r) => r.data.data),
  listChanges: (params = {}) =>
    api.get('/timetable/changes', { params }).then((r) => r.data.data.changes || []),
  createSlot: (payload) =>
    api.post('/timetable/slots', payload).then((r) => r.data.data.slot),
  updateSlot: (id, payload) =>
    api.patch(`/timetable/slots/${id}`, payload).then((r) => r.data.data.slot),
  applySlotChange: (id, payload) =>
    api.post(`/timetable/slots/${id}/change`, payload).then((r) => r.data.data),
  restoreSlot: (id) =>
    api.post(`/timetable/slots/${id}/restore`).then((r) => r.data.data),
  deleteSlot: (id) =>
    api.delete(`/timetable/slots/${id}`).then((r) => r.data.data),
  listCalendar: (params = {}) =>
    api.get('/timetable/calendar', { params }).then((r) => r.data.data.events || []),
  createCalendarEvent: (payload) =>
    api.post('/timetable/calendar', payload).then((r) => r.data.data.event),
  deleteCalendarEvent: (id) =>
    api.delete(`/timetable/calendar/${id}`).then((r) => r.data.data),
  exportIcs: async (params = {}, fallbackName = 'campuspulse-timetable.ics') => {
    const response = await api.get('/timetable/export.ics', {
      params,
      responseType: 'blob',
    });
    const disposition = response.headers['content-disposition'] || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match?.[1] || fallbackName;

    const blobUrl = window.URL.createObjectURL(
      new Blob([response.data], { type: 'text/calendar;charset=utf-8;' })
    );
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

export default timetableService;
