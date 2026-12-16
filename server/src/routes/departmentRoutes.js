import { Hono } from 'hono';
import * as departmentController from '../controllers/departmentController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = new Hono();

router.get('/', departmentController.listDepartments);
router.get('/:id', departmentController.getDepartment);
router.post('/', authenticate(), requireRole(ROLES.SUPER_ADMIN), departmentController.createDepartment);
router.put('/:id', authenticate(), requireRole(ROLES.SUPER_ADMIN), departmentController.updateDepartment);
router.delete('/:id', authenticate(), requireRole(ROLES.SUPER_ADMIN), departmentController.deleteDepartment);

export default router;
