# Project Progress

## Phase 0 — Planning

Status: completed. Empty repository was inspected. Architecture, initial technical decisions and unresolved business questions are documented in ARCHITECTURE.md, DECISIONS.md, and OPEN_QUESTIONS.md.

## Phase 1 — Foundation

Status: implemented, partial runtime verification.

- Created npm workspaces, shared package, Next.js app, NestJS app, Prisma schema/initial migration/seed, Docker Compose, environment example, and backup script.
- Prisma schema validation, client generation, API build, and web production build succeeded.
- Docker and PostgreSQL executables are not available in this environment; database connectivity and applying migration were not verified.

## Phase 2 — Authentication

Status: core implemented.

- Argon2id password hashing, environment-created first Superadmin, HTTP-only JWT cookie, login/logout/me, rate limiting, origin checks, live account activation/role lookup, and role guards are implemented.
- Auth unit tests cover valid/invalid/blocked login and expired token. Cookie flow and database-backed blocked-account integration still need a live API/database test harness.

## Phase 3 — Core modules

Status: partial.

- Seed/list/create/update branches and courses; create/edit/block/unblock users; create/update groups with schedule replacement; create/edit/deactivate students; and date-preserving group membership add/leave APIs are implemented.
- Edit forms and activate/deactivate controls exist for core records. Multi-day schedule editing and group membership management UI remain incomplete. Admin student/group writes remain disabled as required.

## Phase 4 — Schedule

Status: partial.

- Validates work windows, break boundaries and same-teacher conflicts; group schedule replacement API keeps old occurrence snapshots intact. An idempotent startup and daily 00:05 Asia/Tashkent scheduler creates current-day occurrences.
- Historical backfill is incomplete for days when the API is unavailable for the full day.

## Phase 5 — Attendance

Status: core implemented.

- Teacher current-day bulk attendance, roster scope, statuses, server 20:00 lock, configurable unresolved pre-start behavior, Superadmin historical correction, reason, atomic audit creation, immutable SQL trigger.
- Individual-save endpoint is represented by a one-entry bulk request. Historical attendance correction UI exists.

## Phase 6 — Dashboards and reports

Status: partial.

- Database-backed dashboard and daily reports with branch/group/course filters, branch/group attendance charts, and missing-submission counts exist; teacher reports scope to assigned lessons.
- Pagination/sorting and exact historical occurrence coverage are incomplete.

## Phase 7 — Notifications and UI

Status: partial.

- Responsive Uzbek login, role navigation, dashboard, attendance entry, searchable/paginated list views, create/edit forms for core records, daily reports, correction screen, immutable audit-log view, notifications list and editable Superadmin policy settings exist.
- Notification mark-read flow, multi-day schedule editor, and group membership UI are incomplete. Recharts charts and reusable shadcn-style Button/Card primitives are integrated; the full shadcn component set is not.

## Phase 8 — Verification and deployment

Status: partial.

- Local PostgreSQL 17 is running on port 5433; additive Prisma migrations were applied without resetting existing records. API and web are running locally on ports 4000 and 3000.
- Workspace TypeScript checks, ESLint, API and web builds, API unit tests, and translation tests pass. Teacher and student login/session flows and student-to-staff API denial were checked against the local API.
- npm install audit reported 23 findings (19 moderate, 4 high); the high-severity transitive findings are in Prisma CLI dependencies (deepmerge-ts and effect). The automatic remediation offered a Prisma 8 major ORM migration; no force upgrade was applied.

## Next work

Complete catalog update/archive APIs and forms, schedule lifecycle and backfill, in-app notifications, branch/group analytics, the full integration test matrix, database/backup verification, and dependency vulnerability remediation.

## Phase 9 — Advanced system upgrade

Status: implemented and locally verified.

- Added Uzbek, Russian, and English language resources, instant language switching, language preference persistence for staff and student accounts, and local language memory for visitors. Date/time formatting continues to use Asia/Tashkent.
- Added dedicated teacher and student login pages, strict teacher role checks, separate Argon2 student credentials and HTTP-only student session, student read-only self-service routes, and teacher-scoped group/student queries.
- Added reduced-motion-aware page, card, button, table, modal, and counter interactions while retaining the existing layout and visual identity.
- Added development-only idempotent demo seed, demo account documentation, demo-mode indicator, and safeguards against overwriting non-demo accounts.
- Added teacher query-scope tests, student isolation tests, cross-role auth tests, and translation key coverage tests.
- Verification: workspace typecheck, lint, test, build passed. Local teacher and student sign-ins succeeded; student access to the staff dashboard returned 401. Demo API metadata returned `demoMode: true`.
