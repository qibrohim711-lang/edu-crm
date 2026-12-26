# Demo accounts

These fictional accounts are for development only. The demo seed refuses to run unless `NODE_ENV=development` and `ENABLE_DEMO_SEED=true`. Demo staff and student accounts are blocked by the API whenever `NODE_ENV` is not `development`. The seed never updates the password or data of an existing non-demo account; it stops if a username or demo group name collides with a real record.

## Usernames

- Superadmin: `demo-superadmin`
- Admins: `demo-admin-01` through `demo-admin-03`
- Teachers: `demo-teacher-01` through `demo-teacher-09`
- Students: `demo-student-01` through `demo-student-60`

## Configure and run the seed

Set four distinct passwords in the untracked root `.env` file or in the process environment:

- `DEMO_SUPERADMIN_PASSWORD`
- `DEMO_ADMIN_PASSWORD`
- `DEMO_TEACHER_PASSWORD`
- `DEMO_STUDENT_PASSWORD`

Each password must contain at least 16 characters. Do not commit `.env` or publish these values.

```powershell
$env:ENABLE_DEMO_SEED = 'true'
npm run db:demo-seed -w @edu-crm/api
Remove-Item Env:ENABLE_DEMO_SEED
```

The seed is idempotent. It keeps the three existing branches and three courses, creates 12 `DEMO-*` groups with two weekly lessons each, attaches five fictional students per group, creates 84 days of historical lesson occurrences and attendance, and adds one welcome notification per student. It also sets the database demo-mode flag, which the UI displays only while the API runs in development.
