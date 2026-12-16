import { Hono } from 'hono';
import * as announcementController from '../controllers/announcementController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = new Hono();

const PUBLISH_ROLES = [
  ROLES.FACULTY,
  ROLES.CLUB_LEAD,
  ROLES.PLACEMENT_OFFICER,
  ROLES.SUPER_ADMIN,
];

router.use('*', authenticate());
router.get('/', announcementController.listAnnouncements);
router.get('/:id', announcementController.getAnnouncement);
router.post('/', requireRole(...PUBLISH_ROLES), announcementController.createAnnouncement);
router.patch('/:id', requireRole(...PUBLISH_ROLES), announcementController.updateAnnouncement);
router.put('/:id', requireRole(...PUBLISH_ROLES), announcementController.updateAnnouncement);
router.delete('/:id', requireRole(...PUBLISH_ROLES), announcementController.deleteAnnouncement);
router.post('/:id/read', announcementController.markAsRead);

export default router;
