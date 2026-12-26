# Open Questions

These business decisions are unresolved. Keep implementation policies extensible and do not invent answers.

1. Which weekday is the weekly day off?
2. Is standard lesson duration 60, 90, or 120 minutes?
3. Can a teacher mark attendance before the lesson starts?
4. Can one teacher work in multiple branches?
5. Can one admin manage multiple branches? (The specification permits multiple assignments; confirm whether that is the intended business rule.)
6. Can one student attend multiple courses simultaneously?
7. If attendance is not submitted by end of day, should the system automatically mark ABSENT or leave it unsubmitted? The MVP must leave it unsubmitted unless decided otherwise.
8. Can Admin create/edit students and groups, or is that reserved for Superadmin? The MVP must not silently grant these permissions.
9. Should rooms be included in scheduling? The MVP excludes room management.

## Technical handling while unanswered

Represent lesson duration and attendance timing as configurable policy. Keep teacher branch policy and student course membership flexible. Preserve explicit attendance submission state; never infer absence from missing submission. Keep authorization policy extensible without granting unresolved Admin mutations.

`TEACHER_CROSS_BRANCH_POLICY=UNSET` blocks adding a teacher to a second active branch until the owner chooses ALLOW or DENY. The API checks this policy when a new cross-branch assignment is created.
