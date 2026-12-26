# Permissions

| Capability | Superadmin | Admin | Teacher |
| --- | --- | --- | --- |
| Branch scope | All | Assigned branches only | Branches of assigned groups |
| Groups/students read | All | Assigned branches | Assigned groups only |
| Create groups/students | Yes | Disabled pending decision | No |
| Create Admin/Teacher | Yes | No | No |
| Change account active state | Yes | No | No |
| Today's lessons/attendance read | All branches | Assigned branches | Assigned groups |
| Mark attendance | Can correct through correction route | No | Assigned group, current day, before 20:00 |
| Closed/historical correction | Yes, reason required | No | No |
| Reports | All branches | Assigned branches | Assigned groups |
| Audit logs/global settings | Yes | No | No |

The API loads the current user role and activation state from PostgreSQL, applies role guards, and scopes branch/group queries in services. Frontend navigation is only a convenience. Admin student/group create/edit permissions remain disabled. Teacher cross-branch work is structurally possible through group assignments and has not been made a separate branch permission decision.
