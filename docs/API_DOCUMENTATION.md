# CampusPulse REST API Documentation

Base URL:
- Local development: `http://127.0.0.1:8787/api`
- Production: `https://<your-worker-subdomain>.workers.dev/api`

All authenticated routes require:
```http
Authorization: Bearer <accessToken>
```

## Standard Response Format

### Success Response
```json
{
  "success": true,
  "data": { },
  "message": "Optional status message",
  "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": { "email": "Please provide a valid email address" }
  }
}
```

Common HTTP Status Codes: `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `429 Too Many Requests`, `500 Internal Server Error`.

---

## 1. Health Check

### `GET /api/health`
- **Auth**: Public
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "environment": "production",
    "database": "ok",
    "storage": "bound",
    "timestamp": "2026-12-15T16:00:00.000Z"
  }
}
```

---

## 2. Authentication APIs (`/api/auth`)

### `POST /api/auth/register`
- **Auth**: Public (Rate-limited: 10 requests / 5 min per IP). Creates a `student` account.
- **Request Body**:
```json
{
  "email": "student@campuspulse.edu",
  "password": "Password123",
  "full_name": "Jane Doe",
  "department_id": "dept-cse-001",
  "student_id_number": "2025CSE1099",
  "phone": "+1-555-0199"
}
```
- **Response (`201`)**: `{ "success": true, "data": { "user": { ... }, "accessToken": "...", "refreshToken": "...", "expiresIn": 900 } }`

### `POST /api/auth/login`
- **Auth**: Public (Rate-limited: 15 requests / 5 min per IP)
- **Request Body**: `{ "email": "aarav.sharma@campuspulse.edu", "password": "CampusPulse@2026" }`
- **Response (`200`)**: `{ "success": true, "data": { "user": { ... }, "accessToken": "...", "refreshToken": "...", "expiresIn": 900 } }`

### `POST /api/auth/refresh`
- **Auth**: Public (Requires valid `refreshToken`)
- **Request Body**: `{ "refreshToken": "<jwt>" }`
- **Response (`200`)**: `{ "success": true, "data": { "accessToken": "...", "refreshToken": "...", "expiresIn": 900 } }`

### `POST /api/auth/logout`
- **Auth**: Authenticated
- **Response (`200`)**: `{ "success": true, "data": { "loggedOut": true } }`

### `GET /api/auth/me`
- **Auth**: Authenticated
- **Response (`200`)**: `{ "success": true, "data": { "user": { ... }, "unreadNotifications": 2 } }`

---

## 3. User Profile & Preferences APIs (`/api/users`)

All endpoints require authentication (`Bearer` token).

- `GET /api/users/profile` — Returns current user's profile and `notification_preferences`.
- `PUT /api/users/profile` — Update `{ full_name, department_id, phone, bio, avatar_file_id }`.
- `PUT /api/users/password` — Change password `{ current_password, new_password }` (revokes other active sessions).
- `GET /api/users/preferences` — Fetch notification preferences.
- `PUT /api/users/preferences` — Update `{ email_enabled, push_enabled, academic_alerts, event_reminders, emergency_alerts, department_only }`.

---

## 4. Admin APIs (`/api/admin`)

All endpoints require `role = 'admin'`.

- `GET /api/admin/dashboard` — Returns user/announcement/event/department/registration counts and 10 latest `audit_logs`.
- `GET /api/admin/users?search=&role=&department_id=&is_active=&page=1&limit=20` — Paginated user list.
- `POST /api/admin/users` — Create user with explicit role `{ email, password, full_name, role, department_id, student_id_number }`.
- `PATCH /api/admin/users/:id` — Update `{ role, department_id, is_active, full_name }`.
- `DELETE /api/admin/users/:id` — Permanently delete user (cannot delete self).
- `GET /api/admin/audit-logs?page=1&limit=25` — Paginated security & admin audit logs.

---

## 5. Department APIs (`/api/departments`)

- `GET /api/departments` — Public. Lists all departments with member, announcement, and event counts.
- `GET /api/departments/:id` — Public. Returns single department details.
- `POST /api/departments` — Admin only. Body: `{ name, code, description, head_name, contact_email }`.
- `PUT /api/departments/:id` — Admin only. Updates department fields.
- `DELETE /api/departments/:id` — Admin only. Deletes department.

---

## 6. Announcement APIs (`/api/announcements`)

- `GET /api/announcements?search=&category=&priority=&department_id=&pinned=&status=&page=1&limit=20`
  - Public/Authenticated. Non-staff users only see `published` announcements.
- `GET /api/announcements/:id` — Returns single announcement with author, department, and attachment metadata.
- `POST /api/announcements` — Faculty or Admin. Body:
```json
{
  "title": "Mid-Semester Exam Schedule",
  "summary": "Timetable published for all CSE semesters.",
  "content": "Full detailed schedule...",
  "category": "exam",
  "priority": "high",
  "department_id": "dept-cse-001",
  "attachment_file_id": null,
  "is_pinned": true,
  "status": "published"
}
```
  Automatically dispatches in-app notifications to matching users when `status = "published"`.
- `PUT /api/announcements/:id` — Author or Admin.
- `DELETE /api/announcements/:id` — Author or Admin.

---

## 7. Event APIs (`/api/events`)

- `GET /api/events?search=&category=&department_id=&status=&upcoming=1&page=1&limit=20`
  - Returns events with `registered_count` and (when authenticated) `my_registration_status`.
- `GET /api/events/:id` — Single event details.
- `POST /api/events` — Faculty or Admin. Body: `{ title, description, location, category, department_id, poster_file_id, start_time, end_time, registration_deadline, max_capacity, status }`.
- `PUT /api/events/:id` — Organizer or Admin.
- `DELETE /api/events/:id` — Organizer or Admin.
- `POST /api/events/:id/register` — Authenticated. Registers current user (validates deadline & `max_capacity`).
- `DELETE /api/events/:id/register` — Authenticated. Cancels registration.
- `GET /api/events/:id/registrations` — Organizer or Admin. Lists registered attendees.

---

## 8. Notification APIs (`/api/notifications`)

All endpoints require authentication.

- `GET /api/notifications?unread_only=1&type=&page=1&limit=20` — Returns user notifications and `meta.unreadCount`.
- `PATCH /api/notifications/:id/read` — Marks single notification as read.
- `PATCH /api/notifications/read-all` — Marks all notifications for the current user as read.
- `DELETE /api/notifications/:id` — Deletes a user notification.
- `POST /api/notifications/broadcast` — Faculty or Admin. Body: `{ title, message, type, priority, target_role, department_id }`.

---

## 9. File Storage APIs (Cloudflare R2) (`/api/files`)

- `POST /api/files/upload` — Authenticated (`multipart/form-data`, rate-limited 30 / 5 min).
  - Fields: `file` (File), `category` (`avatar` | `poster` | `attachment` | `document`), `is_public` (`1` | `0`).
  - Validates size (max 10 MB), MIME type, and binary magic bytes before storing in private R2 bucket.
- `GET /api/files/:id?download=1&token=<accessToken>` — Streams object from R2. Private files require valid authentication (`Authorization` header or `?token=`).
- `DELETE /api/files/:id` — Uploader or Admin. Deletes object from R2 and metadata row from D1.
