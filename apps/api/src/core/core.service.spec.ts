import { Language, RoleName } from '@prisma/client';
import { CoreService } from './core.service';

describe('CoreService teacher isolation', () => {
  const teacherUser = { id: 'user-teacher-1', role: RoleName.TEACHER, username: 'teacher-1', firstName: 'Test', lastName: 'Teacher', preferredLanguage: Language.UZ, isDemo: false };

  it('limits teacher group queries to the authenticated teacher assignment', async () => {
    const findMany = jest.fn().mockResolvedValueOnce([{ branchId: 'branch-own' }]).mockResolvedValueOnce([]);
    const findUnique = jest.fn().mockResolvedValue({ id: 'teacher-own' });
    const service = new CoreService({ studentGroup: { findMany }, teacher: { findUnique } } as never, {} as never);

    await service.groups(teacherUser);

    expect(findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({ where: expect.objectContaining({ teacherId: 'teacher-own', branchId: { in: ['branch-own'] } }) }));
  });

  it('limits teacher student roster queries to active memberships in assigned groups', async () => {
    const branchFindMany = jest.fn().mockResolvedValue([{ branchId: 'branch-own' }]);
    const findUnique = jest.fn().mockResolvedValue({ id: 'teacher-own' });
    const studentFindMany = jest.fn().mockResolvedValue([]);
    const service = new CoreService({ studentGroup: { findMany: branchFindMany }, teacher: { findUnique }, student: { findMany: studentFindMany } } as never, {} as never);

    await service.students(teacherUser);

    expect(studentFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ memberships: { some: { group: { teacherId: 'teacher-own' }, leftAt: null } } }),
      include: expect.objectContaining({ memberships: expect.objectContaining({ where: { leftAt: null, group: { teacherId: 'teacher-own' } } }) }),
    }));
  });
});
