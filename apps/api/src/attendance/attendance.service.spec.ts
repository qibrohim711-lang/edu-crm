import { AttendanceService } from './attendance.service';
import { businessDate } from '../domain/time';
import { RoleName } from '@prisma/client';

describe('AttendanceService authorization', () => {
  const now = new Date();
  const date = businessDate(now);
  const lesson = { id: 'lesson-1', lessonDate: new Date(`${date}T00:00:00.000Z`), startsAt: new Date(`${date}T04:00:00.000Z`), endsAt: new Date(`${date}T05:00:00.000Z`), teacherId: 'teacher-1', groupId: 'group-1' };
  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date(`${date}T06:00:00.000Z`)));
  afterEach(() => jest.useRealTimers());
  function setup(membershipRows: { studentId: string }[] = [{ studentId: 'student-1' }], teacherId = 'teacher-1', occurrence = lesson) {
    const tx = { attendance: { upsert: jest.fn() } };
    const prisma = {
      lessonOccurrence: { findUnique: jest.fn().mockResolvedValue(occurrence) },
      teacher: { findUnique: jest.fn().mockResolvedValue({ id: teacherId }) },
      groupStudent: { findMany: jest.fn().mockResolvedValue(membershipRows) },
      $transaction: jest.fn(async (fn: (value: typeof tx) => unknown) => fn(tx)),
    };
    return { service: new AttendanceService(prisma as never), prisma, tx };
  }

  it('rejects a teacher outside the assigned lesson group', async () => {
    const { service } = setup([{ studentId: 'student-1' }], 'teacher-other');
    await expect(service.saveBulk({ id: 'other-user', role: RoleName.TEACHER } as never, 'lesson-1', [{ studentId: 'student-1', status: 'PRESENT' }])).rejects.toThrow();
  });

  it('rejects students outside the selected group', async () => {
    const { service } = setup([]);
    await expect(service.saveBulk({ id: 'teacher-user', role: RoleName.TEACHER } as never, 'lesson-1', [{ studentId: 'outside-student', status: 'PRESENT' }])).rejects.toThrow('Tanlangan o‘quvchi');
  });

  it('rejects historical and future attendance dates', async () => {
    const toBusinessDate = (offset: number) => { const value = new Date(`${date}T00:00:00.000Z`); value.setUTCDate(value.getUTCDate() + offset); return value; };
    const old = { ...lesson, lessonDate: toBusinessDate(-1) };
    const future = { ...lesson, lessonDate: toBusinessDate(1) };
    const oldService = setup([{ studentId: 'student-1' }], 'teacher-1', old).service;
    const futureService = setup([{ studentId: 'student-1' }], 'teacher-1', future).service;
    const actor = { id: 'teacher-user', role: RoleName.TEACHER } as never;
    await expect(oldService.saveBulk(actor, 'lesson-1', [{ studentId: 'student-1', status: 'PRESENT' }])).rejects.toThrow('tahrirlash vaqti');
    await expect(futureService.saveBulk(actor, 'lesson-1', [{ studentId: 'student-1', status: 'PRESENT' }])).rejects.toThrow('Kelajakdagi');
  });

  it('rejects duplicate students in a bulk request', async () => {
    const { service } = setup([{ studentId: 'student-1' }, { studentId: 'student-1' }]);
    await expect(service.saveBulk({ id: 'teacher-user', role: RoleName.TEACHER } as never, 'lesson-1', [{ studentId: 'student-1', status: 'PRESENT' }, { studentId: 'student-1', status: 'ABSENT' }])).rejects.toThrow('takrorlangan');
  });

  it('wraps a valid bulk submission in a database transaction', async () => {
    const { service, prisma, tx } = setup();
    await service.saveBulk({ id: 'teacher-user', role: RoleName.TEACHER } as never, 'lesson-1', [{ studentId: 'student-1', status: 'PRESENT' }]);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.attendance.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { studentId_lessonOccurrenceId: { studentId: 'student-1', lessonOccurrenceId: 'lesson-1' } } }));
  });

  it('requires a correction reason and restricts correction to superadmin', async () => {
    const { service } = setup();
    await expect(service.correct({ id: 'teacher-user', role: RoleName.TEACHER } as never, 'a1', 'ABSENT', 'x')).rejects.toThrow('Faqat superadmin');
    await expect(service.correct({ id: 'root', role: RoleName.SUPERADMIN } as never, 'a1', 'ABSENT', '  ')).rejects.toThrow('majburiy');
  });

  it('writes the historical correction and audit record in one transaction', async () => {
    const current = { id: 'attendance-1', studentId: 'student-1', status: 'PRESENT', lessonOccurrence: { lessonDate: lesson.lessonDate } };
    const tx = { attendance: { findUnique: jest.fn().mockResolvedValue(current), update: jest.fn().mockResolvedValue({ id: 'attendance-1', status: 'ABSENT' }) }, attendanceAuditLog: { create: jest.fn() }, notification: { create: jest.fn() } };
    const prisma = { $transaction: jest.fn(async (callback: (value: typeof tx) => unknown) => callback(tx)) };
    const service = new AttendanceService(prisma as never);
    await service.correct({ id: 'root-user', role: RoleName.SUPERADMIN } as never, 'attendance-1', 'ABSENT', 'O‘quvchi noto‘g‘ri belgilangan');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.attendanceAuditLog.create).toHaveBeenCalledWith({ data: expect.objectContaining({ actorUserId: 'root-user', studentId: 'student-1', attendanceId: 'attendance-1', previousStatus: 'PRESENT', newStatus: 'ABSENT', reason: 'O‘quvchi noto‘g‘ri belgilangan' }) });
    expect(tx.notification.create).toHaveBeenCalledTimes(1);
  });
});
