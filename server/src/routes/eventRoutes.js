import { Hono } from 'hono';
import * as eventController from '../controllers/eventController.js';
import { ROLES } from '../config/constants.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = new Hono();

const ORGANIZER_ROLES = [ROLES.CLUB_LEAD, ROLES.FACULTY, ROLES.SUPER_ADMIN];

router.use('*', authenticate());

router.get('/', eventController.listEvents);
router.get('/my-registrations', eventController.listMyRegistrations);
router.get('/:id', eventController.getEvent);

router.post('/', requireRole(...ORGANIZER_ROLES), eventController.createEvent);
router.patch('/:id', requireRole(...ORGANIZER_ROLES), eventController.updateEvent);
router.put('/:id', requireRole(...ORGANIZER_ROLES), eventController.updateEvent);
router.delete('/:id', requireRole(...ORGANIZER_ROLES), eventController.deleteEvent);

router.post('/:id/register', eventController.registerForEvent);
router.delete('/:id/register', eventController.cancelEventRegistration);

router.get('/:id/attendees', requireRole(...ORGANIZER_ROLES), eventController.listAttendees);
router.get('/:id/registrations', requireRole(...ORGANIZER_ROLES), eventController.listAttendees);
router.get('/:id/attendees/export', requireRole(...ORGANIZER_ROLES), eventController.exportAttendeesCsv);
router.post('/:id/checkin', requireRole(...ORGANIZER_ROLES), eventController.checkInAttendee);

export default router;
