# Attendance rules

- Statuses: PRESENT, ABSENT, LATE, EXCUSED. Unique student/lesson occurrence prevents duplicates.
- A recurring schedule is materialized as a dated LessonOccurrence; attendance never points only to a weekly definition.
- Teacher changes are accepted only when the occurrence date equals the server's Asia/Tashkent date and local time is before 20:00. At exactly 20:00 the endpoint rejects edits. Future and previous dates are rejected.
- The server checks the authenticated teacher against occurrence teacher and validates every requested student against dated group membership. Bulk upserts use a database transaction.
- Admin is read-only for attendance. Superadmin corrections require a non-empty reason, use server identity, atomically update attendance and append audit history.
- No submission is left unsubmitted; it is never converted to ABSENT automatically.
- Attendance before lesson start remains a business decision. ATTENDANCE_PRESTART_POLICY=UNSET blocks a pre-start submission with an explicit configuration error; set ALLOW or DENY only after the business decision.
- Current lesson occurrences are generated idempotently at application startup and by a daily 00:05 Asia/Tashkent job; today's lesson query is an idempotent fallback. There is no historical backfill for days when the API remains down all day; this is tracked in PROJECT_PROGRESS.md.
- Lesson schedule validation accepts only 09:00–12:00 and 14:00–20:00 and rejects same-teacher overlap.
