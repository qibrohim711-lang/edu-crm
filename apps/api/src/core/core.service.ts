import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Language, RoleName, Weekday } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuthUser } from '../auth/auth.types';
import { AttendanceService } from '../attendance/attendance.service';
import { PrismaService } from '../prisma/prisma.module';
import { validateLessonWindow } from '../domain/time';

@Injectable()
export class CoreService {
  constructor(private readonly prisma: PrismaService, private readonly attendanceService: AttendanceService) {}
  private async allowedBranches(user: AuthUser): Promise<string[] | null> {
    if (user.role === RoleName.SUPERADMIN) return null;
    if (user.role === RoleName.ADMIN) return (await this.prisma.adminBranch.findMany({ where: { userId: user.id }, select: { branchId: true } })).map((x) => x.branchId);
    return (await this.prisma.studentGroup.findMany({ where: { teacher: { userId: user.id }, deletedAt: null }, select: { branchId: true }, distinct: ['branchId'] })).map((x) => x.branchId);
  }
  async branches(user: AuthUser) {
    const ids = await this.allowedBranches(user);
    return { data: await this.prisma.branch.findMany({ where: { deletedAt: null, ...(ids ? { id: { in: ids } } : {}) }, orderBy: { name: 'asc' } }) };
  }
  async createBranch(name: string) {
    if (!name.trim()) throw new BadRequestException('Filial nomi majburiy');
    return { data: await this.prisma.branch.create({ data: { name: name.trim() } }) };
  }
  async updateBranch(id: string, input: { name?: string; isActive?: boolean }) {
    if (!(await this.prisma.branch.findFirst({ where: { id, deletedAt: null } }))) throw new NotFoundException('Filial topilmadi');
    return { data: await this.prisma.branch.update({ where: { id }, data: { ...(input.name ? { name: input.name.trim() } : {}), ...(input.isActive === undefined ? {} : { isActive: input.isActive }) } }) };
  }
  async courses() { return { data: await this.prisma.course.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }) }; }
  async createCourse(name: string, description?: string) {
    return { data: await this.prisma.course.create({ data: { name: name.trim(), description: description?.trim() || null } }) };
  }
  async updateCourse(id: string, input: { name?: string; description?: string | null; isActive?: boolean }) {
    if (!(await this.prisma.course.findFirst({ where: { id, deletedAt: null } }))) throw new NotFoundException('Kurs topilmadi');
    return { data: await this.prisma.course.update({ where: { id }, data: { ...(input.name ? { name: input.name.trim() } : {}), ...(input.description === undefined ? {} : { description: input.description?.trim() || null }), ...(input.isActive === undefined ? {} : { isActive: input.isActive }) } }) };
  }
  async createUser(input: { username: string; password: string; firstName: string; lastName: string; phone?: string; role: RoleName; branchIds?: string[]; courseIds?: string[] }) {
    if (input.role !== RoleName.ADMIN && input.role !== RoleName.TEACHER) throw new ForbiddenException('Superadmin hisobini API orqali yaratib bo‘lmaydi');
    if (input.role === RoleName.ADMIN && !(input.branchIds?.length)) throw new BadRequestException('Admin uchun kamida bitta filial tayinlang');
    if (input.role === RoleName.TEACHER && input.branchIds?.length) throw new BadRequestException('O‘qituvchi filiallari guruh tayinlovlaridan olinadi');
    const hash = await argon2.hash(input.password, { type: argon2.argon2id });
    return { data: await this.prisma.$transaction(async (tx) => {
      const role = await tx.role.findUniqueOrThrow({ where: { name: input.role } });
      const created = await tx.user.create({ data: { username: input.username.trim(), passwordHash: hash, firstName: input.firstName.trim(), lastName: input.lastName.trim(), phone: input.phone, roleId: role.id, ...(input.role === RoleName.TEACHER ? { teacher: { create: { specialties: { create: (input.courseIds ?? []).map((courseId) => ({ courseId })) } } } } : {}), ...(input.role === RoleName.ADMIN ? { adminBranches: { create: input.branchIds!.map((branchId) => ({ branchId })) } } : {}) }, select: { id: true, username: true, firstName: true, lastName: true, phone: true, isActive: true, role: { select: { name: true } }, teacher: { select: { id: true } }, adminBranches: { select: { branchId: true } } } });
      return created;
    }) };
  }
  async listUsers(user: AuthUser) {
    if (user.role === RoleName.TEACHER) throw new ForbiddenException();
    const branchIds = await this.allowedBranches(user);
    const rows = await this.prisma.user.findMany({ where: { deletedAt: null, ...(user.role === RoleName.ADMIN ? { OR: [{ teacher: { groups: { some: { branchId: { in: branchIds ?? [] } } } } }, { adminBranches: { some: { branchId: { in: branchIds ?? [] } } } }] } : {}) }, select: { id: true, username: true, firstName: true, lastName: true, phone: true, isActive: true, role: { select: { name: true } }, teacher: { select: { id: true, specialties: { select: { courseId: true } }, groups: { where: user.role === RoleName.ADMIN ? { branchId: { in: branchIds ?? [] } } : undefined, select: { id: true, name: true, branchId: true } } } }, adminBranches: { where: user.role === RoleName.ADMIN ? { branchId: { in: branchIds ?? [] } } : undefined, select: { branchId: true, branch: { select: { name: true } } } } }, orderBy: [{ role: { name: 'asc' } }, { lastName: 'asc' }] });
    return { data: rows };
  }
  async setUserActive(id: string, isActive: boolean) {
    if (!(await this.prisma.user.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundException();
    return { data: await this.prisma.user.update({ where: { id }, data: { isActive }, select: { id: true, username: true, isActive: true } }) };
  }
  async updateUser(id: string, input: { username?: string; firstName?: string; lastName?: string; phone?: string | null; password?: string; branchIds?: string[]; courseIds?: string[] }) {
    const data = { ...(input.username ? { username: input.username.trim() } : {}), ...(input.firstName ? { firstName: input.firstName.trim() } : {}), ...(input.lastName ? { lastName: input.lastName.trim() } : {}), ...(input.phone === undefined ? {} : { phone: input.phone?.trim() || null }), ...(input.password ? { passwordHash: await argon2.hash(input.password, { type: argon2.argon2id }) } : {}) };
    const current = await this.prisma.user.findFirst({ where: { id, deletedAt: null }, include: { role: true, teacher: true } });
    if (!current) throw new NotFoundException('Foydalanuvchi topilmadi');
    if (input.branchIds !== undefined && current.role.name !== RoleName.ADMIN) throw new BadRequestException('Filial biriktirish faqat Admin hisobiga tegishli');
    if (input.courseIds !== undefined && current.role.name !== RoleName.TEACHER) throw new BadRequestException('Kurs mutaxassisligi faqat Teacher hisobiga tegishli');
    if (input.branchIds && !input.branchIds.length) throw new BadRequestException('Admin kamida bitta filialga biriktirilishi kerak');
    return { data: await this.prisma.$transaction(async (tx) => {
      if (input.branchIds) {
        await tx.adminBranch.deleteMany({ where: { userId: id } });
        await tx.adminBranch.createMany({ data: input.branchIds.map((branchId) => ({ userId: id, branchId })) });
      }
      if (input.courseIds) {
        if (!current.teacher) throw new BadRequestException('Teacher profili topilmadi');
        const dependentGroup = await tx.studentGroup.findFirst({ where: { teacherId: current.teacher.id, courseId: { notIn: input.courseIds }, isActive: true, deletedAt: null } });
        if (dependentGroup) throw new BadRequestException('Avval o‘qituvchining amaldagi guruhlarini boshqa mutaxassisga o‘tkazing');
        await tx.teacherCourse.deleteMany({ where: { teacherId: current.teacher.id } });
        if (input.courseIds.length) await tx.teacherCourse.createMany({ data: input.courseIds.map((courseId) => ({ teacherId: current.teacher!.id, courseId })) });
      }
      return tx.user.update({ where: { id }, data, select: { id: true, username: true, firstName: true, lastName: true, phone: true, isActive: true, role: { select: { name: true } } } });
    }) };
  }
  async groups(user: AuthUser) {
    const branchIds = await this.allowedBranches(user);
    const teacher = user.role === RoleName.TEACHER ? await this.prisma.teacher.findUnique({ where: { userId: user.id } }) : null;
    const rows = await this.prisma.studentGroup.findMany({ where: { deletedAt: null, ...(branchIds ? { branchId: { in: branchIds } } : {}), ...(teacher ? { teacherId: teacher.id } : {}) }, include: { branch: true, course: true, teacher: { include: { user: { select: { firstName: true, lastName: true } } } }, memberships: { where: { leftAt: null }, include: { student: true } }, schedules: { where: { isActive: true } } }, orderBy: [{ branch: { name: 'asc' } }, { name: 'asc' }] });
    return { data: rows.map(({ teacher: t, memberships, ...g }) => ({ ...g, teacher: { id: t.id, firstName: t.user.firstName, lastName: t.user.lastName }, students: memberships.map((m) => m.student) })) };
  }
  async createGroup(input: { name: string; branchId: string; courseId: string; teacherId: string; students?: string[]; schedules: { weekday: Weekday; startTime: string; endTime: string }[] }) {
    if (!input.schedules.length) throw new BadRequestException('Guruhga kamida bitta dars jadvali kerak');
    for (const s of input.schedules) if (!validateLessonWindow(s.startTime, s.endTime)) throw new BadRequestException('Dars vaqti ish soati yoki tanaffus qoidalariga mos emas');
    for (let i = 0; i < input.schedules.length; i++) for (let j = i + 1; j < input.schedules.length; j++) {
      const a = input.schedules[i], b = input.schedules[j];
      if (a.weekday === b.weekday && a.startTime < b.endTime && b.startTime < a.endTime) throw new BadRequestException('Yangi guruh jadvalida darslar ustma-ust tushdi');
    }
    const teacher = await this.prisma.teacher.findUnique({ where: { id: input.teacherId }, include: { user: true, specialties: true } });
    if (!teacher || !teacher.user.isActive) throw new BadRequestException('Faol o‘qituvchi topilmadi');
    if (!teacher.specialties.some((specialty) => specialty.courseId === input.courseId)) throw new BadRequestException('O‘qituvchi ushbu kurs bo‘yicha mutaxassis sifatida tayinlanmagan');
    const [branch, course, studentCount] = await Promise.all([
      this.prisma.branch.findFirst({ where: { id: input.branchId, isActive: true, deletedAt: null } }),
      this.prisma.course.findFirst({ where: { id: input.courseId, isActive: true, deletedAt: null } }),
      input.students?.length ? this.prisma.student.count({ where: { id: { in: input.students }, branchId: input.branchId, isActive: true, deletedAt: null } }) : Promise.resolve(0),
    ]);
    if (!branch || !course) throw new BadRequestException('Faol filial yoki kurs topilmadi');
    if (studentCount !== (input.students?.length ?? 0)) throw new BadRequestException('O‘quvchilar filialga mos emas yoki takrorlangan');
    await this.assertTeacherBranchPolicy(input.teacherId, input.branchId);
    return { data: await this.prisma.$transaction(async (tx) => {
      for (const s of input.schedules) {
        const conflicts = await tx.schedule.findMany({ where: { teacherId: input.teacherId, weekday: s.weekday, isActive: true, deletedAt: null, startTime: { lt: s.endTime }, endTime: { gt: s.startTime } } });
        if (conflicts.length) throw new BadRequestException('O‘qituvchining jadvalida to‘qnashuv bor');
      }
      const group = await tx.studentGroup.create({ data: { name: input.name.trim(), branchId: input.branchId, courseId: input.courseId, teacherId: input.teacherId } });
      for (const schedule of input.schedules) await tx.schedule.create({ data: { ...schedule, branchId: input.branchId, courseId: input.courseId, teacherId: input.teacherId, groupId: group.id } });
      for (const studentId of input.students ?? []) await tx.groupStudent.create({ data: { groupId: group.id, studentId } });
      return group;
    }, { isolationLevel: 'Serializable' }) };
  }
  async updateGroup(id: string, input: { name?: string; courseId?: string; teacherId?: string; isActive?: boolean; schedules?: { weekday: Weekday; startTime: string; endTime: string }[] }) {
    const current = await this.prisma.studentGroup.findFirst({ where: { id, deletedAt: null } });
    if (!current) throw new NotFoundException('Guruh topilmadi');
    const courseId = input.courseId ?? current.courseId;
    const teacherId = input.teacherId ?? current.teacherId;
    const teacher = await this.prisma.teacher.findUnique({ where: { id: teacherId }, include: { user: true, specialties: true } });
    if (!teacher || !teacher.user.isActive || !teacher.specialties.some((item) => item.courseId === courseId)) throw new BadRequestException('Faol o‘qituvchi va kurs mutaxassisligi mos bo‘lishi kerak');
    if (input.teacherId && input.teacherId !== current.teacherId) await this.assertTeacherBranchPolicy(teacherId, current.branchId, id);
    if (input.schedules) {
      if (!input.schedules.length) throw new BadRequestException('Kamida bitta jadval qoldiring');
      for (const schedule of input.schedules) if (!validateLessonWindow(schedule.startTime, schedule.endTime)) throw new BadRequestException('Dars vaqti ish soati yoki tanaffus qoidalariga mos emas');
      for (let i = 0; i < input.schedules.length; i++) for (let j = i + 1; j < input.schedules.length; j++) {
        const a = input.schedules[i], b = input.schedules[j];
        if (a.weekday === b.weekday && a.startTime < b.endTime && b.startTime < a.endTime) throw new BadRequestException('Yangi guruh jadvalida darslar ustma-ust tushdi');
      }
    }
    const effectiveSchedules = input.schedules ?? await this.prisma.schedule.findMany({ where: { groupId: id, deletedAt: null }, select: { weekday: true, startTime: true, endTime: true } });
    return { data: await this.prisma.$transaction(async (tx) => {
      const activeAfter = input.isActive ?? current.isActive;
      if (activeAfter) for (const schedule of effectiveSchedules) {
        const conflict = await tx.schedule.findFirst({ where: { teacherId, weekday: schedule.weekday, isActive: true, deletedAt: null, groupId: { not: id }, startTime: { lt: schedule.endTime }, endTime: { gt: schedule.startTime } } });
        if (conflict) throw new BadRequestException('O‘qituvchining jadvalida to‘qnashuv bor');
      }
      const updated = await tx.studentGroup.update({ where: { id }, data: { ...(input.name ? { name: input.name.trim() } : {}), courseId, teacherId, ...(input.isActive === undefined ? {} : { isActive: input.isActive }) } });
      if (input.schedules) {
        await tx.schedule.updateMany({ where: { groupId: id, isActive: true, deletedAt: null }, data: { isActive: false, deletedAt: new Date() } });
        for (const schedule of input.schedules) await tx.schedule.create({ data: { ...schedule, isActive: activeAfter, branchId: current.branchId, groupId: id, teacherId, courseId } });
      } else {
        await tx.schedule.updateMany({ where: { groupId: id, deletedAt: null }, data: { teacherId, courseId, ...(input.isActive === undefined ? {} : { isActive: input.isActive }) } });
      }
      return updated;
    }, { isolationLevel: 'Serializable' }) };
  }
  async students(user: AuthUser) {
    const branchIds = await this.allowedBranches(user);
    const teacher = user.role === RoleName.TEACHER ? await this.prisma.teacher.findUnique({ where: { userId: user.id } }) : null;
    const data = await this.prisma.student.findMany({
      where: {
        deletedAt: null,
        ...(branchIds ? { branchId: { in: branchIds } } : {}),
        ...(teacher ? { memberships: { some: { group: { teacherId: teacher.id }, leftAt: null } } } : {}),
      },
      include: {
        branch: { select: { id: true, name: true } },
        memberships: { where: { leftAt: null, ...(teacher ? { group: { teacherId: teacher.id } } : {}) }, include: { group: { select: { id: true, name: true, course: { select: { name: true } } } } } },
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
    return { data };
  }
  async createStudent(input: { firstName: string; lastName: string; phone?: string; parentPhone?: string; branchId: string; groupId: string }) {
    return { data: await this.prisma.$transaction(async (tx) => {
      const group = await tx.studentGroup.findFirst({ where: { id: input.groupId, branchId: input.branchId, isActive: true, deletedAt: null } });
      if (!group) throw new BadRequestException('Guruh ushbu filialga tegishli emas');
      const student = await tx.student.create({ data: { firstName: input.firstName.trim(), lastName: input.lastName.trim(), phone: input.phone, parentPhone: input.parentPhone, branchId: input.branchId } });
      await tx.groupStudent.create({ data: { groupId: group.id, studentId: student.id } });
      return student;
    }) };
  }
  async updateStudent(id: string, input: { firstName?: string; lastName?: string; phone?: string | null; parentPhone?: string | null; isActive?: boolean }) {
    if (!(await this.prisma.student.findFirst({ where: { id, deletedAt: null } }))) throw new NotFoundException('O‘quvchi topilmadi');
    return { data: await this.prisma.student.update({ where: { id }, data: { ...(input.firstName ? { firstName: input.firstName.trim() } : {}), ...(input.lastName ? { lastName: input.lastName.trim() } : {}), ...(input.phone === undefined ? {} : { phone: input.phone?.trim() || null }), ...(input.parentPhone === undefined ? {} : { parentPhone: input.parentPhone?.trim() || null }), ...(input.isActive === undefined ? {} : { isActive: input.isActive }) } }) };
  }
  async addStudentToGroup(studentId: string, groupId: string) {
    return { data: await this.prisma.$transaction(async (tx) => {
      const [student, group] = await Promise.all([tx.student.findFirst({ where: { id: studentId, deletedAt: null, isActive: true } }), tx.studentGroup.findFirst({ where: { id: groupId, deletedAt: null, isActive: true } })]);
      if (!student || !group || student.branchId !== group.branchId) throw new BadRequestException('O‘quvchi va guruh bir filialda bo‘lishi kerak');
      const current = await tx.groupStudent.findFirst({ where: { studentId, groupId, leftAt: null } });
      if (current) throw new BadRequestException('O‘quvchi allaqachon guruhda');
      return tx.groupStudent.create({ data: { studentId, groupId } });
    }) };
  }
  async removeStudentFromGroup(studentId: string, groupId: string) {
    const membership = await this.prisma.groupStudent.findFirst({ where: { studentId, groupId, leftAt: null } });
    if (!membership) throw new NotFoundException('Faol a’zolik topilmadi');
    return { data: await this.prisma.groupStudent.update({ where: { id: membership.id }, data: { leftAt: new Date() } }) };
  }
  async dashboard(user: AuthUser) {
    await this.attendanceService.ensureTodayOccurrences();
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const branches = await this.allowedBranches(user);
    const branchWhere = branches ? { branchId: { in: branches } } : {};
    if (user.role === RoleName.TEACHER) {
      const teacher = await this.prisma.teacher.findUnique({ where: { userId: user.id } });
      const groups = await this.prisma.studentGroup.count({ where: { teacherId: teacher?.id, isActive: true, deletedAt: null } });
      const daily = await this.prisma.lessonOccurrence.findMany({ where: { lessonDate: new Date(`${date}T00:00:00.000Z`), teacherId: teacher?.id }, include: { attendance: true } });
      return { data: { role: user.role, groups, lessons: daily.length, submittedLessons: daily.filter((l) => l.attendance.length > 0).length, today: date } };
    }
    const [teacherCount, studentCount, activeGroups, branchesCount, lessons] = await Promise.all([
      this.prisma.teacher.count({ where: { user: { isActive: true, deletedAt: null }, ...(user.role === RoleName.ADMIN ? { groups: { some: branchWhere } } : {}) } }),
      this.prisma.student.count({ where: { ...branchWhere, isActive: true, deletedAt: null } }),
      this.prisma.studentGroup.count({ where: { ...branchWhere, isActive: true, deletedAt: null } }),
      user.role === RoleName.SUPERADMIN ? this.prisma.branch.count({ where: { deletedAt: null } }) : Promise.resolve(branches?.length ?? 0),
      this.prisma.lessonOccurrence.findMany({ where: { lessonDate: new Date(`${date}T00:00:00.000Z`), ...branchWhere }, include: { attendance: true } }),
    ]);
    const countStatus = (status: string) => lessons.reduce((n, lesson) => n + lesson.attendance.filter((a) => a.status === status).length, 0);
    const byBranch = new Map<string, { branch: string; present: number; absent: number; late: number; excused: number }>();
    const byGroup = new Map<string, { group: string; present: number; absent: number; late: number; excused: number }>();
    for (const lesson of lessons) {
      const branchRow = byBranch.get(lesson.branchId) ?? { branch: lesson.branchName, present: 0, absent: 0, late: 0, excused: 0 };
      const groupRow = byGroup.get(lesson.groupId) ?? { group: lesson.groupName, present: 0, absent: 0, late: 0, excused: 0 };
      for (const entry of lesson.attendance) {
        branchRow[entry.status.toLowerCase() as 'present' | 'absent' | 'late' | 'excused']++;
        groupRow[entry.status.toLowerCase() as 'present' | 'absent' | 'late' | 'excused']++;
      }
      byBranch.set(lesson.branchId, branchRow);
      byGroup.set(lesson.groupId, groupRow);
    }
    const incomplete = await Promise.all(lessons.map(async (lesson) => {
      const students = await this.prisma.groupStudent.count({ where: { groupId: lesson.groupId, joinedAt: { lte: lesson.endsAt }, OR: [{ leftAt: null }, { leftAt: { gte: lesson.lessonDate } }] } });
      return lesson.attendance.length < students;
    }));
    const unsubmittedLessons = incomplete.filter(Boolean).length;
    return { data: { role: user.role, branches: branchesCount, teachers: teacherCount, students: studentCount, activeGroups, lessons: lessons.length, present: countStatus('PRESENT'), absent: countStatus('ABSENT'), late: countStatus('LATE'), excused: countStatus('EXCUSED'), unsubmittedLessons, byBranch: [...byBranch.values()], byGroup: [...byGroup.values()], today: date } };
  }
  async report(user: AuthUser, date: string, branchId?: string, groupId?: string, courseId?: string, teacherId?: string) {
    const ids = await this.allowedBranches(user);
    if (ids && branchId && !ids.includes(branchId)) throw new ForbiddenException('Filialga ruxsat yo‘q');
    const allowed = branchId ? { branchId } : ids ? { branchId: { in: ids } } : {};
    const lessons = await this.prisma.lessonOccurrence.findMany({
      where: { lessonDate: new Date(`${date}T00:00:00.000Z`), ...allowed, ...(groupId ? { groupId } : {}), ...(courseId ? { courseId } : {}), ...(user.role !== RoleName.TEACHER && teacherId ? { teacherId } : {}) },
      include: {
        attendance: true,
        schedule: { include: { teacher: { include: { user: { select: { firstName: true, lastName: true } } } } } },
      },
    });
    if (user.role === RoleName.TEACHER) {
      const teacher = await this.prisma.teacher.findUnique({ where: { userId: user.id } });
      return { data: await Promise.all(lessons.filter((l) => l.teacherId === teacher?.id).map(async (l) => ({ date, branch: l.branchName, group: l.groupName, teacher: `${l.schedule.teacher.user.firstName} ${l.schedule.teacher.user.lastName}`, totalStudents: await this.prisma.groupStudent.count({ where: { groupId: l.groupId, joinedAt: { lte: l.endsAt }, OR: [{ leftAt: null }, { leftAt: { gte: l.lessonDate } }] } }), present: l.attendance.filter((a) => a.status === 'PRESENT').length, absent: l.attendance.filter((a) => a.status === 'ABSENT').length, late: l.attendance.filter((a) => a.status === 'LATE').length, excused: l.attendance.filter((a) => a.status === 'EXCUSED').length })) ) };
    }
    return { data: await Promise.all(lessons.map(async (l) => ({ date, branch: l.branchName, group: l.groupName, teacher: `${l.schedule.teacher.user.firstName} ${l.schedule.teacher.user.lastName}`, totalStudents: await this.prisma.groupStudent.count({ where: { groupId: l.groupId, joinedAt: { lte: l.endsAt }, OR: [{ leftAt: null }, { leftAt: { gte: l.lessonDate } }] } }), present: l.attendance.filter((a) => a.status === 'PRESENT').length, absent: l.attendance.filter((a) => a.status === 'ABSENT').length, late: l.attendance.filter((a) => a.status === 'LATE').length, excused: l.attendance.filter((a) => a.status === 'EXCUSED').length }))) };
  }
  async auditLogs() {
    return { data: await this.prisma.attendanceAuditLog.findMany({ include: { actor: { select: { username: true, firstName: true, lastName: true } }, student: { select: { firstName: true, lastName: true } } }, orderBy: { modifiedAt: 'desc' }, take: 200 }) };
  }
  async notifications(userId: string) {
    return { data: await this.prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  }
  async updateLanguage(userId: string, preferredLanguage: Language) {
    return { data: await this.prisma.user.update({ where: { id: userId }, data: { preferredLanguage }, select: { preferredLanguage: true } }) };
  }
  settings() {
    return this.prisma.systemSetting.findMany().then((rows) => {
      const values = new Map(rows.map((row) => [row.key, row.value]));
      return { data: { timezone: 'Asia/Tashkent', workStart: '09:00', breakStart: '12:00', breakEnd: '14:00', workEnd: '20:00', attendancePrestartPolicy: values.get('attendancePrestartPolicy') ?? process.env.ATTENDANCE_PRESTART_POLICY ?? 'UNSET', teacherCrossBranchPolicy: values.get('teacherCrossBranchPolicy') ?? process.env.TEACHER_CROSS_BRANCH_POLICY ?? 'UNSET', missingAttendancePolicy: 'LEAVE_UNSUBMITTED' } };
    });
  }
  async updateSetting(userId: string, key: string, value: string) {
    if (!['attendancePrestartPolicy', 'teacherCrossBranchPolicy'].includes(key) || !['ALLOW', 'DENY', 'UNSET'].includes(value)) throw new BadRequestException('Noto‘g‘ri sozlama qiymati');
    return { data: await this.prisma.systemSetting.upsert({ where: { key }, create: { key, value, updatedById: userId }, update: { value, updatedById: userId } }) };
  }
  private async assertTeacherBranchPolicy(teacherId: string, branchId: string, excludeGroupId?: string) {
    const existing = await this.prisma.studentGroup.findFirst({ where: { teacherId, branchId: { not: branchId }, isActive: true, deletedAt: null, ...(excludeGroupId ? { id: { not: excludeGroupId } } : {}) } });
    if (!existing) return;
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'teacherCrossBranchPolicy' }, select: { value: true } });
    const policy = setting?.value ?? process.env.TEACHER_CROSS_BRANCH_POLICY ?? 'UNSET';
    if (policy === 'UNSET') throw new BadRequestException('O‘qituvchining bir nechta filialda ishlash siyosati sozlanmagan');
    if (policy !== 'ALLOW') throw new ForbiddenException('O‘qituvchi boshqa filialda faol guruhga tayinlangan');
  }
}
