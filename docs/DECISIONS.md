# Technical Decisions

- Monorepo: `apps/web`, `apps/api`, `packages/shared`, `docs`.
- PostgreSQL and Prisma are authoritative for persistent data; migrations are committed and seed data contains only roles, specified branches/courses and environment-configured initial Superadmin.
- Authentication uses Argon2 password hashes and secure HTTP-only cookies with server-side permission checks. Exact session implementation will be recorded during foundation.
- All business dates and recurring schedule times use `Asia/Tashkent`; persist actual instants in UTC where applicable.
- Attendance is attached to a dated lesson occurrence and unique by student plus occurrence.
- Bulk attendance and Superadmin correction plus audit write run in database transactions.
- Attendance audit rows are append-only in application APIs. Corrections require a nonempty reason and take actor identity from the authenticated request.
- Missing attendance remains unsubmitted. No automatic ABSENT marking.
- No room management, student/parent portal, finance, Telegram, or SMS in MVP.
- Student/group Admin mutation permissions are disabled pending business decision.
- The implementation will not assume a weekly day off or fixed lesson duration.
- When a teacher already has active groups in one branch, assigning another group in a different branch is blocked while `TEACHER_CROSS_BRANCH_POLICY` is `UNSET`; `ALLOW` or `DENY` must be an explicit business configuration.
