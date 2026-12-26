import { StudentService } from './student.service';

describe('Student portal isolation', () => {
  it('loads profile, groups and attendance using only the authenticated student id', async () => {
    const student = {
      id: 'student-1', firstName: 'Demo', lastName: 'Student', phone: null, parentPhone: null,
      branch: { id: 'branch-1', name: 'Tinchlik' }, preferredLanguage: 'UZ',
      memberships: [{ group: { id: 'group-1', name: 'DEMO-FE-01', branchId: 'branch-1', course: { id: 'course-1', name: 'Frontend' }, teacher: { user: { firstName: 'Demo', lastName: 'Teacher' } }, schedules: [] } }],
      attendance: [], notifications: [],
    };
    const findFirst = jest.fn().mockResolvedValue(student);
    const groupBy = jest.fn().mockResolvedValue([{ status: 'PRESENT', _count: { _all: 1 } }]);
    const service = new StudentService({ student: { findFirst }, attendance: { groupBy } } as never);
    const response = await service.dashboard('student-1');
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'student-1', isActive: true, deletedAt: null } }));
    expect(groupBy).toHaveBeenCalledWith({ by: ['status'], where: { studentId: 'student-1' }, _count: { _all: true } });
    expect(response.data.profile.id).toBe('student-1');
    expect(response.data.groups.map((group) => group.id)).toEqual(['group-1']);
    expect(JSON.stringify(response)).not.toContain('student-2');
  });
});
