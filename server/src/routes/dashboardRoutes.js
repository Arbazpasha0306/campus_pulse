import { Hono } from 'hono';
import * as dashboardController from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

const router = new Hono();

router.use('*', authenticate());
router.get('/summary', dashboardController.getSummary);

export default router;
