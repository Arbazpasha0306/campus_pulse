import { created, ok, parsePagination } from '../utils/response.js';
import {
  validateApplyPayload,
  validateBulkStagePayload,
  validateDrivePayload,
} from '../validators/placementValidator.js';
import * as placementService from '../services/placementService.js';
import { logAudit } from '../services/auditService.js';

export async function listDrives(c) {
  const user = c.get('user');
  const query = c.req.query();
  const { page, limit } = parsePagination(query);

  const result = await placementService.listDrives(c.env, user, {
    scope: query.scope || undefined,
    jobType: query.jobType || query.job_type || '',
    status: query.status || 'all',
    search: query.search || '',
    page,
    limit,
  });

  return ok(c, { drives: result.drives }, null, result.meta);
}

export async function listMyApplications(c) {
  const user = c.get('user');
  const applications = await placementService.listMyApplications(c.env, user.id);
  return ok(c, { applications });
}

export async function getDrive(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const drive = await placementService.getDriveById(c.env, user, id);
  return ok(c, { drive });
}

export async function createDrive(c) {
  const user = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const input = validateDrivePayload(body, { partial: false });

  const drive = await placementService.createDrive(c.env, user, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'PLACEMENT_DRIVE_CREATE',
    targetType: 'placement_drive',
    targetId: drive.id,
    details: `${drive.company_name} — ${drive.role_title}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, { drive }, 'Placement drive created successfully');
}

export async function updateDrive(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateDrivePayload(body, { partial: true });

  const drive = await placementService.updateDrive(c.env, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'PLACEMENT_DRIVE_UPDATE',
    targetType: 'placement_drive',
    targetId: id,
    details: `${drive.company_name} — ${drive.role_title}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(c, { drive }, 'Placement drive updated successfully');
}

export async function deleteDrive(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const mode = c.req.query('mode') === 'close' ? 'close' : 'delete';

  const result = await placementService.deleteOrCloseDrive(c.env, user, id, { mode });

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: mode === 'close' ? 'PLACEMENT_DRIVE_CLOSE' : 'PLACEMENT_DRIVE_DELETE',
    targetType: 'placement_drive',
    targetId: id,
    details: `${result.drive.company_name} — ${result.drive.role_title}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(
    c,
    result.action === 'closed' ? { closed: true, drive: result.drive } : { deleted: true },
    result.action === 'closed'
      ? 'Placement drive closed successfully'
      : 'Placement drive deleted successfully'
  );
}

export async function applyToDrive(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateApplyPayload(body);

  const result = await placementService.applyToDrive(c.env, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'PLACEMENT_APPLY',
    targetType: 'placement_application',
    targetId: result.application.id,
    details: `Applied to drive ${id}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return created(c, result, 'Application submitted successfully!');
}

export async function listDriveApplicants(c) {
  const id = c.req.param('id');
  const query = c.req.query();
  const data = await placementService.listDriveApplicants(c.env, id, {
    departmentId: query.departmentId || query.department_id || '',
    stage: query.stage || 'all',
    minCgpa: query.minCgpa || query.min_cgpa || '',
    search: query.search || '',
  });

  return ok(c, data);
}

export async function bulkUpdateApplicationStages(c) {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const input = validateBulkStagePayload(body);

  const result = await placementService.bulkUpdateApplicationStages(c.env, user, id, input);

  await logAudit(c.env.DB, {
    actorId: user.id,
    action: 'PLACEMENT_STAGE_BULK_UPDATE',
    targetType: 'placement_drive',
    targetId: id,
    details: `Moved ${result.updatedCount} applicant(s) to ${result.stage}`,
    ipAddress: c.req.header('CF-Connecting-IP') || '',
  });

  return ok(
    c,
    result,
    `Updated ${result.updatedCount} application(s) to ${result.stage}`
  );
}

export async function exportApplicantsCsv(c) {
  const id = c.req.param('id');
  const query = c.req.query();
  const { filename, csv } = await placementService.exportApplicantsCsv(c.env, id, {
    departmentId: query.departmentId || query.department_id || '',
    stage: query.stage || 'all',
    minCgpa: query.minCgpa || query.min_cgpa || '',
    search: query.search || '',
  });

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
