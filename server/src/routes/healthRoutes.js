import { Hono } from 'hono';
import { getHealth } from '../controllers/healthController.js';

const router = new Hono();

router.get('/', getHealth);

export default router;
