import { Injectable, NotFoundException } from '@nestjs/common';
import { Language } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class StudentService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, isActive: true, deletedAt: null },
      include: {
        branch: { select: { id: true, name: true } },
        memberships: {
          where: { leftAt: null, group: { isActive: true, deletedAt: null } },
          include: {
            group: {
              include: {
                course: { select: { id: true, name: true } },
                teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
                schedules: { where: { isActive: true, deletedAt: null }, select: { id: true, weekday: true, startTime: true, endTime: true } },
              },
            },
          },
        },
        attendance: {
          orderBy: { lessonOccurrence: { startsAt: 'desc' } },
          take: 100,
          include: { lessonOccurrence: { select: { lessonDate: true, startsAt: true, groupName: true, branchName: true } } },
        },
        notifications: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });
    if (!student) throw new NotFoundException('Talaba topilmadi');
    const groups = student.memberships.map(({ group }) => ({
      id: group.id,
      name: group.name,
      branch: group.branchId,
      course: group.course,
      teacher: { firstName: group.teacher.user.firstName, lastName: group.teacher.user.lastName },
      schedules: group.schedules,
    }));
    const attendanceStats = await this.prisma.attendance.groupBy({ by: ['status'], where: { studentId }, _count: { _all: true } });
    const totals = { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 };
    for (const row of attendanceStats) totals[row.status] = row._count._all;
    const totalMarked = Object.values(totals).reduce((sum, count) => sum + count, 0);
    return { data: {
      profile: { id: student.id, firstName: student.firstName, lastName: student.lastName, phone: student.phone, parentPhone: student.parentPhone, branch: student.branch },
      preferredLanguage: student.preferredLanguage,
      courses: [...new Map(groups.map((group) => [group.course.id, group.course])).values()],
      groups,
      weeklySchedule: groups.flatMap((group) => group.schedules.map((schedule) => ({ ...schedule, groupName: group.name, courseName: group.course.name, teacherName: `${group.teacher.firstName} ${group.teacher.lastName}` }))).sort((a, b) => a.weekday.localeCompare(b.weekday) || a.startTime.localeCompare(b.startTime)),
      attendance: student.attendance.map((entry) => ({ status: entry.status, lesson: entry.lessonOccurrence })),
      attendanceStats: { ...totals, total: totalMarked, presentRate: totalMarked ? Math.round(((totals.PRESENT + totals.LATE) / totalMarked) * 100) : 0 },
      notifications: student.notifications,
    } };
  }

  async updateLanguage(studentId: string, preferredLanguage: Language) {
    return this.prisma.student.update({ where: { id: studentId }, data: { preferredLanguage }, select: { preferredLanguage: true } });
  }

  async notifications(studentId: string) {
    return { data: await this.prisma.studentNotification.findMany({ where: { studentId }, orderBy: { createdAt: 'desc' }, take: 100 }) };
  }
}
