-- CampusPulse Development Seed Data for Cloudflare D1 (SQLite)
-- Demo password for all seeded accounts: CampusPulse@2026

-- 1. Departments
INSERT OR IGNORE INTO departments (id, name, code, description, head_name, contact_email) VALUES
  ('dept-cse-001', 'Computer Science & Engineering', 'CSE', 'Software systems, AI, cybersecurity, and distributed computing.', 'Dr. Meera Nair', 'cse@campuspulse.edu'),
  ('dept-ece-002', 'Electronics & Communication', 'ECE', 'VLSI design, embedded systems, robotics, and signal processing.', 'Dr. Vikram Rao', 'ece@campuspulse.edu'),
  ('dept-me-003', 'Mechanical Engineering', 'ME', 'Thermodynamics, CAD/CAM, autonomous mobility, and manufacturing.', 'Dr. Rajesh Kulkarni', 'me@campuspulse.edu'),
  ('dept-ise-004', 'Information Science & Engineering', 'ISE', 'Data engineering, cloud platforms, human-computer interaction, and enterprise security.', 'Dr. Ananya Sen', 'ise@campuspulse.edu');

-- 2. Demo Users (One per role; Password for all: CampusPulse@2026)
INSERT INTO users (
  id, email, password_hash, full_name, role, department_id, student_id_number,
  phone, bio, semester, section, cgpa, active_backlogs, resume_url, is_active
) VALUES
  (
    'usr-admin-001',
    'admin@campuspulse.edu',
    'pbkdf2_sha256$100000$8682d883a29fe97c1f213ef37cce5566$fdcec9bbe552b438c3598eaa97439ad11f61bf70be860d6d0f916a1220b72e73',
    'Dr. Arjun Verma',
    'super_admin',
    'dept-cse-001',
    'ADM-2026-001',
    '+1-555-0100',
    'Dean of Student Affairs & CampusPulse Super Administrator.',
    NULL,
    '',
    NULL,
    0,
    '',
    1
  ),
  (
    'usr-fac-001',
    'meera.nair@campuspulse.edu',
    'pbkdf2_sha256$100000$98f772c38c5a3b6d2dc4296181cf3864$0de4344ab1e28e5974a9f8a348d87a98456673ceb809e3b9dd2bc1639b2736ef',
    'Dr. Meera Nair',
    'faculty',
    'dept-cse-001',
    'FAC-CSE-014',
    '+1-555-0114',
    'Professor & Head of Computer Science & Engineering.',
    NULL,
    '',
    NULL,
    0,
    '',
    1
  ),
  (
    'usr-place-001',
    'placement@campuspulse.edu',
    'pbkdf2_sha256$100000$9e10bc7a5d501555771ebef77b46b3f1$f999f0df2d235c8216d4ce73660259fec064587d72f4d83ff1de871e9feb2dac',
    'Kavita Deshmukh',
    'placement_officer',
    'dept-ise-004',
    'PLC-2026-003',
    '+1-555-0142',
    'Head of Campus Training & Corporate Placements.',
    NULL,
    '',
    NULL,
    0,
    '',
    1
  ),
  (
    'usr-stu-002',
    'priya.patel@campuspulse.edu',
    'pbkdf2_sha256$100000$6943a732805d81ea37296e60b6cf0440$08f0c6f4104ab6197300f7ec8911a76e60edb9fcdcfebbf2cce824652dd836e1',
    'Priya Patel',
    'club_lead',
    'dept-ece-002',
    '2024ECE0817',
    '+1-555-0202',
    'Robotics & Developer Club Lead.',
    6,
    'A',
    8.92,
    0,
    'https://campuspulse.edu/resumes/priya-patel',
    1
  ),
  (
    'usr-stu-001',
    'aarav.sharma@campuspulse.edu',
    'pbkdf2_sha256$100000$290fb6a6594570da0a17e4ea3a1bda7b$753b4f4123f37bdf5d7bfcbd54eac9895eef35093ab2a75c375e3e89449f7121',
    'Aarav Sharma',
    'student',
    'dept-cse-001',
    '2024CSE1042',
    '+1-555-0201',
    'Junior undergraduate focusing on cloud-native systems and AI.',
    6,
    'B',
    8.65,
    0,
    '',
    1
  )
ON CONFLICT(email) DO UPDATE SET
  password_hash = excluded.password_hash,
  role = excluded.role,
  department_id = excluded.department_id,
  semester = excluded.semester,
  section = excluded.section,
  cgpa = excluded.cgpa,
  active_backlogs = excluded.active_backlogs,
  resume_url = excluded.resume_url,
  is_active = 1;

