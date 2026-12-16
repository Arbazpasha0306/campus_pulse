import { Hono } from 'hono';
import * as authController from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';

const router = new Hono();

router.post(
  '/register',
  rateLimit({ keyPrefix: 'auth_register', maxRequests: 15, windowSeconds: 900, keyBy: 'ip' }),
  authController.register
);
router.post(
  '/login',
  rateLimit({ keyPrefix: 'auth_login', maxRequests: 15, windowSeconds: 900, keyBy: 'ip' }),
  authController.login
);
router.post('/refresh', authController.refresh);
router.post('/logout', authenticate(), authController.logout);
router.get('/me', authenticate(), authController.me);
router.get('/demo-accounts', authController.getDemoAccounts);

export default router;
