const MONTHS = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function cleanTitle(rawText) {
  const firstLine = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean) || '';
  const stripped = firstLine
    .replace(/^(?:urgent|notice|circular|important|attention|fyi)\s*[:\-]\s*/i, '')
    .trim();
  const sentence = stripped.split(/(?<=[.!?])\s+/)[0] || stripped;
  return sentence.slice(0, 120).trim() || 'Campus Circular Update';
}

function extractDepartmentCodes(text, departments = []) {
  const codes =
    departments.length > 0
      ? departments.map((d) => String(d.code || '').toUpperCase()).filter(Boolean)
      : ['CSE', 'ECE', 'ME', 'ISE'];

  const found = [];
  for (const code of codes) {
    const re = new RegExp(`\\b${code}\\b`, 'i');
    if (re.test(text) && !found.includes(code)) {
      found.push(code);
    }
  }
  return found;
}

function extractSemesters(text) {
  const sems = new Set();
  const matches = text.matchAll(/\bsem(?:ester)?s?\s*([1-8](?:\s*(?:,|&|and|to|-)\s*[1-8])*)/gi);
  for (const m of matches) {
    const nums = m[1].match(/[1-8]/g) || [];
    for (const n of nums) sems.add(Number(n));
  }
  return [...sems].sort((a, b) => a - b);
}