-- 3. Notification Preferences
INSERT OR IGNORE INTO notification_preferences (user_id, email_enabled, push_enabled, academic_alerts, event_reminders, emergency_alerts, department_only) VALUES
  ('usr-admin-001', 1, 1, 1, 1, 1, 0),
  ('usr-fac-001', 1, 1, 1, 1, 1, 0),
  ('usr-place-001', 1, 1, 1, 1, 1, 0),
  ('usr-stu-002', 1, 1, 1, 1, 1, 0),
  ('usr-stu-001', 1, 1, 1, 1, 1, 0);

-- 4. Targeted Announcements (Mandatory Academic/Placement & Clubs/General)
INSERT INTO announcements (
  id, title, summary, content, category, channel, priority, department_id,
  is_campus_wide, target_department_ids, target_semesters,
  author_id, is_pinned, status, published_at, expires_at
) VALUES
  (
    'ann-001',
    'Spring 2027 End-Semester Exam Circular & Hall Ticket Guidelines',
    'Mandatory campus-wide exam circular: verify hall ticket details before Jan 10, 2027.',
    'All undergraduate and postgraduate students appearing for Spring 2027 examinations must download and verify their digital hall tickets from the Academic Office portal.\n\nKey instructions:\n- Report any course code discrepancy to the Exam Cell by Jan 10, 2027.\n- Carry valid Campus ID card to all examination halls.\n- Electronic smartwatches and programmable calculators are prohibited.',
    'exam',
    'mandatory',
    'urgent',
    NULL,
    1,
    '[]',
    '[]',
    'usr-admin-001',
    1,
    'published',
    '2026-12-15T09:00:00.000Z',
    '2027-02-01T23:59:59.000Z'
  ),
  (
    'ann-002',
    'Campus Wi-Fi & Core Network Maintenance Window',
    'Scheduled fiber upgrade on Dec 20 between 01:00 AM and 04:00 AM IST.',
    'IT Infrastructure will perform core fiber switch firmware upgrades across Academic Blocks A, B, and Hostels 1-4 on December 20, 2026 from 01:00 AM to 04:00 AM.\n\nIntermittent connectivity drops of 10-15 minutes are expected.',
    'emergency',
    'mandatory',
    'urgent',
    NULL,
    1,
    '[]',
    '[]',
    'usr-admin-001',
    1,
    'published',
    '2026-12-15T08:30:00.000Z',
    '2026-12-21T06:00:00.000Z'
  ),
  (
    'ann-003',
    'CSE Sem 6 Distributed Systems Lab Evaluation & Submission',
    'Mandatory CSE Semester 6 lab viva and D1 project checkpoint due Jan 14.',
    'All 6th Semester Computer Science & Engineering students must push their final Distributed Systems lab milestones and architecture README before January 14, 2027 at 5:00 PM.\n\nLab evaluations take place in Block A Lab 302.',
    'academic',
    'mandatory',
    'normal',
    'dept-cse-001',
    0,
    '["dept-cse-001"]',
    '[6]',
    'usr-fac-001',
    0,
    'published',
    '2026-12-14T11:15:00.000Z',
    '2027-01-22T23:59:59.000Z'
  ),
  (
    'ann-004',
    'CloudScale Systems Pre-Placement Talk & Eligibility Briefing',
    'Mandatory placement briefing for pre-final and final year eligible students.',
    'The Training & Placement Cell is hosting a mandatory Pre-Placement Talk with CloudScale Systems engineering leadership on January 9, 2027 at 3:00 PM in Main Auditorium.\n\nBring two copies of your updated resume and verify your CGPA in your CampusPulse profile.',
    'placement',
    'mandatory',
    'normal',
    NULL,
    1,
    '[]',
    '[]',
    'usr-place-001',
    0,
    'published',
    '2026-12-14T08:00:00.000Z',
    '2027-01-12T23:59:59.000Z'
  ),
  (
    'ann-005',
    'ECE Embedded Telemetry Lab Safety & Equipment Calibration',
    'Mandatory ECE department notice: calibration schedule for Lab 204 benches.',
    'All Electronics & Communication Engineering students using Robotics & Embedded Lab 204 must complete ESD safety sign-off before accessing oscilloscope stations for Spring 2027 mini-projects.',
    'academic',
    'mandatory',
    'normal',
    'dept-ece-002',
    0,
    '["dept-ece-002"]',
    '[]',
    'usr-fac-001',
    0,
    'published',
    '2026-12-13T10:00:00.000Z',
    '2027-02-01T23:59:59.000Z'
  ),
  (
    'ann-006',
    'Tech Club: EdgeAI & Serverless Hackathon Team Registrations Open',
    'Form teams of 2-4 builders and register for the 24-hour campus hackathon.',
    'The Developer & Robotics Club invites builders across all departments to join EdgeAI & Serverless Hackathon 2027!\n\nTracks include Campus Automation, Edge AI, and Student Productivity. Free meals, mentorship, and cloud credits provided.',
    'event',
    'club',
    'normal',
    NULL,
    1,
    '[]',
    '[]',
    'usr-stu-002',
    1,
    'published',
    '2026-12-15T07:00:00.000Z',
    '2027-01-17T23:59:59.000Z'
  ),
  (
    'ann-007',
    'Cultural Committee: Spring Fest Music & Theatre Auditions',
    'Open auditions for bands, solo vocalists, and street play ensembles this Friday.',
    'Ready to take the main stage at PulseFest 2027? Drop by the Open Air Amphitheatre this Friday from 4:30 PM to 7:30 PM for spot registrations and auditions.',
    'general',
    'club',
    'normal',
    NULL,
    1,
    '[]',
    '[]',
    'usr-stu-002',
    0,
    'published',
    '2026-12-12T15:30:00.000Z',
    '2027-01-25T23:59:59.000Z'
  ),
  (
    'ann-008',
    'ECE Robotics Club: PCB Design & Soldering Bootcamp',
    'Hands-on KiCad & SMD soldering session hosted by senior ECE club mentors.',
    'Join us in ECE Robotics Lab 204 this Saturday at 10:00 AM to design and fabricate your own STM32 sensor breakout board.',
    'event',
    'club',
    'normal',
    'dept-ece-002',
    0,
    '["dept-ece-002"]',
    '[]',
    'usr-stu-002',
    0,
    'published',
    '2026-12-11T12:00:00.000Z',
    '2027-01-30T23:59:59.000Z'
  )
