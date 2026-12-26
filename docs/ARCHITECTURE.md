# EDU CRM Architecture and Implementation Plan

## Architecture

Use a TypeScript monorepo with `apps/web` (Next.js App Router) and `apps/api` (NestJS REST API), plus `packages/shared` for shared schemas and types. PostgreSQL is the source of truth, accessed through Prisma migrations and seed scripts. Docker Compose provides local PostgreSQL and application services. The API owns authentication, authorization, validation, business rules, reporting, and audit writes; the browser never decides access rights.

### Domain model

- `User` has one `Role`, password hash, activation state, and optional teacher profile.
- `AdminBranch` assigns admins to branches. Teacher-to-branch eligibility remains policy-configurable because the business rule is unresolved.
- `Teacher`, `Course`, `Student`, `StudentGroup` and `GroupStudent` describe instructional ownership and dated membership history.
- `Schedule` stores recurring weekday/time definitions. `LessonOccurrence` snapshots a dated lesson and relevant group/teacher details, preserving past lesson identity when schedules change.
- `Attendance` is unique per student and lesson occurrence. `AttendanceAuditLog` is append-only and records authenticated actor, before/after status, reason and timestamp.
- `Notification` stores in-app notifications. No external messaging integration is in MVP.

### Authorization and time

NestJS guards establish authenticated identity and role. Domain services enforce branch and group scope on every query and mutation. Teacher attendance checks the server's `Asia/Tashkent` business date and cutoff (20:00); future dates are rejected. Admins cannot change closed or historical attendance. Superadmin corrections require a reason and atomically write attendance and audit log. No cron job is trusted as the authorization boundary.

### Technical decisions

- Store timestamps in UTC; interpret recurring wall-clock schedules and business dates in `Asia/Tashkent`.
- Keep attendance availability before lesson start behind an explicit policy until resolved.
- Keep teacher cross-branch, student multi-course, and admin branch assignment policies configurable.
- Do not auto-convert missing submissions to ABSENT. Do not include room management.
- Use dated group membership and lesson occurrences to preserve historical reporting.
- Do not grant Admin student/group mutations while permission policy is unresolved.

## Implementation plan

1. Foundation: workspace, strict TypeScript configs, Next.js and NestJS apps, shared package, PostgreSQL/Prisma, migrations, seed, Docker Compose, env example.
2. Authentication: Argon2 passwords, secure cookie/session strategy, rate-limited login, logout, role/branch/group guards, protected route shell.
3. Core modules: branches, users, teachers, courses, groups and students with scoped CRUD and historical membership.
4. Schedule: recurring schedules, working-hour/break and teacher-conflict validation, occurrence generation and today's lesson query.
5. Attendance: responsive teacher workflow, individual/bulk transactional save, server-side lock policy, superadmin correction and immutable audit records.
6. Dashboards/reports: live database aggregates and daily reports with role-scoped filters.
7. Notifications/UI: in-app notifications and polished Uzbek responsive UX, loading/empty/error states.
8. Verification/deployment: unit/integration/API/security tests, typecheck/lint/build, API docs, container deployment and backup configuration.

## Risks and dependencies

The business decisions in `OPEN_QUESTIONS.md` remain open and must not be silently fixed in code. Attendance pre-start policy and schedule generation behavior need explicit technical defaults documented in `DECISIONS.md`. Build and test success will only be reported after commands are actually run.
