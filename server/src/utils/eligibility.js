/**
 * Safely parses a JSON array column (TEXT) or already-parsed array into an array.
 */
export function safeParseJsonArray(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value !== 'string') {
    return [];
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'ALL') {
    return [];
  }
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return trimmed
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatCgpa(num) {
  return Number.isInteger(num) ? num.toFixed(1) : String(num);
}

/**
 * Evaluates whether a student meets all eligibility rules for a placement drive.
 * Checks profile completeness, branch, semester, CGPA, active backlogs, status, and deadline.
 *
 * @param {object} student
 * @param {object} drive
 * @param {Date|string|number} nowDate
 * @returns {{ isEligible: boolean, reasons: string[] }}
 */
export function evaluateEligibility(student, drive, nowDate = new Date()) {
  const reasons = [];

  if (!student) {
    return { isEligible: false, reasons: ['Student profile is required'] };
  }
  if (!drive) {
    return { isEligible: false, reasons: ['Placement drive not found'] };
  }

  // 1. Academic profile completeness
  const hasDept = Boolean(student.department_id && String(student.department_id).trim());
  const hasCgpa =
    student.cgpa !== null &&
    student.cgpa !== undefined &&
    student.cgpa !== '' &&
    !Number.isNaN(Number(student.cgpa));
  const hasBacklogs =
    student.active_backlogs !== null &&
    student.active_backlogs !== undefined &&
    student.active_backlogs !== '' &&
    !Number.isNaN(Number(student.active_backlogs));

  if (!hasDept) {
    reasons.push('Set your department in your academic profile');
  }
  if (!hasCgpa) {
    reasons.push('Add your CGPA in your academic profile');
  }
  if (!hasBacklogs) {
    reasons.push('Set your active backlogs count in your academic profile');
  }

  // 2. Branch match against eligible_department_ids (empty = all departments allowed)
  const eligibleDepartmentIds = safeParseJsonArray(drive.eligible_department_ids)
    .map((id) => String(id).trim())
    .filter(Boolean);

  if (
    eligibleDepartmentIds.length > 0 &&
    hasDept &&
    !eligibleDepartmentIds.includes(String(student.department_id).trim())
  ) {
    reasons.push('Your department is not eligible for this drive');
  }

  // 3. Semester match against eligible_semesters (empty = all semesters allowed)
  const eligibleSemesters = safeParseJsonArray(drive.eligible_semesters)
    .map((s) => Number(s))
    .filter((s) => Number.isInteger(s) && s > 0);

  if (eligibleSemesters.length > 0) {
    const hasSemester =
      student.semester !== null &&
      student.semester !== undefined &&
      student.semester !== '' &&
      Number.isInteger(Number(student.semester));
    if (!hasSemester) {
      reasons.push('Set your semester in your academic profile');
    } else if (!eligibleSemesters.includes(Number(student.semester))) {
      reasons.push(
        `Requires Semester ${eligibleSemesters.join(', ')} (Yours: Sem ${Number(student.semester)})`
      );
    }
  }

  // 4. Minimum CGPA
  const minCgpa = Number(drive.min_cgpa ?? drive.eligibility_cgpa ?? 0);
  if (hasCgpa && Number(student.cgpa) < minCgpa) {
    reasons.push(`Requires CGPA >= ${formatCgpa(minCgpa)} (Yours: ${Number(student.cgpa)})`);
  }

  // 5. Maximum active backlogs
  const maxBacklogs = Number(drive.max_backlogs ?? 0);
  if (hasBacklogs && Number(student.active_backlogs) > maxBacklogs) {
    const label = maxBacklogs === 1 ? 'backlog' : 'backlogs';
    reasons.push(
      `Max ${maxBacklogs} active ${label} allowed (Yours: ${Number(student.active_backlogs)})`
    );
  }

  // 6. Drive status and application deadline
  if (drive.status && drive.status !== 'open') {
    reasons.push(`Drive is currently ${drive.status}`);
  }

  if (drive.application_deadline) {
    const deadlineMs = new Date(drive.application_deadline).getTime();
    const nowMs = nowDate instanceof Date ? nowDate.getTime() : new Date(nowDate).getTime();
    if (!Number.isNaN(deadlineMs) && !Number.isNaN(nowMs) && deadlineMs < nowMs) {
      reasons.push('Application deadline has passed');
    }
  }

  return {
    isEligible: reasons.length === 0,
    reasons,
  };
}