ON CONFLICT(id) DO UPDATE SET
  title = excluded.title,
  summary = excluded.summary,
  content = excluded.content,
  category = excluded.category,
  channel = excluded.channel,
  priority = excluded.priority,
  department_id = excluded.department_id,
  is_campus_wide = excluded.is_campus_wide,
  target_department_ids = excluded.target_department_ids,
  target_semesters = excluded.target_semesters,
  author_id = excluded.author_id,
  is_pinned = excluded.is_pinned,
  status = excluded.status,
  published_at = excluded.published_at,
  expires_at = excluded.expires_at;

-- 5. Events
INSERT INTO events (
  id, title, description, location, category, club_name, department_id, organizer_id,
  start_time, end_time, registration_deadline, max_capacity, registered_count, status
) VALUES
  (
    'evt-001',
    'EdgeAI & Serverless Hackathon 2027',
    'A 24-hour campus hackathon focused on building cloud-native student tools on serverless edge platforms, SQLite/D1 databases, and modern React frontends.',
    'Main Auditorium & Innovation Hub',
    'tech',
    'Developer & Robotics Club',
    'dept-cse-001',
    'usr-stu-002',
    '2027-01-18T09:00:00.000Z',
    '2027-01-19T09:00:00.000Z',
    '2027-01-15T23:59:00.000Z',
    120,
    1,
    'published'
  ),
  (
    'evt-002',
    'Autonomous Robotics & Embedded Systems Workshop',
    'Hands-on two-day workshop covering real-time sensor fusion, PID motor control, and telemetry streaming with microcontrollers.',
    'ECE Robotics Lab 204',
    'workshop',
    'ECE Robotics Society',
    'dept-ece-002',
    'usr-stu-002',
    '2027-01-24T10:00:00.000Z',
    '2027-01-24T16:30:00.000Z',
    '2027-01-21T20:00:00.000Z',
    2,
    1,
    'published'
  ),
  (
    'evt-003',
    'Inter-Department Winter Sports Meet',
    'Track, badminton, basketball, and table tennis qualifiers across all academic departments.',
    'University Sports Complex',
    'sports',
    'Campus Athletics Council',
    NULL,
    'usr-admin-001',
    '2027-02-12T08:00:00.000Z',
    '2027-02-14T18:00:00.000Z',
    '2027-02-08T23:59:00.000Z',
    300,
    0,
    'published'
  ),
  (
    'evt-004',
    'PulseFest 2027 — Cultural Night & Battle of Bands',
    'Annual music, theatre, and contemporary dance showcase at the Open Air Amphitheatre.',
    'Open Air Amphitheatre',
    'cultural',
    'Cultural Committee',
    NULL,
    'usr-stu-002',
    '2027-02-20T17:00:00.000Z',
    '2027-02-20T21:30:00.000Z',
    '2027-02-18T23:59:00.000Z',
    250,
    0,
    'published'
  ),
  (
    'evt-005',
    'Distributed Systems & Cloud Security Seminar',
    'Industry architecture talk covering edge compute, zero-trust auth, and serverless SQLite scaling.',
    'CSE Seminar Hall 101',
    'seminar',
    'CSE Research Forum',
    'dept-cse-001',
    'usr-fac-001',
    '2027-01-28T14:00:00.000Z',
    '2027-01-28T16:00:00.000Z',
    '2027-01-27T20:00:00.000Z',
    80,
    0,
    'published'
  )
