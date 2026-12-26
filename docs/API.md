# API

Base path: /api. Responses wrap successful values as { "data": ... }. Validation errors use NestJS HTTP errors. Swagger is served at /api/docs.

## Authentication

- POST /auth/login — username/password; sets an HTTP-only, SameSite=Lax session cookie.
- POST /auth/logout — clears cookie.
- GET /auth/me — current database-backed identity.

## Core routes

- GET/POST/PATCH /branches — list in authorized scope; create/update is Superadmin-only.
- GET/POST/PATCH /courses — list/create/update; writes are Superadmin-only.
- GET/POST/PATCH /users and PATCH /users/:id/status — role-scoped listing; Superadmin can create/edit Admin/Teacher and block/unblock.
- GET/POST/PATCH /groups — scoped list; Superadmin create/update includes recurring schedules.
- GET/POST/PATCH /students and POST/DELETE /students/:studentId/groups/:groupId — scoped read; Superadmin writes preserve dated group membership. Admin mutation stays disabled.
- GET /dashboard — database aggregates for the authenticated role.
- GET /attendance/today, GET /attendance/lessons/:lessonId/students — role-scoped lesson and roster data.
- POST /attendance/bulk — teacher bulk upsert for assigned group on current business date before 20:00.
- GET /attendance/history?date=YYYY-MM-DD and PATCH /attendance/:attendanceId/correction — Superadmin only; correction requires a reason.
- GET /reports/daily?date=YYYY-MM-DD&branchId=&groupId=&courseId=&teacherId= — role-scoped daily report; teacher identity is forced to the authenticated teacher.
- GET /notifications, GET /audit-logs, GET /settings, PATCH /settings/:key — own notices; Superadmin audit and global policy settings.

All mutating requests require an Origin matching WEB_ORIGIN. DTO validation rejects unknown fields. Login is rate limited; a global API rate limit also applies.

## Current API coverage limits

The MVP does not yet expose full multi-day schedule editing and group membership management UI, Admin student/group mutation, notification read-state updates, or server-side pagination. See PROJECT_PROGRESS.md for remaining verification and operational gaps.
