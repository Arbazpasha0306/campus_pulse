import api from './api';

export const placementService = {
  listDrives: (params = {}) => api.get('/placements', { params }).then((r) => r.data),
  getMyApplications: () =>
    api.get('/placements/my-applications').then((r) => r.data.data.applications || []),
  getDrive: (id) => api.get(`/placements/${id}`).then((r) => r.data.data.drive),
  createDrive: (payload) => api.post('/placements', payload).then((r) => r.data.data.drive),
  updateDrive: (id, payload) =>
    api.patch(`/placements/${id}`, payload).then((r) => r.data.data.drive),
  deleteDrive: (id, mode = 'delete') =>
    api
      .delete(`/placements/${id}`, { params: mode === 'close' ? { mode: 'close' } : undefined })
      .then((r) => r.data.data),
  applyToDrive: (id, payload = {}) =>
    api.post(`/placements/${id}/apply`, payload).then((r) => r.data.data),
  listApplicants: (id, params = {}) =>
    api.get(`/placements/${id}/applicants`, { params }).then((r) => r.data.data),
  bulkUpdateStages: (id, payload) =>
    api.patch(`/placements/${id}/applicants/stages`, payload).then((r) => r.data.data),
  exportApplicantsCsv: async (id, params = {}, fallbackName = 'placement-applicants.csv') => {
    const response = await api.get(`/placements/${id}/applicants/export`, {
      params,
      responseType: 'blob',
    });
    const disposition = response.headers['content-disposition'] || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match?.[1] || fallbackName;

    const blobUrl = window.URL.createObjectURL(
      new Blob([response.data], { type: 'text/csv;charset=utf-8;' })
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

export default placementService;