ON CONFLICT(id) DO UPDATE SET
  title = excluded.title,
  description = excluded.description,
  location = excluded.location,
  category = excluded.category,
  club_name = excluded.club_name,
  department_id = excluded.department_id,
  organizer_id = excluded.organizer_id,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  registration_deadline = excluded.registration_deadline,
  max_capacity = excluded.max_capacity,
  status = excluded.status;

-- 6. Event Registrations
INSERT OR IGNORE INTO event_registrations (id, event_id, user_id, status, notes, pass_code) VALUES
  ('reg-001', 'evt-001', 'usr-stu-001', 'registered', 'Building a campus shuttle tracker team.', 'CP27HACK'),
  ('reg-002', 'evt-002', 'usr-stu-002', 'registered', 'Lead lab coordinator.', 'CP27ROBO');

-- 7. Placement Drives
INSERT INTO placement_drives (
  id, company_name, role_title, job_type, package_lpa, stipend_monthly, location, description,
  eligible_department_ids, eligible_semesters, min_cgpa, max_backlogs,
  application_deadline, drive_date, external_apply_url, status, created_by
) VALUES
  (
    'drv-001',
    'CloudScale Systems',
    'Software Engineering Intern',
    'intern_to_fte',
    '14 LPA',
    '₹50,000/mo',
    'Bengaluru / Hybrid',
    'Full-stack React + Cloudflare Workers distributed systems internship with PPO conversion.',
    '["dept-cse-001","dept-ise-004","dept-ece-002"]',
    '[6,7,8]',
    7.5,
    0,
    '2027-01-12T23:59:00.000Z',
    '2027-01-20T09:30:00.000Z',
    '',
    'open',
    'usr-place-001'
  ),
  (
    'drv-002',
    'Apex Quant & AI Labs',
    'Systems Software Engineer',
    'full_time',
    '24 LPA',
    '',
    'Hyderabad / Bengaluru',
    'High-throughput C++/Rust and distributed telemetry infrastructure role for top CSE graduates.',
    '["dept-cse-001"]',
    '[6,7,8]',
    8.5,
    0,
    '2027-01-25T23:59:00.000Z',
    '2027-02-02T10:00:00.000Z',
    '',
    'open',
    'usr-place-001'
  ),
  (
    'drv-003',
    'FinEdge Cloud',
    'Backend Platform Engineer',
    'full_time',
    '12 LPA',
    '',
    'Pune / Remote',
    'Build API gateways, SQLite/D1 edge data pipelines, and payment reconciliation microservices.',
    '["dept-cse-001","dept-ise-004"]',
    '[]',
    7.0,
    0,
    '2027-02-05T23:59:00.000Z',
    '2027-02-14T09:30:00.000Z',
    '',
    'open',
    'usr-place-001'
  ),
  (
    'drv-004',
    'NextGen Mobility Labs',
    'Summer Product & Firmware Intern',
    'internship',
    '',
    '₹35,000/mo',
    'Chennai',
    'Open across all engineering branches for students passionate about IoT telemetry and web dashboards.',
    '[]',
    '[]',
    6.0,
    1,
    '2027-02-18T23:59:00.000Z',
    '2027-02-26T10:00:00.000Z',
    '',
    'open',
    'usr-place-001'
  ),
  (
    'drv-005',
    'CoreTech Semiconductors',
    'VLSI Verification Engineer',
    'full_time',
    '15 LPA',
    '',
    'Noida',
    'SystemVerilog/UVM verification and RTL simulation for low-power SoCs.',
    '["dept-ece-002"]',
    '[7,8]',
    7.5,
    0,
    '2026-12-01T23:59:00.000Z',
    '2026-12-10T09:00:00.000Z',
    '',
    'closed',
    'usr-place-001'
  )
