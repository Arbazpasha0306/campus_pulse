import { Hono } from 'hono';
import * as assistantController from '../controllers/assistantController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';

const router = new Hono();

const STAFF_ROLES = [ROLES.FACULTY, ROLES.SUPER_ADMIN];

router.use('*', authenticate());

router.get('/documents', assistantController.listDocuments);
router.post('/documents', requireRole(...STAFF_ROLES), assistantController.ingestDocument);
router.patch(
  '/documents/:id/status',
  requireRole(...STAFF_ROLES),
  assistantController.updateDocumentStatus
);
router.delete(
  '/documents/:id',
  requireRole(...STAFF_ROLES),
  assistantController.deleteDocument
);

router.post(
  '/ask',
  rateLimit({ keyPrefix: 'ai_ask', maxRequests: 25, windowSeconds: 900, keyBy: 'user' }),
  assistantController.askAssistant
);
router.get('/suggested-questions', assistantController.getSuggestedQuestions);

export default router;
