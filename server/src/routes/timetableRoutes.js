import { Hono } from 'hono';
import * as timetableController from '../controllers/timetableController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = new Hono();

const STAFF_ROLES = [ROLES.FACULTY, ROLES.SUPER_ADMIN];

router.use('*', authenticate());

router.get('/', timetableController.getWeeklyTimetable);
router.get('/changes', timetableController.listRecentChanges);
router.get('/export.ics', timetableController.exportIcs);

router.post('/slots', requireRole(...STAFF_ROLES), timetableController.createSlot);
router.patch('/slots/:id', requireRole(...STAFF_ROLES), timetableController.updateSlot);
router.post('/slots/:id/change', requireRole(...STAFF_ROLES), timetableController.applySlotChange);
router.post('/slots/:id/restore', requireRole(...STAFF_ROLES), timetableController.restoreSlot);
router.delete('/slots/:id', requireRole(...STAFF_ROLES), timetableController.deleteSlot);

router.get('/calendar', timetableController.listCalendarEvents);
router.post('/calendar', requireRole(...STAFF_ROLES), timetableController.createCalendarEvent);
router.delete('/calendar/:id', requireRole(...STAFF_ROLES), timetableController.deleteCalendarEvent);

export default router;