ON CONFLICT(id) DO UPDATE SET
  company_name = excluded.company_name,
  role_title = excluded.role_title,
  job_type = excluded.job_type,
  package_lpa = excluded.package_lpa,
  stipend_monthly = excluded.stipend_monthly,
  location = excluded.location,
  description = excluded.description,
  eligible_department_ids = excluded.eligible_department_ids,
  eligible_semesters = excluded.eligible_semesters,
  min_cgpa = excluded.min_cgpa,
  max_backlogs = excluded.max_backlogs,
  application_deadline = excluded.application_deadline,
  drive_date = excluded.drive_date,
  status = excluded.status;

-- 7b. Sample Placement Applications
INSERT OR IGNORE INTO placement_applications (
  id, drive_id, user_id, stage, resume_url_snapshot, remarks
) VALUES
  (
    'papp-001',
    'drv-001',
    'usr-stu-001',
    'shortlisted',
    'https://campuspulse.edu/resumes/aarav-sharma',
    'Cleared online coding round; technical interview scheduled for Jan 20.'
  ),
  (
    'papp-002',
    'drv-004',
    'usr-stu-002',
    'applied',
    'https://campuspulse.edu/resumes/priya-patel',
    'Application submitted for firmware telemetry track.'
  );

-- 8. Timetable Slots (Full Mon-Sat CSE Sem 6 Sec B schedule for Aarav + ECE sample)
INSERT INTO timetable_slots (
  id, department_id, semester, section, day_of_week, start_time, end_time,
  subject_code, subject_name, faculty_id, faculty_name, room, slot_type,
  elective_group, status, override_room, override_start_time, override_end_time,
  override_date, override_reason, created_by
) VALUES
  ('tt-001', 'dept-cse-001', 6, 'B', 1, '09:00', '10:00', 'CS601', 'Distributed Systems', 'usr-fac-001', 'Dr. Meera Nair', 'LH-201', 'lecture', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-002', 'dept-cse-001', 6, 'B', 1, '10:15', '11:15', 'CS602', 'Compiler Design & Security', 'usr-fac-001', 'Dr. Meera Nair', 'LH-202', 'lecture', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-003', 'dept-cse-001', 6, 'B', 1, '14:00', '16:00', 'CS606', 'Distributed Systems Lab', 'usr-fac-001', 'Dr. Meera Nair', 'CSE Lab-1', 'lab', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-004', 'dept-cse-001', 6, 'B', 2, '09:00', '10:00', 'CS603', 'Machine Learning Systems', NULL, 'Prof. Rohan Kulkarni', 'LH-204', 'lecture', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-005', 'dept-cse-001', 6, 'B', 2, '10:30', '11:30', 'CS604', 'Cloud Native Engineering', 'usr-fac-001', 'Dr. Meera Nair', 'LH-201', 'lecture', NULL, 'rescheduled', 'Lab-3B', NULL, NULL, '2026-12-22', 'Smart projector maintenance in LH-201', 'usr-fac-001'),
  ('tt-006', 'dept-cse-001', 6, 'B', 3, '09:00', '10:00', 'CS601', 'Distributed Systems', 'usr-fac-001', 'Dr. Meera Nair', 'LH-201', 'lecture', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-007', 'dept-cse-001', 6, 'B', 3, '11:00', '12:00', 'CS651', 'Edge AI Systems', 'usr-fac-001', 'Dr. Meera Nair', 'LH-305', 'elective', 'PE-1', 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-008', 'dept-cse-001', 6, 'B', 3, '11:00', '12:00', 'CS652', 'Blockchain Security', NULL, 'Prof. Ananya Sen', 'LH-306', 'elective', 'PE-1', 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-009', 'dept-cse-001', 6, 'B', 4, '10:00', '11:00', 'CS602', 'Compiler Design & Security', 'usr-fac-001', 'Dr. Meera Nair', 'TR-104', 'tutorial', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-010', 'dept-cse-001', 6, 'B', 4, '14:00', '16:00', 'CS607', 'Cloud & DevOps Lab', 'usr-fac-001', 'Dr. Meera Nair', 'Innovation Lab-2', 'lab', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-011', 'dept-cse-001', 6, 'B', 5, '09:00', '10:00', 'CS603', 'Machine Learning Systems', NULL, 'Prof. Rohan Kulkarni', 'LH-204', 'lecture', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-012', 'dept-cse-001', 6, 'B', 5, '11:00', '12:00', 'CS604', 'Cloud Native Engineering', 'usr-fac-001', 'Dr. Meera Nair', 'LH-201', 'lecture', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-013', 'dept-cse-001', 6, 'B', 6, '09:30', '11:00', 'CS608', 'Capstone Project Review', 'usr-fac-001', 'Dr. Meera Nair', 'Seminar Hall-B', 'tutorial', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001'),
  ('tt-ece-001', 'dept-ece-002', 6, 'A', 2, '14:00', '16:00', 'EC602', 'Embedded Telemetry Lab', NULL, 'Dr. Vikram Rao', 'Robotics Lab-204', 'lab', NULL, 'scheduled', NULL, NULL, NULL, NULL, NULL, 'usr-fac-001')
