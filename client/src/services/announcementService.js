import { announcementsApi } from './api';

export const announcementService = {
  list: (params) => announcementsApi.list(params),
  get: (id) => announcementsApi.get(id),
  create: (payload) => announcementsApi.create(payload),
  update: (id, payload) => announcementsApi.update(id, payload),
  remove: (id) => announcementsApi.remove(id),
  markAsRead: (id) => announcementsApi.markAsRead(id),
};

export default announcementService;
