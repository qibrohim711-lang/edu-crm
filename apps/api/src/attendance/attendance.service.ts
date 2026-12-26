import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, RoleName } from '@prisma/client';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.module';
import { businessDate, isTeacherAttendanceOpen, tashkentDateTime, weekdayFor } from '../domain/time';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private async branchIds(user: AuthUser): Promise<string[] | null> {
    if (user.role === RoleName.SUPERADMIN) return null;
    if (user.role === RoleName.TEACHER) {
      const rows = await this.prisma.studentGroup.findMany({ where: { teacher: { userId: user.id }, deletedAt: null }, select: { branchId: true }, distinct: ['branchId'] });
      return rows.map((x) => x.branchId);
    }
    const rows = await this.prisma.adminBranch.findMany({ where: { userId: user.id }, select: { branchId: true } });
    return rows.map((x) => x.branchId);
  }

  async ensureTodayOccurrences(now = new Date()) {
    const date = businessDate(now);
    const weekday = weekdayFor(date) as never;
    const schedules = await this.prisma.schedule.findMany({ where: { weekday, isActive: true, deletedAt: null }, include: { group: true, branch: true } });
    if (!schedules.length) return;
    const lessonDate = new Date(`${date}T00:00:00.000Z`);
    await this.prisma.lessonOccurrence.createMany({ data: schedules.map((s) => ({ scheduleId: s.id, lessonDate, startsAt: tashkentDateTime(date, s.startTime), endsAt: tashkentDateTime(date, s.endTime), groupId: s.groupId, groupName: s.group.name, branchId: s.branchId, branchName: s.branch.name, teacherId: s.teacherId, courseId: s.courseId })), skipDuplicates: true });
  }

  async today(user: AuthUser) {
    await this.ensureTodayOccurrences();
    const date = businessDate();
    const branchIds = await this.branchIds(user);
    const where: Record<string, unknown> = { lessonDate: new Date(`${date}T00:00:00.000Z`) };
    if (branchIds) where.branchId = { in: branchIds };
    if (user.role === RoleName.TEACHER) where.teacherId = (await this.prisma.teacher.findUnique({ where: { userId: user.id }, select: { id: true } }))?.id ?? 'missing';
    const lessons = await this.prisma.lessonOccurrence.findMany({
      where: where as never,
      orderBy: { startsAt: 'asc' },
      include: {
        attendance: { select: { studentId: true, status: true } },
        schedule: { include: { teacher: { include: { user: { select: { firstName: true, lastName: true } } } } } },
      },
    });
    return { data: await Promise.all(lessons.map(async (lesson) => {
      const count = await this.prisma.groupStudent.count({ where: { groupId: lesson.groupId, joinedAt: { lte: lesson.endsAt }, OR: [{ leftAt: null }, { leftAt: { gte: lesson.lessonDate } }] } });
      return { id: lesson.id, groupId: lesson.groupId, groupName: lesson.groupName, branchId: lesson.branchId, branchName: lesson.branchName, teacherId: lesson.teacherId, teacherName: `${lesson.schedule.teacher.user.firstName} ${lesson.schedule.teacher.user.lastName}`, startsAt: lesson.startsAt, endsAt: lesson.endsAt, studentCount: count, submittedCount: lesson.attendance.length, submitted: count > 0 && lesson.attendance.length >= count, attendance: lesson.attendance };
    })) };
  }

  async lessonStudents(user: AuthUser, lessonId: string) {
    const lesson = await this.canAccessOccurrence(user, lessonId);
    const members = await this.prisma.groupStudent.findMany({ where: { groupId: lesson.groupId, joinedAt: { lte: lesson.endsAt }, OR: [{ leftAt: null }, { leftAt: { gte: lesson.lessonDate } }] }, include: { student: { select: { id: true, firstName: true, lastName: true, phone: true, isActive: true } } }, orderBy: [{ student: { lastName: 'asc' } }, { student: { firstName: 'asc' } }] });
    const attendance = await this.prisma.attendance.findMany({ where: { lessonOccurrenceId: lessonId }, select: { studentId: true, status: true } });
    const byStudent = new Map(attendance.map((a) => [a.studentId, a.status]));
    return { data: members.filter((m) => m.student.isActive).map((m) => ({ ...m.student, status: byStudent.get(m.student.id) ?? null })) };
  }

  async history(date: string) {
    const rows = await this.prisma.attendance.findMany({ where: { lessonOccurrence: { lessonDate: new Date(`${date}T00:00:00.000Z`) } }, include: { student: { select: { id: true, firstName: true, lastName: true } }, lessonOccurrence: { select: { id: true, groupName: true, branchName: true, lessonDate: true, startsAt: true } } }, orderBy: [{ lessonOccurrence: { startsAt: 'asc' } }, { student: { lastName: 'asc' } }] });
    return { data: rows.map((row) => ({ attendanceId: row.id, student: row.student, lesson: row.lessonOccurrence, status: row.status })) };
  }

  private async canAccessOccurrence(user: AuthUser, lessonId: string) {
    const lesson = await this.prisma.lessonOccurrence.findUnique({ where: { id: lessonId } });
    if (!lesson) throw new NotFoundException('Dars topilmadi');
    if (user.role === RoleName.SUPERADMIN) return lesson;
    if (user.role === RoleName.ADMIN) {
      const assignment = await this.prisma.adminBranch.findUnique({ where: { userId_branchId: { userId: user.id, branchId: lesson.branchId } } });
      if (!assignment) throw new ForbiddenException('Filialga ruxsat yo‘q');
    } else {
      const teacher = await this.prisma.teacher.findUnique({ where: { userId: user.id }, select: { id: true } });
      if (!teacher || teacher.id !== lesson.teacherId) throw new ForbiddenException('Guruhga ruxsat yo‘q');
    }
    return lesson;
  }

  async saveBulk(user: AuthUser, lessonId: string, entries: { studentId: string; status: AttendanceStatus }[]) {
    if (user.role !== RoleName.TEACHER) throw new ForbiddenException('Faqat o‘qituvchi davomat belgilaydi');
    const lesson = await this.canAccessOccurrence(user, lessonId);
    const today = businessDate();
    const lessonDate = lesson.lessonDate.toISOString().slice(0, 10);
    if (lessonDate > today) throw new ForbiddenException('Kelajakdagi darsga davomat qo‘yib bo‘lmaydi');
    if (lessonDate !== today || !isTeacherAttendanceOpen()) throw new ForbiddenException('Davomat tahrirlash vaqti tugagan');
    if (new Date() < lesson.startsAt) {
      const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'attendancePrestartPolicy' }, select: { value: true } });
      const policy = setting?.value ?? process.env.ATTENDANCE_PRESTART_POLICY ?? 'UNSET';
      if (policy === 'UNSET') throw new BadRequestException('Dars boshlanishidan oldingi davomat siyosati sozlanmagan');
      if (policy !== 'ALLOW') throw new ForbiddenException('Davomat dars boshlangandan keyin ochiladi');
    }
    const ids = [...new Set(entries.map((e) => e.studentId))];
    if (ids.length !== entries.length) throw new BadRequestException('O‘quvchi takrorlangan');
    const memberships = await this.prisma.groupStudent.findMany({ where: { groupId: lesson.groupId, studentId: { in: ids }, joinedAt: { lte: lesson.endsAt }, OR: [{ leftAt: null }, { leftAt: { gte: lesson.lessonDate } }] }, select: { studentId: true } });
    if (memberships.length !== ids.length) throw new ForbiddenException('Tanlangan o‘quvchi ushbu guruhga tegishli emas');
    await this.prisma.$transaction(async (tx) => {
      for (const entry of entries) await tx.attendance.upsert({ where: { studentId_lessonOccurrenceId: { studentId: entry.studentId, lessonOccurrenceId: lesson.id } }, create: { studentId: entry.studentId, lessonOccurrenceId: lesson.id, status: entry.status, markedById: user.id }, update: { status: entry.status, markedById: user.id } });
    });
    return { data: { saved: entries.length } };
  }

  async correct(user: AuthUser, attendanceId: string, status: AttendanceStatus, reason: string) {
    if (user.role !== RoleName.SUPERADMIN) throw new ForbiddenException('Faqat superadmin tarixiy davomatni tuzatadi');
    const cleanReason = reason.trim();
    if (!cleanReason) throw new BadRequestException('Tuzatish sababi majburiy');
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.attendance.findUnique({ where: { id: attendanceId }, include: { lessonOccurrence: true } });
      if (!current) throw new NotFoundException('Davomat yozuvi topilmadi');
      if (current.status === status) return { data: current };
      const updated = await tx.attendance.update({ where: { id: attendanceId }, data: { status, markedById: user.id } });
      await tx.attendanceAuditLog.create({ data: { actorUserId: user.id, studentId: current.studentId, attendanceId, lessonDate: current.lessonOccurrence.lessonDate, previousStatus: current.status, newStatus: status, reason: cleanReason } });
      await tx.notification.create({ data: { userId: user.id, type: 'ATTENDANCE_CORRECTED', title: 'Davomat tuzatildi', body: `${current.lessonOccurrence.lessonDate.toISOString().slice(0, 10)} sanasidagi davomat o‘zgartirildi.` } });
      return { data: updated };
    });
  }
}

export function roleCanReadReport(role: RoleName) { return [RoleName.SUPERADMIN, RoleName.ADMIN, RoleName.TEACHER].includes(role); }