ON CONFLICT(id) DO UPDATE SET
  department_id = excluded.department_id,
  semester = excluded.semester,
  section = excluded.section,
  day_of_week = excluded.day_of_week,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  subject_code = excluded.subject_code,
  subject_name = excluded.subject_name,
  faculty_id = excluded.faculty_id,
  faculty_name = excluded.faculty_name,
  room = excluded.room,
  slot_type = excluded.slot_type,
  elective_group = excluded.elective_group,
  status = excluded.status,
  override_room = excluded.override_room,
  override_start_time = excluded.override_start_time,
  override_end_time = excluded.override_end_time,
  override_date = excluded.override_date,
  override_reason = excluded.override_reason;

-- 8b. Pre-seeded Timetable Change Log for room-swapped slot
INSERT OR IGNORE INTO timetable_change_logs (
  id, slot_id, changed_by, change_type, previous_values, new_values, summary, reason, effective_date
) VALUES (
  'ttlog-001',
  'tt-005',
  'usr-fac-001',
  'room_swap',
  '{"room":"LH-201"}',
  '{"room":"Lab-3B"}',
  'CS604 Cloud Native Engineering moved from LH-201 to Lab-3B',
  'Smart projector maintenance in LH-201',
  '2026-12-22'
);

-- 8c. Academic Calendar Events
INSERT INTO academic_calendar_events (
  id, title, event_type, department_id, semester, start_date, end_date, description, created_by
) VALUES
  ('cal-001', 'Internal Assessment 1 (CIE-1)', 'exam', NULL, NULL, '2026-12-21', '2026-12-23', 'First continuous internal evaluation across all engineering departments.', 'usr-admin-001'),
  ('cal-002', 'Winter Holiday — Founders Day', 'holiday', NULL, NULL, '2026-12-25', '2026-12-25', 'Campus closed for Founders Day & Winter Holiday.', 'usr-admin-001'),
  ('cal-003', 'CSE Capstone Phase-II Report Deadline', 'deadline', 'dept-cse-001', 6, '2026-12-28', '2026-12-28', 'Final PDF and repository submission deadline for Semester 6 CSE teams.', 'usr-fac-001'),
  ('cal-004', 'Annual Tech Symposium & Open Lab Week', 'academic', NULL, NULL, '2027-01-05', '2027-01-07', 'Department project showcases, guest lectures, and research demos.', 'usr-admin-001'),
  ('cal-005', 'End-Semester Theory Examinations', 'exam', NULL, NULL, '2027-01-18', '2027-01-30', 'University end-semester examinations; detailed hall seating will be published 7 days prior.', 'usr-admin-001')
ON CONFLICT(id) DO UPDATE SET
  title = excluded.title,
  event_type = excluded.event_type,
  department_id = excluded.department_id,
  semester = excluded.semester,
  start_date = excluded.start_date,
  end_date = excluded.end_date,
  description = excluded.description;

