import { Hono } from 'hono';
import * as fileController from '../controllers/fileController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';

const router = new Hono();

router.post(
  '/upload',
  authenticate(),
  rateLimit({ keyPrefix: 'file_upload', maxRequests: 30, windowSeconds: 300 }),
  fileController.uploadFile
);
router.get('/:id', optionalAuth({ allowQueryToken: true }), fileController.getFile);
router.delete('/:id', authenticate(), fileController.deleteFile);

export default router;
