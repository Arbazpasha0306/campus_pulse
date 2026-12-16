import { Hono } from 'hono';
import * as adminController from '../controllers/adminController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';

const router = new Hono();

const PARSER_ROLES = [
  ROLES.FACULTY,
  ROLES.CLUB_LEAD,
  ROLES.PLACEMENT_OFFICER,
  ROLES.SUPER_ADMIN,
];
const ANALYTICS_ROLES = [ROLES.FACULTY, ROLES.PLACEMENT_OFFICER, ROLES.SUPER_ADMIN];

router.use('*', authenticate());

router.post(
  '/parse-notice',
  requireRole(...PARSER_ROLES),
  rateLimit({ keyPrefix: 'ai_parse', maxRequests: 25, windowSeconds: 900, keyBy: 'user' }),
  adminController.parseNotice
);
router.get('/analytics', requireRole(...ANALYTICS_ROLES), adminController.getAnalytics);
router.get('/audit-logs', requireRole(...ANALYTICS_ROLES), adminController.listAuditLogs);

router.get('/dashboard', requireRole(ROLES.SUPER_ADMIN), adminController.getDashboard);
router.get('/users', requireRole(ROLES.SUPER_ADMIN), adminController.listUsers);
router.post('/users', requireRole(ROLES.SUPER_ADMIN), adminController.createUser);
router.patch('/users/:id', requireRole(ROLES.SUPER_ADMIN), adminController.updateUser);
router.patch('/users/:id/role', requireRole(ROLES.SUPER_ADMIN), adminController.updateUserRole);
router.delete('/users/:id', requireRole(ROLES.SUPER_ADMIN), adminController.deleteUser);

export default router;
