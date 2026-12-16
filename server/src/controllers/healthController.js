import { getEnvConfig, validateRequiredBindings } from '../config/env.js';
import { successResponse } from '../utils/response.js';

/**
 * GET /api/health
 * Returns service status, timestamp, and D1/R2 binding connectivity status.
 */
export async function getHealth(c) {
  const config = getEnvConfig(c.env);
  const bindingCheck = validateRequiredBindings(c.env);

  let dbStatus = 'disconnected';
  if (config.hasDatabaseBinding) {
    try {
      const row = await c.env.DB.prepare('SELECT 1 AS ok').first();
      dbStatus = row?.ok === 1 ? 'connected' : 'degraded';
    } catch {
      dbStatus = 'error';
    }
  }

  const healthy = bindingCheck.valid && dbStatus === 'connected';
  const statusCode = healthy ? 200 : 503;

  return successResponse(
    c,
    {
      status: healthy ? 'healthy' : 'degraded',
      service: config.appName,
      environment: config.environment,
      database: dbStatus,
      storage: config.hasStorageBinding ? 'bound' : 'unbound',
      timestamp: new Date().toISOString(),
    },
    null,
    statusCode
  );
}
