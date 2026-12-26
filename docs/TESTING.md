# Testing

Run npm test for API unit tests. Current tests cover valid/invalid/blocked login, expired tokens, Tashkent date/cutoff boundaries, allowed work windows and break rejection, teacher/group isolation, membership rejection, duplicate bulk entries, transaction use, Superadmin-only correction, audit creation, and required reason.

TypeScript checks: npm run typecheck. Production compilation: npm run build.

The current automated suite is not yet the full requested integration/API/security matrix. Authentication cookie lifecycle, blocked login, branch isolation, Prisma transaction rollback, PostgreSQL migration execution, schedule conflicts under concurrent writers, and complete 09:00/12:00/14:00/20:00 API boundary tests still need a live PostgreSQL integration test environment. No unrun tests are reported as passing.