-- 9. College Documents (2 Active 2026-27 Policy Docs, 1 Active Placement Policy, 1 Archived 2024-25 Doc)
INSERT INTO college_documents (
  id, title, category, academic_year, department_id, status, file_name, page_count, chunk_count, summary, uploaded_by
) VALUES
  (
    'doc-001',
    'Academic & Attendance Regulations 2026-27',
    'academic_rules',
    '2026-27',
    NULL,
    'active',
    'academic-regulations-2026-27.pdf',
    3,
    3,
    'Official 2026-27 academic rules covering 85% attendance requirement, medical condonation, CIE/SEE grading scale, and backlog carry-over limits.',
    'usr-admin-001'
  ),
  (
    'doc-002',
    'Fee Structure & Hostel Guidelines 2026-27',
    'fees',
    '2026-27',
    NULL,
    'active',
    'fee-hostel-guidelines-2026-27.pdf',
    2,
    2,
    'Official 2026-27 tuition payment schedule, late fee penalties, hostel curfew timings, and mess rebate process.',
    'usr-admin-001'
  ),
  (
    'doc-003',
    'Fee Circular 2024-25',
    'fees',
    '2024-25',
    NULL,
    'archived',
    'fee-circular-2024-25.pdf',
    1,
    1,
    'Superseded 2024-25 fee structure circular kept strictly for historical archive reference.',
    'usr-admin-001'
  ),
  (
    'doc-004',
    'Campus Placement Policy 2026-27',
    'placement_policy',
    '2026-27',
    NULL,
    'active',
    'placement-policy-2026-27.pdf',
    1,
    1,
    'One-student-one-dream-offer policy, CGPA eligibility rules, and pre-placement talk attendance mandates.',
    'usr-place-001'
  )
ON CONFLICT(id) DO UPDATE SET
  title = excluded.title,
  category = excluded.category,
  academic_year = excluded.academic_year,
  department_id = excluded.department_id,
  status = excluded.status,
  file_name = excluded.file_name,
  page_count = excluded.page_count,
  chunk_count = excluded.chunk_count,
  summary = excluded.summary;

-- 9b. Document Chunks (Page-grounded excerpts for Hybrid RAG retrieval)
INSERT INTO document_chunks (
  id, document_id, chunk_index, page_number, content, embedding_json, token_estimate
) VALUES
  (
    'chk-001',
    'doc-001',
    0,
    1,
    'Section 1.1 Minimum Attendance Requirement (2026-27): Every undergraduate and postgraduate student must maintain at least 85% attendance in each registered theory course and laboratory course to be eligible to appear for the Semester End Examination (SEE). Section 1.2 Medical Condonation: Students with attendance between 75% and 84% due to genuine hospitalization or documented medical emergencies may apply for condonation of up to 10% by submitting a Medical Certificate countersigned by the Campus Medical Officer within 5 working days of resuming classes. Attendance below 75% cannot be condoned under any circumstances.',
    NULL,
    112
  ),
  (
    'chk-002',
    'doc-001',
    1,
    2,
    'Section 2.1 Evaluation & CIE/SEE Grading Scale (2026-27): Each course is evaluated out of 100 marks comprising 50% Continuous Internal Evaluation (CIE) and 50% Semester End Examination (SEE). A student must score a minimum of 40% in CIE (20/50) to qualify for SEE and at least 40% in SEE (20/50) with an overall aggregate of 40% to pass. Letter grades follow a 10-point absolute scale: S (90-100, 10 pts), A+ (80-89, 9 pts), A (70-79, 8 pts), B+ (60-69, 7 pts), B (55-59, 6 pts), C (50-54, 5 pts), P (40-49, 4 pts), and F (Below 40, 0 pts).',
    NULL,
    120
  ),
  (
    'chk-003',
    'doc-001',
    2,
    3,
    'Section 3.1 Backlog Carry-Over & Promotion Rules (2026-27): A student is permitted to carry a maximum of 4 active backlogs (F or NE grades) while advancing to the next academic year. Students exceeding 4 active backlogs at the end of the even semester must clear supplementary exams in the July Fast-Track Summer Term before registering for higher-semester core credits.',
    NULL,
    72
  ),
  (
    'chk-004',
    'doc-002',
    0,
    1,
    'Section 1.1 Tuition & Academic Fee Schedule (2026-27): The annual tuition and academic development fee for 2026-27 is INR 1,45,000 per year (INR 72,500 per semester). Odd semester fees are due on or before July 15, and Even semester fees are due on or before January 10. Late Fee Penalty: Payments received after the due date incur a late fee penalty of INR 500 per week for up to 4 weeks. Accounts unpaid beyond 4 weeks will temporarily pause exam hall-ticket generation until cleared.',
    NULL,
    102
  ),
  (
    'chk-005',
    'doc-002',
    1,
    2,
    'Section 2.1 Hostel Curfew Timings (2026-27): All residential hostel gates close at 10:00 PM on weekdays (Monday–Friday) and 10:30 PM on weekends and holidays. Biometric entry check-in is mandatory upon return; late arrivals require prior digital out-pass approval from the Resident Warden. Section 2.2 Mess Rebate Process: Residents away from campus for 5 or more consecutive days on official internships, hackathons, or home leave may claim a daily mess fee rebate by submitting the Mess Rebate Form to the Hostel Office at least 48 hours prior to departure.',
    NULL,
    108
  ),
  (
    'chk-006',
    'doc-003',
    0,
    1,
    'ARCHIVED FEE CIRCULAR 2024-25 (SUPERSEDED): For academic year 2024-25 only, annual tuition fee was INR 1,10,000 per year (INR 55,000 per semester) with a late fee penalty of INR 200 per week and hostel curfew at 9:30 PM. Do not use these outdated 2024-25 figures for current academic year billing.',
    NULL,
    60
  ),
  (
    'chk-007',
    'doc-004',
    0,
    1,
    'Campus Placement Policy (2026-27): Students follow a One-Student-One-Offer baseline policy, with an upgrade allowance for Dream Tier offers paying 14 LPA or higher. Minimum 75% attendance in Pre-Placement Talks (PPT) is required once registered for a company drive. Backing out after accepting a final offer disqualifies the student from further campus drives.',
    NULL,
    68
  )
