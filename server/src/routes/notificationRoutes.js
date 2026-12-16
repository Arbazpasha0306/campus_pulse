import { Hono } from 'hono';
import * as notificationController from '../controllers/notificationController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = new Hono();

router.use('*', authenticate());

router.get('/', notificationController.listNotifications);
router.get('/preferences', notificationController.getPreferences);
router.put('/preferences', notificationController.updatePreferences);
router.get('/vapid-public-key', notificationController.getVapidPublicKey);
router.post('/push-subscribe', notificationController.pushSubscribe);
router.delete('/push-subscribe', notificationController.pushUnsubscribe);
router.post('/test', notificationController.sendTestNotification);

router.patch('/read-all', notificationController.markAllNotificationsRead);
router.patch('/:id/read', notificationController.markNotificationRead);
router.delete('/:id', notificationController.deleteNotification);

router.post(
  '/broadcast',
  requireRole(ROLES.FACULTY, ROLES.PLACEMENT_OFFICER, ROLES.SUPER_ADMIN),
  notificationController.broadcastNotification
);

export default router;
