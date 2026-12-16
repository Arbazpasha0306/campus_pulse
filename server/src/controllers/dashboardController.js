import { ok } from '../utils/response.js';
import { getDashboardSummary } from '../services/dashboardService.js';

export async function getSummary(c) {
  const user = c.get('user');
  const summary = await getDashboardSummary(c.env.DB, user);
  return ok(c, summary);
}