function extractIsoDateFromText(text, nowDate = new Date()) {
  const isoMatch = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(text);
  if (isoMatch) {
    const dt = new Date(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T23:59:00.000Z`);
    if (!Number.isNaN(dt.getTime())) {
      return { iso: dt.toISOString(), assumedYear: false };
    }
  }

  const dmyTextMatch =
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*(\d{4}))?\b/i.exec(
      text
    );
  if (dmyTextMatch) {
    const day = Number(dmyTextMatch[1]);
    const month = MONTHS[dmyTextMatch[2].toLowerCase()];
    const year = dmyTextMatch[3] ? Number(dmyTextMatch[3]) : nowDate.getUTCFullYear();
    const dt = new Date(Date.UTC(year, month, day, 18, 29, 0)); // 23:59 IST approx
    if (!Number.isNaN(dt.getTime())) {
      return { iso: dt.toISOString(), assumedYear: !dmyTextMatch[3] };
    }
  }

  const mdyTextMatch =
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?\b/i.exec(
      text
    );
  if (mdyTextMatch) {
    const month = MONTHS[mdyTextMatch[1].toLowerCase()];
    const day = Number(mdyTextMatch[2]);
    const year = mdyTextMatch[3] ? Number(mdyTextMatch[3]) : nowDate.getUTCFullYear();
    const dt = new Date(Date.UTC(year, month, day, 18, 29, 0));
    if (!Number.isNaN(dt.getTime())) {
      return { iso: dt.toISOString(), assumedYear: !mdyTextMatch[3] };
    }
  }

  return null;
}

function detectModuleType(text, preferredModuleType) {
  if (
    preferredModuleType === 'announcement' ||
    preferredModuleType === 'event' ||
    preferredModuleType === 'placement'
  ) {
    return { moduleType: preferredModuleType, confidence: 0.92 };
  }

  const lower = text.toLowerCase();
  let placementScore = 0;
  let eventScore = 0;
  let announcementScore = 0;

  const placementCues = [
    'lpa', 'ctc', 'cgpa', 'backlog', 'hiring', 'internship', 'stipend',
    'placement', 'recruit', 'job', 'resume', 'shortlist', 'package',
  ];
  const eventCues = [
    'workshop', 'hackathon', 'seminar', 'fest', 'audition', 'venue',
    'seats', 'capacity', 'rsvp', 'register', 'auditorium', 'symposium', 'club',
  ];
  const announcementCues = [
    'circular', 'exam', 'holiday', 'mandatory', 'urgent', 'maintenance',
    'timetable', 'notice', 'attendance', 'hall ticket', 'revaluation',
  ];

  for (const cue of placementCues) if (lower.includes(cue)) placementScore += 1;
  for (const cue of eventCues) if (lower.includes(cue)) eventScore += 1;
  for (const cue of announcementCues) if (lower.includes(cue)) announcementScore += 1;

  if (placementScore >= eventScore && placementScore >= announcementScore && placementScore > 0) {
    return {
      moduleType: 'placement',
      confidence: Math.min(0.95, 0.55 + placementScore * 0.08),
    };
  }
  if (eventScore > announcementScore && eventScore > 0) {
    return {
      moduleType: 'event',
      confidence: Math.min(0.95, 0.55 + eventScore * 0.08),
    };
  }
  return {
    moduleType: 'announcement',
    confidence: Math.min(0.9, 0.55 + announcementScore * 0.08),
  };
}

/**
 * Deterministic heuristic notice/circular parser (Workers-safe fallback when GEMINI_API_KEY is unset).
 */
export function parseRawNoticeFallback(
  rawText,
  { departments = [], preferredModuleType = null, nowDate = new Date() } = {}
) {
  const text = String(rawText || '').trim();
  const warnings = [];
  const { moduleType, confidence } = detectModuleType(text, preferredModuleType);

  const deptCodes = extractDepartmentCodes(text, departments);
  const semesters = extractSemesters(text);
  const parsedDate = extractIsoDateFromText(text, nowDate);
  if (parsedDate?.assumedYear) {
    warnings.push(`Date year assumed as ${nowDate.getUTCFullYear()}`);
  } else if (!parsedDate) {
    warnings.push('No explicit date/deadline detected; defaulted to 7 days from today');
  }

  const defaultDeadline = new Date(nowDate.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const isUrgent = /\b(urgent|immediate|mandatory|important|asap|deadline)\b/i.test(text);

  // Announcement draft
  const isCampusWide = deptCodes.length === 0 && semesters.length === 0;
  const announcementCategory = /\bexam|cie|see|hall ticket\b/i.test(text)
    ? 'exam'
    : /\bplacement|hiring|ctc|lpa\b/i.test(text)
      ? 'placement'
      : /\bworkshop|hackathon|fest|club\b/i.test(text)
        ? 'event'
        : /\bemergency|maintenance|outage\b/i.test(text)
          ? 'emergency'
          : 'academic';

  const announcement = {
    title: cleanTitle(text),
    body: text,
    channel: /\bclub|fest|audition|cultural\b/i.test(text) && !isUrgent ? 'club' : 'mandatory',
    category: announcementCategory,
    priority: isUrgent ? 'urgent' : 'normal',
    isCampusWide,
    targetDepartmentCodes: deptCodes,
    targetSemesters: semesters,
    isPinned: isUrgent,
  };

  // Event draft
  const venueMatch =
    /\b(?:venue|location|room|at)\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\s\-&]{2,55}?)(?=[,.;\n]|$|\b(?:on|capacity|seats|max|date|time)\b)/i.exec(
      text
    );
  const capMatch =
    /\b(?:capacity|max\s*seats?|seats?|participants?)\s*[:\-]?\s*(\d{1,5})\b|\b(\d{1,5})\s*(?:seats|participants|spots)\b/i.exec(
      text
    );
  const clubMatch =
    /\b(?:by|organized by|hosted by)\s+([A-Z][A-Za-z0-9\s&]{2,40}?)(?=[,.;\n]|$)/i.exec(text);

  const eventCategory = /\bworkshop|bootcamp|hands[- ]on\b/i.test(text)
    ? 'workshop'
    : /\bcultural|music|dance|fest\b/i.test(text)
      ? 'cultural'
      : /\bsports|tournament|cricket|football\b/i.test(text)
        ? 'sports'
        : /\bseminar|talk|lecture\b/i.test(text)
          ? 'seminar'
          : 'tech';

  const startMs = parsedDate ? new Date(parsedDate.iso).getTime() : nowDate.getTime() + 7 * 86400000;
  const startTimeIso = new Date(startMs).toISOString();
  const endTimeIso = new Date(startMs + 2 * 60 * 60 * 1000).toISOString();

  if (moduleType === 'event' && !venueMatch) {
    warnings.push('Venue not clearly detected in text');
  }

  const event = {
    title: cleanTitle(text),
    description: text,
    category: eventCategory,
    clubName: clubMatch ? clubMatch[1].trim() : '',
    venue: venueMatch ? venueMatch[1].trim() : 'Main Auditorium',
    startTime: startTimeIso,
    endTime: endTimeIso,
    registrationDeadline: startTimeIso,
    capacity: capMatch ? Number(capMatch[1] || capMatch[2]) : 100,
  };

  // Placement draft
  const companyMatch =
    /(?:urgent|notice|placement|drive)?\s*[:\-]?\s*\b([A-Z][A-Za-z0-9&.]{1,40}(?:\s+[A-Z][A-Za-z0-9&.]{1,30})?)\s+(?:is\s+)?(?:hiring|recruiting|visiting|drive)\b/i.exec(
      text
    ) || /\bcompany\s*[:\-]\s*([^\n,;]+)/i.exec(text);
  const roleMatch =
    /\bfor\s+(?:the\s+role\s+of\s+)?([A-Za-z0-9\s\/\-&]{3,60}?)(?=[,.;\n]|\b\d+(?:\.\d+)?\s*lpa\b|\bwith\b|\bmin\b|\bcgpa\b|\bat\b|$)/i.exec(
      text
    ) || /\brole\s*[:\-]\s*([^\n,;]+)/i.exec(text);
  const lpaMatch = /(\d+(?:\.\d+)?)\s*lpa\b/i.exec(text);
  const stipendMatch = /((?:rs\.?|inr|₹)\s*[\d,]+\s*(?:\/\s*mo(?:nth)?|per\s*month)?)/i.exec(text);
  const cgpaMatch =
    /(?:min(?:imum)?\s*(?:cgpa)?\s*(?:of|:|>=|>)?\s*(\d+(?:\.\d+)?)\s*(?:cgpa)?|(\d+(?:\.\d+)?)\s*cgpa)/i.exec(
      text
    );
  const noBacklogMatch = /\bno\s+(?:active\s*)?backlogs?\b/i.test(text);
  const backlogNumMatch =
    /(\d+)\s*(?:active\s*)?backlogs?\b|max(?:imum)?\s*backlogs?\s*[:\-]?\s*(\d+)/i.exec(text);

  const rawCompany = companyMatch ? companyMatch[1].trim() : 'Campus Recruiter';
  const cleanedCompany = rawCompany.replace(/^(?:urgent|notice|important)\s*[:\-]?\s*/i, '').trim() || 'Campus Recruiter';
  const minCgpa = cgpaMatch ? Number(cgpaMatch[1] || cgpaMatch[2]) : 0;
  const maxBacklogs = noBacklogMatch
    ? 0
    : backlogNumMatch
      ? Number(backlogNumMatch[1] || backlogNumMatch[2])
      : 0;
  const jobType = /\bintern(?:ship)?\b/i.test(text)
    ? /\bfte\b|\bfull[- ]?time\b/i.test(text)
      ? 'intern_to_fte'
      : 'internship'
    : 'full_time';

  const placement = {
    companyName: cleanedCompany,
    roleTitle: roleMatch ? roleMatch[1].trim() : 'Software Engineer',
    jobType,
    packageLpa: lpaMatch ? `${lpaMatch[1]} LPA` : '',
    stipendMonthly: stipendMatch ? stipendMatch[1].trim() : '',
    location: venueMatch ? venueMatch[1].trim() : '',
    description: text,
    eligibleDepartmentCodes: deptCodes,
    eligibleSemesters: semesters,
    minCgpa: Number.isNaN(minCgpa) ? 0 : Math.min(10, Math.max(0, minCgpa)),
    maxBacklogs: Number.isNaN(maxBacklogs) ? 0 : Math.max(0, maxBacklogs),
    applicationDeadline: parsedDate ? parsedDate.iso : defaultDeadline,
    driveDate: null,
  };

  return {
    moduleType,
    confidence: Number(confidence.toFixed(2)),
    mode: 'local_fallback',
    warnings,
    announcement,
    event,
    placement,
  };
}
