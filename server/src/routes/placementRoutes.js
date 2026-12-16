import { Hono } from 'hono';
import * as placementController from '../controllers/placementController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = new Hono();

const OFFICER_ROLES = [ROLES.PLACEMENT_OFFICER, ROLES.SUPER_ADMIN];

router.use('*', authenticate());

router.get('/', placementController.listDrives);
router.get('/my-applications', placementController.listMyApplications);
router.get('/:id', placementController.getDrive);

router.post('/', requireRole(...OFFICER_ROLES), placementController.createDrive);
router.patch('/:id', requireRole(...OFFICER_ROLES), placementController.updateDrive);
router.put('/:id', requireRole(...OFFICER_ROLES), placementController.updateDrive);
router.delete('/:id', requireRole(...OFFICER_ROLES), placementController.deleteDrive);

router.post('/:id/apply', requireRole(ROLES.STUDENT), placementController.applyToDrive);

router.get('/:id/applicants', requireRole(...OFFICER_ROLES), placementController.listDriveApplicants);
router.patch(
  '/:id/applicants/stages',
  requireRole(...OFFICER_ROLES),
  placementController.bulkUpdateApplicationStages
);
router.get(
  '/:id/applicants/export',
  requireRole(...OFFICER_ROLES),
  placementController.exportApplicantsCsv
);

export default router;
