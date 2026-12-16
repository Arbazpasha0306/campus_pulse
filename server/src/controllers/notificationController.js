import { created, ok, parsePagination } from '../utils/response.js';
import { validateBroadcastNotificationInput } from '../validators/schemas.js';
import {
  validateNotificationPreferencesInput,
  validatePushSubscriptionInput,
} from '../validators/notificationValidator.js';
import * as notificationService from '../services/notificationService.js';
import { logAudit } from '../services/auditService.js';

export async function listNotifications(c) {
  const user = c.get('user');
  const query = c.req.query();
  const { page, limit } = parsePagination(query, 20, 100);
  const unreadOnly =
    query.unreadOnly === 'true' ||
    query.unreadOnly === '1' ||
    query.unread_only === 'true' ||
    query.unread_only === '1';

  const result = await notificationService.listUserNotifications(c.env.DB, user.id, {
    unreadOnly,
    type: query.type || '',
    page,
    limit,
  });

  return ok(
    c,
    {
      items: result.items,
      notifications: result.items,
      unreadCount: result.unreadCount,
      pagination: result.pagination,
    },
    null,
    {
      ...result.pagination,
      unreadCount: result.unreadCount,
    }
  );
}

export async function markNotificationRead(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const updated = await notificationService.markNotificationRead(c.env.DB, user.id, id);
  return ok(c, updated, 'Notification marked as read');
}

export async function markAllNotificationsRead(c) {
  const user = c.get('user');
  const result = await notificationService.markAllNotificationsRead(c.env.DB, user.id);
  return ok(c, result, 'All notifications marked as read');
}

export async function deleteNotification(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const result = await notificationService.deleteUserNotification(c.env.DB, user.id, id);
  return ok(c, result, 'Notification deleted');
}

export async function getPreferences(c) {
  const user = c.get('user');
  const preferences = await notificationService.getPreferences(c.env.DB, user.id);
  return ok(c, { preferences });
}

export async function updatePreferences(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateNotificationPreferencesInput(body);
  const preferences = await notificationService.updatePreferences(c.env.DB, user.id, input);
  return ok(c, { preferences }, 'Notification preferences updated');
}

export async function getVapidPublicKey(c) {
  const publicKey = c.env.VAPID_PUBLIC_KEY || null;
  return ok(c, {
    configured: Boolean(publicKey && c.env.VAPID_PRIVATE_KEY),
    publicKey,
  });
}

export async function pushSubscribe(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validatePushSubscriptionInput(body);
  const userAgent = c.req.header('User-Agent') || '';
  const result = await notificationService.savePushSubscription(
    c.env.DB,
    user.id,
    input,
    userAgent
  );
  return created(c, result, 'Push subscription saved');
}

export async function pushUnsubscribe(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : null;
  const result = await notificationService.removePushSubscription(c.env.DB, user.id, endpoint);
  return ok(c, result, 'Push subscription removed');
}

export async function sendTestNotification(c) {
  const user = c.get('user');
  const result = await notificationService.dispatchNotifications(c.env, {
    type: 'system',
    channel: 'mandatory',
    priority: 'normal',
    title: 'CampusPulse Test Notification',
    body: `Hello ${user.full_name}! Your in-app and browser alert pipeline is active.`,
    linkUrl: '/settings/notifications',
    targetUserIds: [user.id],
    referenceType: 'system',
    referenceId: 'test',
  });

  return created(c, result, 'Test notification delivered');
}

export async function broadcastNotification(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateBroadcastNotificationInput(body);

  const result = await notificationService.dispatchNotifications(c.env, {
    title: input.title,
    body: input.message,
    type: input.type,
    channel: input.priority === 'urgent' ? 'mandatory' : 'general',
    priority: input.priority,
    linkUrl: '/notifications',
    targetFilter: {
      isCampusWide: !input.departmentId,
      departmentIds: input.departmentId ? [input.departmentId] : [],
      roles: input.targetRole ? [input.targetRole] : [],
    },
  });

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'NOTIFICATION_BROADCAST',
    targetType: 'notification',
    details: `Broadcast "${input.title}" to ${result.inAppCount} recipient(s)`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(
    c,
    { sentCount: result.inAppCount, pushResult: result.pushResult },
    `Notification sent to ${result.inAppCount} user(s)`
  );
}