ON CONFLICT(id) DO UPDATE SET
  document_id = excluded.document_id,
  chunk_index = excluded.chunk_index,
  page_number = excluded.page_number,
  content = excluded.content,
  token_estimate = excluded.token_estimate;

-- 9c. Sample Assistant Query Logs (including unanswered Policy Gaps for Phase 9 analytics)
INSERT OR IGNORE INTO assistant_query_logs (
  id, user_id, question, topic_tag, cited_document_ids, was_answered
) VALUES
  ('qlog-001', 'usr-stu-001', 'What is the minimum attendance requirement for SEE exams?', 'academic_rules', '["doc-001"]', 1),
  ('qlog-002', 'usr-stu-001', 'What is the 2026-27 tuition fee and late fee penalty?', 'fees', '["doc-002"]', 1),
  ('qlog-003', 'usr-stu-002', 'What are the hostel curfew timings on weekdays?', 'fees', '["doc-002"]', 1),
  ('qlog-004', 'usr-stu-001', 'How does the Dream Tier placement upgrade work?', 'placement_policy', '["doc-004"]', 1),
  ('qlog-005', 'usr-stu-001', 'When does the summer research fellowship portal open and what is the stipend?', 'academic_rules', '[]', 0),
  ('qlog-006', 'usr-stu-002', 'Are electric scooters allowed inside the campus academic blocks?', 'general', '[]', 0);

-- 10. Notifications
INSERT OR IGNORE INTO notifications (id, user_id, title, message, type, priority, reference_type, reference_id, is_read) VALUES
  ('notif-001', 'usr-stu-001', 'Urgent: Campus Wi-Fi Maintenance Window', 'Scheduled upgrade on Dec 20 between 01:00 AM and 04:00 AM IST.', 'announcement', 'urgent', 'announcement', 'ann-002', 0),
  ('notif-002', 'usr-stu-001', 'Spring 2027 End-Semester Exam Circular', 'Verify hall ticket details before Jan 10, 2027.', 'announcement', 'urgent', 'announcement', 'ann-001', 0),
  ('notif-003', 'usr-stu-001', 'Registration Confirmed: EdgeAI & Serverless Hackathon 2027', 'Your seat for EdgeAI & Serverless Hackathon 2027 is confirmed.', 'event', 'normal', 'event', 'evt-001', 1),
  ('notif-004', 'usr-admin-001', 'CampusPulse Phase 3 Targeting Ready', 'Targeted announcements and read receipts are active.', 'system', 'low', NULL, NULL, 0);

-- 11. Sample Audit Logs
INSERT OR IGNORE INTO audit_logs (id, actor_id, action, target_type, target_id, details, metadata_json) VALUES
  ('aud-001', 'usr-admin-001', 'ASSISTANT_DOC_INGEST', 'college_document', 'doc-001', 'Academic & Attendance Regulations 2026-27 (3 chunks)', '{"year":"2026-27"}'),
  ('aud-002', 'usr-admin-001', 'ASSISTANT_DOC_STATUS', 'college_document', 'doc-003', 'Fee Circular 2024-25 -> archived', '{"status":"archived"}'),
  ('aud-003', 'usr-place-001', 'PLACEMENT_DRIVE_CREATE', 'placement_drive', 'drv-001', 'Aurora Systems — Cloud Infrastructure Intern', '{"min_cgpa":7.5}'),
  ('aud-004', 'usr-fac-001', 'TIMETABLE_SLOT_CHANGE', 'timetable_slot', 'tt-005', 'CS604 Cloud Native Engineering moved from LH-201 to Lab-3B', '{"change_type":"room_swap"}');
