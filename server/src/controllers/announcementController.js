import { created, ok, parsePagination } from '../utils/response.js';
import { validateAnnouncementPayload } from '../validators/announcementValidator.js';
import * as announcementService from '../services/announcementService.js';
import { logAudit } from '../services/auditService.js';

export async function listAnnouncements(c) {
  const user = c.get('user');
  const query = c.req.query();
  const { page, limit } = parsePagination(query);

  const result = await announcementService.listAnnouncements(c.env.DB, user, {
    scope: query.scope || (user.role === 'student' ? 'for_me' : 'all'),
    channel: query.channel || 'all',
    departmentId: query.departmentId || query.department_id || '',
    category: query.category || '',
    priority: query.priority || '',
    pinnedOnly: query.pinnedOnly || query.pinned || false,
    search: query.search || '',
    status: query.status || '',
    page,
    limit,
  });

  return ok(c, { announcements: result.announcements }, null, result.meta);
}

export async function getAnnouncement(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const announcement = await announcementService.getAnnouncementById(c.env.DB, user, id);
  return ok(c, { announcement });
}

export async function createAnnouncement(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateAnnouncementPayload(body, { partial: false });

  let executionCtx = null;
  try {
    executionCtx = c.executionCtx;
  } catch {
    executionCtx = null;
  }

  const announcement = await announcementService.createAnnouncement(c.env, user, {
    ...input,
    executionCtx,
  });

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'ANNOUNCEMENT_CREATE',
    targetType: 'announcement',
    targetId: announcement.id,
    details: `${announcement.channel}/${announcement.priority}: ${announcement.title}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { announcement }, 'Announcement published successfully');
}

export async function updateAnnouncement(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateAnnouncementPayload(body, { partial: true });

  const announcement = await announcementService.updateAnnouncement(c.env.DB, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'ANNOUNCEMENT_UPDATE',
    targetType: 'announcement',
    targetId: id,
    details: announcement.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { announcement }, 'Announcement updated successfully');
}

export async function deleteAnnouncement(c) {
  const user = c.get('user');
  const id = c.req.param('id');

  const deletedItem = await announcementService.deleteAnnouncement(c.env.DB, user, id);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'ANNOUNCEMENT_DELETE',
    targetType: 'announcement',
    targetId: id,
    details: deletedItem.title,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { deleted: true }, 'Announcement deleted successfully');
}

export async function markAsRead(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const result = await announcementService.markAnnouncementRead(c.env.DB, user.id, id);
  return ok(c, result, 'Announcement marked as read');
}
