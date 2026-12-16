import { ROLES } from '../config/constants.js';
import { generateId } from '../utils/crypto.js';
import { buildCsv } from '../utils/csv.js';
import { evaluateEligibility, safeParseJsonArray } from '../utils/eligibility.js';
import { AppError, badRequest, conflict, notFound } from '../utils/errors.js';
import { dispatchNotifications } from './notificationService.js';

function getDb(envOrDb) {
  if (envOrDb && typeof envOrDb.prepare === 'function') {
    return { db: envOrDb, env: {} };
  }
  return { db: envOrDb.DB, env: envOrDb };
}

async function loadDepartmentMap(db) {
  const { results } = await db.prepare('SELECT id, code, name FROM departments').all();
  const map = new Map();
  for (const row of results || []) {
    map.set(row.id, { id: row.id, code: row.code, name: row.name });
  }
  return map;
}

async function loadFreshStudent(db, userId) {
  return db
    .prepare(
      `SELECT u.id, u.role, u.department_id, u.semester, u.cgpa, u.active_backlogs, u.resume_url,
              d.code AS department_code, d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ?`
    )
    .bind(userId)
    .first();
}

function formatDriveRow(row, deptMap, student = null, myApp = null, stats = null) {
  if (!row) return null;

  const eligibleDepartmentIds = safeParseJsonArray(row.eligible_department_ids)
    .map((id) => String(id).trim())
    .filter(Boolean);
  const eligibleSemesters = safeParseJsonArray(row.eligible_semesters)
    .map((s) => Number(s))
    .filter((s) => Number.isInteger(s) && s > 0);

  const eligibleDepartments = eligibleDepartmentIds
    .map((id) => deptMap.get(id))
    .filter(Boolean);

  const formatted = {
    id: row.id,
    company_name: row.company_name,
    role_title: row.role_title,
    job_type: row.job_type || 'full_time',
    package_lpa: row.package_lpa || '',
    stipend_monthly: row.stipend_monthly || '',
    location: row.location || '',
    description: row.description || '',
    eligible_department_ids: eligibleDepartmentIds,
    eligibleDepartments,
    eligible_semesters: eligibleSemesters,
    min_cgpa: Number(row.min_cgpa ?? 0),
    max_backlogs: Number(row.max_backlogs ?? 0),
    application_deadline: row.application_deadline,
    drive_date: row.drive_date || null,
    external_apply_url: row.external_apply_url || '',
    status: row.status,
    created_by: row.created_by,
    creator_name: row.creator_name || '',
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  if (student) {
    formatted.eligibility = evaluateEligibility(student, formatted);
  }

  if (myApp) {
    formatted.myApplication = {
      id: myApp.id,
      drive_id: myApp.drive_id,
      stage: myApp.stage,
      resume_url_snapshot: myApp.resume_url_snapshot || '',
      remarks: myApp.remarks || '',
      applied_at: myApp.applied_at,
      updated_at: myApp.updated_at,
    };
  } else if (student) {
    formatted.myApplication = null;
  }

  if (stats) {
    formatted.applicantCount = stats.total;
    formatted.stageCounts = {
      applied: stats.applied,
      shortlisted: stats.shortlisted,
      interview: stats.interview,
      selected: stats.selected,
      rejected: stats.rejected,
    };
  }

  return formatted;
}

const STAGE_NOTIFICATION_LABELS = {
  applied: 'Application Received',
  shortlisted: 'Shortlisted',
  interview: 'Interview Scheduled',
  selected: 'Selected',
  rejected: 'Application Update',
};

export async function listDrives(env, user, filters = {}) {
  const { db } = getDb(env);
  const {
    scope = user.role === ROLES.STUDENT ? 'eligible' : 'all',
    jobType = '',
    status = 'all',
    search = '',
    page = 1,
    limit = 20,
  } = filters;

  const isStudent = user.role === ROLES.STUDENT;
  const isOfficerOrAdmin =
    user.role === ROLES.PLACEMENT_OFFICER || user.role === ROLES.SUPER_ADMIN;

  const deptMap = await loadDepartmentMap(db);
  const student = isStudent ? await loadFreshStudent(db, user.id) : null;

  const conditions = [];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('pd.status = ?');
    params.push(status);
  } else if (isStudent) {
    conditions.push("pd.status != 'draft'");
  }

  if (jobType && jobType !== 'all') {
    conditions.push('pd.job_type = ?');
    params.push(jobType);
  }

  const trimmedSearch = String(search || '').trim();
  if (trimmedSearch) {
    conditions.push(
      '(pd.company_name LIKE ? OR pd.role_title LIKE ? OR pd.location LIKE ? OR pd.description LIKE ?)'
    );
    const like = `%${trimmedSearch}%`;
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { results: rawDrives } = await db
    .prepare(
      `SELECT pd.*, u.full_name AS creator_name
       FROM placement_drives pd
       LEFT JOIN users u ON pd.created_by = u.id
       ${whereClause}
       ORDER BY CASE pd.status WHEN 'open' THEN 1 WHEN 'closed' THEN 2 WHEN 'completed' THEN 3 ELSE 4 END,
                pd.application_deadline ASC, pd.created_at DESC`
    )
    .bind(...params)
    .all();

  let myAppsByDrive = new Map();
  if (isStudent) {
    const { results: myApps } = await db
      .prepare('SELECT * FROM placement_applications WHERE user_id = ?')
      .bind(user.id)
      .all();
    for (const app of myApps || []) {
      myAppsByDrive.set(app.drive_id, app);
    }
  }

  let statsByDrive = new Map();
  if (isOfficerOrAdmin) {
    const { results: statRows } = await db
      .prepare(
        `SELECT drive_id, stage, COUNT(*) AS count
         FROM placement_applications
         GROUP BY drive_id, stage`
      )
      .all();
    for (const r of statRows || []) {
      if (!statsByDrive.has(r.drive_id)) {
        statsByDrive.set(r.drive_id, {
          total: 0,
          applied: 0,
          shortlisted: 0,
          interview: 0,
          selected: 0,
          rejected: 0,
        });
      }
      const entry = statsByDrive.get(r.drive_id);
      const count = Number(r.count || 0);
      entry.total += count;
      if (r.stage in entry) {
        entry[r.stage] += count;
      }
    }
  }

  let formatted = (rawDrives || []).map((row) =>
    formatDriveRow(
      row,
      deptMap,
      student,
      myAppsByDrive.get(row.id) || null,
      isOfficerOrAdmin
        ? statsByDrive.get(row.id) || {
            total: 0,
            applied: 0,
            shortlisted: 0,
            interview: 0,
            selected: 0,
            rejected: 0,
          }
        : null
    )
  );

  if (isStudent && scope === 'eligible') {
    formatted = formatted.filter((d) => d.eligibility?.isEligible);
  }

  const total = formatted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;
  const paginated = formatted.slice(offset, offset + limit);

  return {
    drives: paginated,
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

export async function getDriveById(env, user, driveId) {
  const { db } = getDb(env);
  const row = await db
    .prepare(
      `SELECT pd.*, u.full_name AS creator_name
       FROM placement_drives pd
       LEFT JOIN users u ON pd.created_by = u.id
       WHERE pd.id = ?`
    )
    .bind(driveId)
    .first();

  if (!row) {
    throw notFound('Placement drive not found');
  }

  const deptMap = await loadDepartmentMap(db);
  const isStudent = user.role === ROLES.STUDENT;
  const isOfficerOrAdmin =
    user.role === ROLES.PLACEMENT_OFFICER || user.role === ROLES.SUPER_ADMIN;

  const student = isStudent ? await loadFreshStudent(db, user.id) : null;
  const myApp = isStudent
    ? await db
        .prepare('SELECT * FROM placement_applications WHERE drive_id = ? AND user_id = ?')
        .bind(driveId, user.id)
        .first()
    : null;

  let stats = null;
  if (isOfficerOrAdmin) {
    const { results: statRows } = await db
      .prepare(
        'SELECT stage, COUNT(*) AS count FROM placement_applications WHERE drive_id = ? GROUP BY stage'
      )
      .bind(driveId)
      .all();
    stats = { total: 0, applied: 0, shortlisted: 0, interview: 0, selected: 0, rejected: 0 };
    for (const r of statRows || []) {
      const count = Number(r.count || 0);
      stats.total += count;
      if (r.stage in stats) stats[r.stage] += count;
    }
  }

  return formatDriveRow(row, deptMap, student, myApp, stats);
}

export async function createDrive(env, officer, data) {
  const { db } = getDb(env);
  const id = generateId();
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO placement_drives (
        id, company_name, role_title, job_type, package_lpa, stipend_monthly,
        location, description, eligible_department_ids, eligible_semesters,
        min_cgpa, max_backlogs, application_deadline, drive_date,
        external_apply_url, status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      data.companyName,
      data.roleTitle,
      data.jobType || 'full_time',
      data.packageLpa || '',
      data.stipendMonthly || '',
      data.location || '',
      data.description || '',
      JSON.stringify(data.eligibleDepartmentIds || []),
      JSON.stringify(data.eligibleSemesters || []),
      data.minCgpa ?? 0,
      data.maxBacklogs ?? 0,
      data.applicationDeadline,
      data.driveDate || null,
      data.externalApplyUrl || '',
      data.status || 'open',
      officer.id,
      now,
      now
    )
    .run();

  const createdDrive = await getDriveById(env, officer, id);

  // Notify ONLY eligible active students when a drive is published as open
  if (createdDrive.status === 'open') {
    const { results: students } = await db
      .prepare(
        'SELECT id, department_id, semester, cgpa, active_backlogs FROM users WHERE role = ? AND is_active = 1'
      )
      .bind(ROLES.STUDENT)
      .all();

    const eligibleStudentIds = (students || [])
      .filter((s) => evaluateEligibility(s, createdDrive).isEligible)
      .map((s) => s.id);

    if (eligibleStudentIds.length > 0) {
      const compParts = [createdDrive.role_title];
      if (createdDrive.package_lpa) compParts.push(createdDrive.package_lpa);
      else if (createdDrive.stipend_monthly) compParts.push(createdDrive.stipend_monthly);

      await dispatchNotifications(env, {
        type: 'placement',
        channel: 'mandatory',
        priority: 'urgent',
        title: `New Placement Drive: ${createdDrive.company_name}`,
        body: `You are eligible for ${compParts.join(' • ')}. Apply before deadline.`,
        linkUrl: '/placements',
        actorId: officer.id,
        targetUserIds: eligibleStudentIds,
        referenceType: 'placement_drive',
        referenceId: id,
      });
    }
  }

  return createdDrive;
}

export async function updateDrive(env, officer, driveId, data) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT * FROM placement_drives WHERE id = ?')
    .bind(driveId)
    .first();

  if (!existing) {
    throw notFound('Placement drive not found');
  }

  const now = new Date().toISOString();
  const nextStatus = data.status ?? existing.status;

  await db
    .prepare(
      `UPDATE placement_drives
       SET company_name = ?, role_title = ?, job_type = ?, package_lpa = ?,
           stipend_monthly = ?, location = ?, description = ?,
           eligible_department_ids = ?, eligible_semesters = ?,
           min_cgpa = ?, max_backlogs = ?, application_deadline = ?,
           drive_date = ?, external_apply_url = ?, status = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      data.companyName ?? existing.company_name,
      data.roleTitle ?? existing.role_title,
      data.jobType ?? existing.job_type,
      data.packageLpa !== undefined ? data.packageLpa : existing.package_lpa,
      data.stipendMonthly !== undefined ? data.stipendMonthly : existing.stipend_monthly,
      data.location !== undefined ? data.location : existing.location,
      data.description !== undefined ? data.description : existing.description,
      data.eligibleDepartmentIds !== undefined
        ? JSON.stringify(data.eligibleDepartmentIds)
        : existing.eligible_department_ids,
      data.eligibleSemesters !== undefined
        ? JSON.stringify(data.eligibleSemesters)
        : existing.eligible_semesters,
      data.minCgpa !== undefined ? data.minCgpa : existing.min_cgpa,
      data.maxBacklogs !== undefined ? data.maxBacklogs : existing.max_backlogs,
      data.applicationDeadline ?? existing.application_deadline,
      data.driveDate !== undefined ? data.driveDate : existing.drive_date,
      data.externalApplyUrl !== undefined ? data.externalApplyUrl : existing.external_apply_url,
      nextStatus,
      now,
      driveId
    )
    .run();

  if (existing.status !== 'cancelled' && nextStatus === 'cancelled') {
    const { results: applicants } = await db
      .prepare('SELECT user_id FROM placement_applications WHERE drive_id = ?')
      .bind(driveId)
      .all();
    const targetUserIds = (applicants || []).map((a) => a.user_id);
    if (targetUserIds.length > 0) {
      await dispatchNotifications(env, {
        type: 'placement',
        channel: 'mandatory',
        priority: 'urgent',
        title: `Drive Cancelled: ${data.companyName ?? existing.company_name}`,
        body: `The placement drive for ${data.roleTitle ?? existing.role_title} has been cancelled.`,
        linkUrl: '/placements?tab=applications',
        actorId: officer.id,
        targetUserIds,
        referenceType: 'placement_drive',
        referenceId: driveId,
      });
    }
  }

  return getDriveById(env, officer, driveId);
}

export async function deleteOrCloseDrive(env, officer, driveId, { mode = 'delete' } = {}) {
  const { db } = getDb(env);
  const existing = await db
    .prepare('SELECT * FROM placement_drives WHERE id = ?')
    .bind(driveId)
    .first();

  if (!existing) {
    throw notFound('Placement drive not found');
  }

  if (mode === 'close') {
    const now = new Date().toISOString();
    await db
      .prepare("UPDATE placement_drives SET status = 'closed', updated_at = ? WHERE id = ?")
      .bind(now, driveId)
      .run();
    return { action: 'closed', drive: await getDriveById(env, officer, driveId) };
  }

  await db.prepare('DELETE FROM placement_drives WHERE id = ?').bind(driveId).run();
  return { action: 'deleted', drive: existing };
}

export async function applyToDrive(env, studentUser, driveId, { resumeUrl } = {}) {
  const { db } = getDb(env);
  const drive = await db
    .prepare('SELECT * FROM placement_drives WHERE id = ?')
    .bind(driveId)
    .first();

  if (!drive) {
    throw notFound('Placement drive not found');
  }

  const existing = await db
    .prepare('SELECT id, stage FROM placement_applications WHERE drive_id = ? AND user_id = ?')
    .bind(driveId, studentUser.id)
    .first();

  if (existing) {
    throw conflict('You have already applied to this placement drive');
  }

  if (drive.status !== 'open') {
    throw badRequest(`This placement drive is currently ${drive.status}`);
  }

  if (drive.application_deadline) {
    const deadlineMs = new Date(drive.application_deadline).getTime();
    if (!Number.isNaN(deadlineMs) && deadlineMs < Date.now()) {
      throw badRequest('Application deadline for this drive has passed');
    }
  }

  const freshStudent = await loadFreshStudent(db, studentUser.id);
  const eligibility = evaluateEligibility(freshStudent, drive);
  if (!eligibility.isEligible) {
    throw new AppError(
      403,
      'ELIGIBILITY_FAILED',
      'You do not meet the eligibility criteria for this drive',
      { reasons: eligibility.reasons }
    );
  }

  const finalResumeUrl =
    resumeUrl !== undefined ? resumeUrl : freshStudent?.resume_url || '';

  const appId = generateId();
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO placement_applications (
        id, drive_id, user_id, stage, resume_url_snapshot, remarks, applied_at, updated_at
      ) VALUES (?, ?, ?, 'applied', ?, '', ?, ?)`
    )
    .bind(appId, driveId, studentUser.id, finalResumeUrl, now, now)
    .run();

  const application = await db
    .prepare('SELECT * FROM placement_applications WHERE id = ?')
    .bind(appId)
    .first();

  return { application };
}

export async function listMyApplications(env, studentId) {
  const { db } = getDb(env);
  const { results } = await db
    .prepare(
      `SELECT pa.id, pa.drive_id, pa.user_id, pa.stage, pa.resume_url_snapshot,
              pa.remarks, pa.applied_at, pa.updated_at,
              pd.company_name, pd.role_title, pd.job_type, pd.package_lpa,
              pd.stipend_monthly, pd.location, pd.application_deadline,
              pd.drive_date, pd.status AS drive_status
       FROM placement_applications pa
       JOIN placement_drives pd ON pa.drive_id = pd.id
       WHERE pa.user_id = ?
       ORDER BY pa.updated_at DESC, pa.applied_at DESC`
    )
    .bind(studentId)
    .all();

  return results || [];
}

export async function listDriveApplicants(env, driveId, filters = {}) {
  const { db } = getDb(env);
  const drive = await db
    .prepare('SELECT * FROM placement_drives WHERE id = ?')
    .bind(driveId)
    .first();

  if (!drive) {
    throw notFound('Placement drive not found');
  }

  const conditions = ['pa.drive_id = ?'];
  const params = [driveId];

  if (filters.departmentId) {
    conditions.push('u.department_id = ?');
    params.push(filters.departmentId);
  }

  if (filters.stage && filters.stage !== 'all') {
    conditions.push('pa.stage = ?');
    params.push(filters.stage);
  }

  if (
    filters.minCgpa !== undefined &&
    filters.minCgpa !== null &&
    filters.minCgpa !== '' &&
    !Number.isNaN(Number(filters.minCgpa))
  ) {
    conditions.push('COALESCE(u.cgpa, 0) >= ?');
    params.push(Number(filters.minCgpa));
  }

  const trimmedSearch = String(filters.search || '').trim();
  if (trimmedSearch) {
    conditions.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.student_id_number LIKE ?)');
    const like = `%${trimmedSearch}%`;
    params.push(like, like, like);
  }

  const { results } = await db
    .prepare(
      `SELECT pa.id, pa.drive_id, pa.user_id, pa.stage, pa.resume_url_snapshot,
              pa.remarks, pa.applied_at, pa.updated_at,
              u.full_name, u.email, u.student_id_number, u.department_id,
              u.semester, u.section, u.cgpa, u.active_backlogs, u.resume_url AS profile_resume_url,
              d.code AS department_code, d.name AS department_name
       FROM placement_applications pa
       JOIN users u ON pa.user_id = u.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY pa.applied_at DESC`
    )
    .bind(...params)
    .all();

  const { results: allStageRows } = await db
    .prepare(
      'SELECT stage, COUNT(*) AS count FROM placement_applications WHERE drive_id = ? GROUP BY stage'
    )
    .bind(driveId)
    .all();

  const summary = {
    total: 0,
    applied: 0,
    shortlisted: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
  };
  for (const r of allStageRows || []) {
    const count = Number(r.count || 0);
    summary.total += count;
    if (r.stage in summary) summary[r.stage] += count;
  }

  const deptMap = await loadDepartmentMap(db);
  return {
    drive: formatDriveRow(drive, deptMap),
    summary,
    applicants: results || [],
  };
}

export async function bulkUpdateApplicationStages(
  env,
  officer,
  driveId,
  { applicationIds, stage, remarks = '' }
) {
  const { db } = getDb(env);
  const drive = await db
    .prepare('SELECT id, company_name, role_title FROM placement_drives WHERE id = ?')
    .bind(driveId)
    .first();

  if (!drive) {
    throw notFound('Placement drive not found');
  }

  const placeholders = applicationIds.map(() => '?').join(', ');
  const { results: matching } = await db
    .prepare(
      `SELECT id, user_id, stage
       FROM placement_applications
       WHERE drive_id = ? AND id IN (${placeholders})`
    )
    .bind(driveId, ...applicationIds)
    .all();

  if (!matching || matching.length === 0) {
    throw notFound('No matching applications found for this drive');
  }

  const now = new Date().toISOString();
  const hasRemarks = typeof remarks === 'string' && remarks.trim().length > 0;
  const statements = matching.map((row) =>
    hasRemarks
      ? db
          .prepare(
            'UPDATE placement_applications SET stage = ?, remarks = ?, updated_at = ? WHERE id = ? AND drive_id = ?'
          )
          .bind(stage, remarks.trim(), now, row.id, driveId)
      : db
          .prepare(
            'UPDATE placement_applications SET stage = ?, updated_at = ? WHERE id = ? AND drive_id = ?'
          )
          .bind(stage, now, row.id, driveId)
  );

  await db.batch(statements);

  const targetUserIds = [...new Set(matching.map((m) => m.user_id))];
  const stageLabel = STAGE_NOTIFICATION_LABELS[stage] || stage;
  const title =
    stage === 'selected'
      ? `Congratulations! Selected for ${drive.company_name} — ${drive.role_title}`
      : `${stageLabel} for ${drive.company_name} — ${drive.role_title}`;
  const body = hasRemarks
    ? `Placement Officer note: ${remarks.trim()}`
    : `Your application status has been updated to ${stageLabel}.`;

  await dispatchNotifications(env, {
    type: 'placement',
    channel: 'mandatory',
    priority: 'urgent',
    title,
    body,
    linkUrl: '/placements?tab=applications',
    actorId: officer.id,
    targetUserIds,
    referenceType: 'placement_drive',
    referenceId: driveId,
  });

  return {
    updatedCount: matching.length,
    stage,
    applicationIds: matching.map((m) => m.id),
  };
}

export async function exportApplicantsCsv(env, driveId, filters = {}) {
  const { drive, applicants } = await listDriveApplicants(env, driveId, filters);
  const headers = [
    'Name',
    'Email',
    'Department',
    'Semester',
    'CGPA',
    'Active Backlogs',
    'Stage',
    'Remarks',
    'Resume URL',
    'Applied At',
  ];

  const rows = applicants.map((row) => [
    row.full_name,
    row.email,
    row.department_code || row.department_name || '',
    row.semester ?? '',
    row.cgpa ?? '',
    row.active_backlogs ?? 0,
    row.stage,
    row.remarks || '',
    row.resume_url_snapshot || row.profile_resume_url || '',
    row.applied_at || '',
  ]);

  const slug = `${drive.company_name}-${drive.role_title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  return {
    filename: `${slug || 'placement'}-applicants.csv`,
    csv: buildCsv(headers, rows),
  };
}
