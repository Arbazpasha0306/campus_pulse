import { Hono } from 'hono';
import * as userController from '../controllers/userController.js';
import { authenticate } from '../middleware/auth.js';

const router = new Hono();

router.use('*', authenticate());
router.get('/me', userController.getProfile);
router.patch('/me', userController.updateProfile);
router.get('/profile', userController.getProfile);
router.put('/profile', userController.updateProfile);
router.put('/password', userController.changePassword);
router.get('/preferences', userController.getPreferences);
router.put('/preferences', userController.updatePreferences);

export default router;
