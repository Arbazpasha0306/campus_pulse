function safeParseArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val !== 'string' || !val.trim().startsWith('[')) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Computes cross-module D1 analytics aggregations for Admin Analytics Studio.
 */
export async function getAnalyticsDashboard(db, { days = 30 } = {}) {
  const safeDays = Math.min(365, Math.max(1, Number(days) || 30));
  const cutoffIso = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000).toISOString();

  const [
    userRoleRows,
    totalStudentsRow,
    announcementRows,
    announcementReadRows,
    eventRows,
    placementStatusRows,
    placementAppStageRows,
    topCompanyRows,
    aiLogStatsRow,
    aiTopicRows,
    aiDocStatusRows,
    unansweredRows,
    deptRows,
  ] = await Promise.all([
    db.prepare('SELECT role, COUNT(*) AS count FROM users WHERE is_active = 1 GROUP BY role').all(),
    db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student' AND is_active = 1").first(),
    db
      .prepare(
        `SELECT id, channel, is_campus_wide, department_id, target_department_ids
         FROM announcements
         WHERE status = 'published' AND created_at >= ?`
      )
      .bind(cutoffIso)
      .all(),
    db
      .prepare(
        `SELECT ar.announcement_id, COUNT(DISTINCT ar.user_id) AS read_count
         FROM announcement_reads ar
         JOIN announcements a ON ar.announcement_id = a.id
         WHERE a.status = 'published' AND a.created_at >= ?
         GROUP BY ar.announcement_id`
      )
      .bind(cutoffIso)
      .all(),
    db
      .prepare(
        `SELECT e.id, e.title, e.category, e.max_capacity, e.start_time, e.status,
                SUM(CASE WHEN er.status IN ('registered', 'attended') THEN 1 ELSE 0 END) AS registered_count,
                SUM(CASE WHEN er.status = 'attended' THEN 1 ELSE 0 END) AS attended_count,
                SUM(CASE WHEN er.status = 'waitlisted' THEN 1 ELSE 0 END) AS waitlisted_count
         FROM events e
         LEFT JOIN event_registrations er ON e.id = er.event_id
         GROUP BY e.id
         ORDER BY e.start_time DESC
         LIMIT 8`
      )
      .all(),
    db.prepare('SELECT status, COUNT(*) AS count FROM placement_drives GROUP BY status').all(),
    db
      .prepare(
        `SELECT stage, COUNT(*) AS count
         FROM placement_applications
         WHERE applied_at >= ?
         GROUP BY stage`
      )
      .bind(cutoffIso)
      .all(),
    db
      .prepare(
        `SELECT pd.id, pd.company_name, pd.role_title, pd.status,
                COUNT(pa.id) AS applicant_count,
                SUM(CASE WHEN pa.stage = 'selected' THEN 1 ELSE 0 END) AS selected_count
         FROM placement_drives pd
         LEFT JOIN placement_applications pa ON pd.id = pa.drive_id
         GROUP BY pd.id
         ORDER BY applicant_count DESC, pd.created_at DESC
         LIMIT 6`
      )
      .all(),
    db
      .prepare(
        `SELECT COUNT(*) AS total_queries,
                SUM(CASE WHEN was_answered = 1 THEN 1 ELSE 0 END) AS answered_queries
         FROM assistant_query_logs
         WHERE created_at >= ?`
      )
      .bind(cutoffIso)
      .first(),
    db
      .prepare(
        `SELECT topic_tag, COUNT(*) AS count
         FROM assistant_query_logs
         WHERE created_at >= ?
         GROUP BY topic_tag
         ORDER BY count DESC
         LIMIT 6`
      )
      .bind(cutoffIso)
      .all(),
    db.prepare('SELECT status, COUNT(*) AS count FROM college_documents GROUP BY status').all(),
    db
      .prepare(
        `SELECT aql.id, aql.question, aql.topic_tag, aql.created_at, u.full_name AS student_name
         FROM assistant_query_logs aql
         LEFT JOIN users u ON aql.user_id = u.id
         WHERE aql.was_answered = 0
         ORDER BY aql.created_at DESC
         LIMIT 10`
      )
      .all(),
    db
      .prepare(
        `SELECT d.id, d.code, d.name,
                COUNT(CASE WHEN u.role = 'student' AND u.is_active = 1 THEN 1 END) AS student_count
         FROM departments d
         LEFT JOIN users u ON d.id = u.department_id
         GROUP BY d.id
         ORDER BY d.code ASC`
      )
      .all(),
  ]);

  // 1. Users by role
  const usersByRole = {
    total: 0,
    student: 0,
    faculty: 0,
    club_lead: 0,
    placement_officer: 0,
    super_admin: 0,
  };
  for (const row of userRoleRows.results || []) {
    const c = Number(row.count || 0);
    usersByRole.total += c;
    if (row.role in usersByRole) usersByRole[row.role] = c;
  }

  // 2. Announcement engagement & department read rate
  const readCountByAnn = new Map(
    (announcementReadRows.results || []).map((r) => [r.announcement_id, Number(r.read_count || 0)])
  );
  const announcements = announcementRows.results || [];
  const totalStudents = Math.max(1, Number(totalStudentsRow?.count || 0));

  let totalReads = 0;
  let totalTargetAudience = 0;
  const channelSplit = { mandatory: 0, club: 0 };

  const deptStats = new Map(
    (deptRows.results || []).map((d) => [
      d.id,
      {
        departmentId: d.id,
        departmentCode: d.code,
        departmentName: d.name,
        studentCount: Math.max(1, Number(d.student_count || 0)),
        noticesCount: 0,
        readCount: 0,
        readRatePercent: 0,
      },
    ])
  );

  for (const ann of announcements) {
    if (ann.channel === 'club') channelSplit.club += 1;
    else channelSplit.mandatory += 1;

    const reads = readCountByAnn.get(ann.id) || 0;
    totalReads += reads;

    const targetDepts = safeParseArray(ann.target_department_ids);
    if (ann.is_campus_wide === 1 || (targetDepts.length === 0 && !ann.department_id)) {
      totalTargetAudience += totalStudents;
      for (const ds of deptStats.values()) {
        ds.noticesCount += 1;
        ds.readCount += reads;
      }
    } else {
      const matchedIds =
        targetDepts.length > 0 ? targetDepts : ann.department_id ? [ann.department_id] : [];
      for (const did of matchedIds) {
        const ds = deptStats.get(did);
        if (ds) {
          ds.noticesCount += 1;
          ds.readCount += reads;
          totalTargetAudience += ds.studentCount;
        }
      }
    }
  }

  const announcementEngagement = [...deptStats.values()].map((ds) => {
    const denominator = ds.noticesCount * ds.studentCount;
    const rate = denominator > 0 ? Math.min(100, Math.round((ds.readCount / denominator) * 100)) : 0;
    return {
      ...ds,
      readRatePercent: rate,
    };
  });

  const overallReadRate =
    totalTargetAudience > 0
      ? Math.min(100, Math.round((totalReads / totalTargetAudience) * 100))
      : 0;

  // 3. Events turnout
  const eventTurnout = (eventRows.results || []).map((ev) => {
    const reg = Number(ev.registered_count || 0);
    const att = Number(ev.attended_count || 0);
    return {
      id: ev.id,
      title: ev.title,
      shortTitle: ev.title.length > 18 ? `${ev.title.slice(0, 17)}…` : ev.title,
      category: ev.category,
      capacity: ev.max_capacity,
      registeredCount: reg,
      attendedCount: att,
      waitlistedCount: Number(ev.waitlisted_count || 0),
      turnoutPercent: reg > 0 ? Math.round((att / reg) * 100) : 0,
    };
  });

  const totalEventRegs = eventTurnout.reduce((acc, e) => acc + e.registeredCount, 0);
  const totalEventAttended = eventTurnout.reduce((acc, e) => acc + e.attendedCount, 0);
  const overallEventTurnout =
    totalEventRegs > 0 ? Math.round((totalEventAttended / totalEventRegs) * 100) : 0;

  // 4. Placement funnel
  const stageCounts = {
    applied: 0,
    shortlisted: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
  };
  let totalApplications = 0;
  for (const r of placementAppStageRows.results || []) {
    const c = Number(r.count || 0);
    totalApplications += c;
    if (r.stage in stageCounts) stageCounts[r.stage] = c;
  }

  const activeDrivesCount =
    (placementStatusRows.results || []).find((r) => r.status === 'open')?.count ?? 0;

  const placementFunnel = [
    { stage: 'Applied', count: stageCounts.applied },
    { stage: 'Shortlisted', count: stageCounts.shortlisted },
    { stage: 'Interview', count: stageCounts.interview },
    { stage: 'Selected', count: stageCounts.selected },
    { stage: 'Rejected', count: stageCounts.rejected },
  ];

  // 5. AI Assistant stats & policy gaps
  const totalAiQueries = Number(aiLogStatsRow?.total_queries || 0);
  const answeredAiQueries = Number(aiLogStatsRow?.answered_queries || 0);
  const aiAnsweredRate =
    totalAiQueries > 0 ? Math.round((answeredAiQueries / totalAiQueries) * 100) : 0;

  const docCounts = { active: 0, archived: 0 };
  for (const r of aiDocStatusRows.results || []) {
    if (r.status === 'active') docCounts.active = Number(r.count || 0);
    if (r.status === 'archived') docCounts.archived = Number(r.count || 0);
  }

  return {
    windowDays: safeDays,
    kpis: {
      usersByRole,
      announcementsPublished: announcements.length,
      announcementReadRatePercent: overallReadRate,
      eventRegistrations: totalEventRegs,
      eventTurnoutPercent: overallEventTurnout,
      activePlacementDrives: Number(activeDrivesCount),
      totalPlacementApplications: totalApplications,
      aiQueriesCount: totalAiQueries,
      aiAnsweredRatePercent: aiAnsweredRate,
    },
    announcementEngagement,
    channelSplit,
    eventTurnout,
    placementFunnel,
    topHiringCompanies: (topCompanyRows.results || []).map((r) => ({
      id: r.id,
      companyName: r.company_name,
      roleTitle: r.role_title,
      status: r.status,
      applicantCount: Number(r.applicant_count || 0),
      selectedCount: Number(r.selected_count || 0),
    })),
    aiInsights: {
      topTopics: (aiTopicRows.results || []).map((r) => ({
        topic: r.topic_tag,
        count: Number(r.count || 0),
      })),
      documentCounts: docCounts,
      unansweredQuestions: unansweredRows.results || [],
    },
  };
}
