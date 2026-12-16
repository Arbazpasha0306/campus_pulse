import api from './api';

export const assistantService = {
  listDocuments: (params = {}) =>
    api.get('/assistant/documents', { params }).then((r) => r.data.data.documents || []),
  ingestDocument: (payload) =>
    api.post('/assistant/documents', payload).then((r) => r.data.data.document),
  updateDocumentStatus: (id, status) =>
    api.patch(`/assistant/documents/${id}/status`, { status }).then((r) => r.data.data.document),
  deleteDocument: (id) =>
    api.delete(`/assistant/documents/${id}`).then((r) => r.data.data),
  ask: (payload) =>
    api.post('/assistant/ask', payload).then((r) => r.data.data),
  getSuggestedQuestions: () =>
    api.get('/assistant/suggested-questions').then((r) => r.data.data.suggestions || []),
};

export default assistantService;
