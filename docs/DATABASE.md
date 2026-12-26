# Database

PostgreSQL schema is in apps/api/prisma/schema.prisma; the initial migration is committed under apps/api/prisma/migrations.

## Main relationships

- A User has one Role; a teacher user has one Teacher profile. Admin branch assignments are represented by AdminBranch.
- Courses are global. Groups each have one branch, course, and teacher. Teacher course specializations use TeacherCourse.
- GroupStudent rows have join/leave dates. Leaving a group updates leftAt; historical membership is retained.
- Schedule stores recurring weekday and wall-clock times. LessonOccurrence stores a dated copy of group, branch, teacher, course, start and end information. Attendance points to this occurrence.
- Attendance is unique on (studentId, lessonOccurrenceId). AttendanceAuditLog is append-only in the API and protected from SQL UPDATE/DELETE by a PostgreSQL trigger in the initial migration.
- In-app notices are stored in Notification.
- SystemSetting stores Superadmin-selected policy values, with the authenticated actor and last update timestamp.

## Migrations and seed

The schema uses UUID primary keys, foreign keys, soft-delete timestamps for mutable catalog records, and indexes for scope/date lookups. Seed data includes only the three requested roles, branches, courses, and an optional environment-created Superadmin. No sample students or teachers are inserted.

Attendance status changes and audit writes use a Prisma transaction. Group plus schedule creation also uses a serializable transaction after time/conflict checks.

## Historical data

Lesson occurrences snapshot the values used by attendance and reporting. Group membership carries join/leave timestamps. Physical deletion of attendance is not exposed. Superadmin correction updates the current attendance row and adds an immutable audit record in one transaction.
