import { Hono } from 'hono';
import { corsMiddleware } from './middleware/cors.js';
import { handleAppError, handleNotFound } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/logger.js';
import { securityHeaders } from './middleware/security.js';
import { successResponse } from './utils/response.js';
import healthRoutes from './routes/healthRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import eventRoutes from './routes/eventRoutes.js';
import placementRoutes from './routes/placementRoutes.js';
import timetableRoutes from './routes/timetableRoutes.js';
import assistantRoutes from './routes/assistantRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import fileRoutes from './routes/fileRoutes.js';

const app = new Hono();

app.use('*', requestLogger());
app.use('*', securityHeaders());
app.use('*', corsMiddleware());

app.get('/', (c) => {
  return successResponse(c, {
    service: c.env.APP_NAME || 'CampusPulse',
    version: '1.0.0',
    health: '/api/health',
  });
});

app.route('/api/health', healthRoutes);
app.route('/api/dashboard', dashboardRoutes);
app.route('/api/auth', authRoutes);
app.route('/api/users', userRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/departments', departmentRoutes);
app.route('/api/announcements', announcementRoutes);
app.route('/api/events', eventRoutes);
app.route('/api/placements', placementRoutes);
app.route('/api/timetable', timetableRoutes);
app.route('/api/assistant', assistantRoutes);
app.route('/api/notifications', notificationRoutes);
app.route('/api/files', fileRoutes);

app.notFound(handleNotFound);
app.onError(handleAppError);

export default app;
