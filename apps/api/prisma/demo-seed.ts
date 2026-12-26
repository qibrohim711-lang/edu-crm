import { resolve } from 'node:path';
import dotenv = require('dotenv');
import * as argon2 from 'argon2';
import { AttendanceStatus, Language, RoleName, Weekday, PrismaClient } from '@prisma/client';
import { businessDate, tashkentDateTime, weekdayFor } from '../src/domain/time';

dotenv.config({ path: resolve(__dirname, '../../..', '.env') });

const prisma = new PrismaClient();
function requiredDemoPassword(name: string) {
  const value = process.env[name];
  if (!value || value.length < 16) throw new Error(name + ' must be set to a unique password of at least 16 characters.');
  return value;
}
const passwords = { superadmin: requiredDemoPassword('DEMO_SUPERADMIN_PASSWORD'), admin: requiredDemoPassword('DEMO_ADMIN_PASSWORD'), teacher: requiredDemoPassword('DEMO_TEACHER_PASSWORD'), student: requiredDemoPassword('DEMO_STUDENT_PASSWORD') };
if (new Set(Object.values(passwords)).size !== Object.keys(passwords).length) throw new Error('Demo account passwords must be distinct.');
const firstNames = ['Aziza', 'Bekzod', 'Dilnoza', 'Jasur', 'Madina', 'Sardor', 'Shahnoza', 'Kamron', 'Nilufar', 'Oybek', 'Zilola', 'Umid'];
const lastNames = ['Karimova', 'Tursunov', 'Islomova', 'Rahimov', 'Yusupova', 'Saidov', 'Qodirova', 'Abdullayev', 'Ergasheva', 'Nazarov', 'Rustamova', 'Sobirov'];
const weekdays = [Weekday.MONDAY, Weekday.TUESDAY, Weekday.WEDNESDAY, Weekday.THURSDAY, Weekday.FRIDAY, Weekday.SATURDAY];
const timeSlots = [['09:00', '10:30'], ['11:00', '12:30'], ['14:00', '15:30'], ['16:00', '17:30']];
const statusPattern: AttendanceStatus[] = [AttendanceStatus.PRESENT, AttendanceStatus.PRESENT, AttendanceStatus.PRESENT, AttendanceStatus.PRESENT, AttendanceStatus.PRESENT, AttendanceStatus.PRESENT, AttendanceStatus.ABSENT, AttendanceStatus.LATE, AttendanceStatus.EXCUSED, AttendanceStatus.ABSENT];

async function demoUser(username: string, firstName: string, lastName: string, roleName: RoleName, password: string) {
  const found = await prisma.user.findUnique({ where: { username }, include: { role: true } });
  if (found && (!found.isDemo || found.role.name !== roleName)) throw new Error(`Refusing to overwrite non-demo account: ${username}`);
  const role = await prisma.role.findUniqueOrThrow({ where: { name: roleName } });
  return prisma.user.upsert({
    where: { username },
    update: {},
    create: { username, firstName, lastName, roleId: role.id, isDemo: true, preferredLanguage: Language.UZ, passwordHash: await argon2.hash(password, { type: argon2.argon2id }) },
  });
}

async function main() {
  if (process.env.NODE_ENV !== 'development' || process.env.ENABLE_DEMO_SEED !== 'true') {
    throw new Error('Demo seed blocked. Set NODE_ENV=development and ENABLE_DEMO_SEED=true explicitly.');
  }

  for (const role of [RoleName.SUPERADMIN, RoleName.ADMIN, RoleName.TEACHER]) await prisma.role.upsert({ where: { name: role }, update: {}, create: { name: role } });
  const branchNames = ['Tinchlik', 'Chilonzor', 'Yunusobod'];
  const courseNames = ['Frontend Development', 'Backend Development', 'Robotics'];
  const branches = await Promise.all(branchNames.map((name) => prisma.branch.upsert({ where: { name }, update: {}, create: { name } })));
  const courses = await Promise.all(courseNames.map((name) => prisma.course.upsert({ where: { name }, update: {}, create: { name } })));

  const superadmin = await demoUser('demo-superadmin', 'Demo', 'Superadmin', RoleName.SUPERADMIN, passwords.superadmin);
  for (let index = 0; index < 3; index++) {
    const user = await demoUser(`demo-admin-${String(index + 1).padStart(2, '0')}`, firstNames[index], lastNames[index], RoleName.ADMIN, passwords.admin);
    await prisma.adminBranch.upsert({ where: { userId_branchId: { userId: user.id, branchId: branches[index].id } }, update: {}, create: { userId: user.id, branchId: branches[index].id } });
  }

  const teachers: { userId: string; teacherId: string; firstName: string; lastName: string }[] = [];
  for (let index = 0; index < 9; index++) {
    const user = await demoUser(`demo-teacher-${String(index + 1).padStart(2, '0')}`, firstNames[(index + 3) % firstNames.length], lastNames[(index + 4) % lastNames.length], RoleName.TEACHER, passwords.teacher);
    const teacher = await prisma.teacher.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    const course = courses[index % courses.length];
    await prisma.teacherCourse.upsert({ where: { teacherId_courseId: { teacherId: teacher.id, courseId: course.id } }, update: {}, create: { teacherId: teacher.id, courseId: course.id } });
    teachers.push({ userId: user.id, teacherId: teacher.id, firstName: user.firstName, lastName: user.lastName });
  }

  const studentRows: { studentId: string; groupId: string; index: number }[] = [];
  const schedulesByGroup: { groupId: string; groupName: string; branchName: string; courseId: string; teacherId: string; teacherUserId: string; schedules: { id: string; weekday: Weekday; startTime: string; endTime: string }[]; students: { studentId: string; index: number }[] }[] = [];
  for (let groupIndex = 0; groupIndex < 12; groupIndex++) {
    const branch = branches[groupIndex % 3];
    const courseIndex = groupIndex % 3;
    const course = courses[courseIndex];
    const teacher = teachers[groupIndex % teachers.length];
    const prefix = ['FE', 'BE', 'ROB'][courseIndex];
    const name = `DEMO-${prefix}-${String(groupIndex + 1).padStart(2, '0')}`;
    const current = await prisma.studentGroup.findFirst({ where: { branchId: branch.id, name } });
    if (current && !current.isDemo) throw new Error(`Refusing to reuse non-demo group: ${name}`);
    const group = current ?? await prisma.studentGroup.create({ data: { name, branchId: branch.id, courseId: course.id, teacherId: teacher.teacherId, isDemo: true } });
    let schedules = await prisma.schedule.findMany({ where: { groupId: group.id, deletedAt: null }, select: { id: true, weekday: true, startTime: true, endTime: true } });
    if (!schedules.length) {
      const slot = timeSlots[Math.floor(groupIndex / 3) % timeSlots.length];
      schedules = await Promise.all([0, 1].map((offset) => prisma.schedule.create({ data: { branchId: branch.id, courseId: course.id, teacherId: teacher.teacherId, groupId: group.id, weekday: weekdays[(groupIndex + offset * 3) % weekdays.length], startTime: slot[0], endTime: slot[1] }, select: { id: true, weekday: true, startTime: true, endTime: true } })));
    }
    const students: { studentId: string; index: number }[] = [];
    for (let localIndex = 0; localIndex < 5; localIndex++) {
      const studentIndex = groupIndex * 5 + localIndex;
      const username = `demo-student-${String(studentIndex + 1).padStart(2, '0')}`;
      const existingCredential = await prisma.studentCredential.findUnique({ where: { username }, include: { student: true } });
      if (existingCredential && (!existingCredential.isDemo || !existingCredential.student.isDemo)) throw new Error(`Refusing to overwrite non-demo student account: ${username}`);
      const student = existingCredential?.student ?? await prisma.student.create({ data: { firstName: firstNames[studentIndex % firstNames.length], lastName: lastNames[Math.floor(studentIndex / firstNames.length) % lastNames.length], branchId: branch.id, isDemo: true, registeredAt: new Date(Date.now() - 90 * 86400000), preferredLanguage: Language.UZ } });
      if (!existingCredential) await prisma.studentCredential.create({ data: { studentId: student.id, username, isDemo: true, passwordHash: await argon2.hash(passwords.student, { type: argon2.argon2id }) } });
      const membership = await prisma.groupStudent.findFirst({ where: { studentId: student.id, groupId: group.id, leftAt: null } });
      if (!membership) await prisma.groupStudent.create({ data: { studentId: student.id, groupId: group.id, joinedAt: new Date(Date.now() - 90 * 86400000) } });
      students.push({ studentId: student.id, index: studentIndex });
      studentRows.push({ studentId: student.id, groupId: group.id, index: studentIndex });
      const hasDemoNotice = await prisma.studentNotification.findFirst({ where: { studentId: student.id, type: 'DEMO_WELCOME' }, select: { id: true } });
      if (!hasDemoNotice) await prisma.studentNotification.create({ data: { studentId: student.id, type: 'DEMO_WELCOME', title: 'Demo hisobga xush kelibsiz', body: 'Bu o‘quv muhiti uchun yaratilgan namunaviy bildirishnoma.' } });
    }
    schedulesByGroup.push({ groupId: group.id, groupName: group.name, branchName: branch.name, courseId: course.id, teacherId: teacher.teacherId, teacherUserId: teacher.userId, schedules, students });
  }

  const today = businessDate();
  const todayDate = new Date(`${today}T00:00:00.000Z`);
  for (let dayOffset = 84; dayOffset >= 0; dayOffset--) {
    const day = new Date(todayDate.getTime() - dayOffset * 86400000);
    const date = day.toISOString().slice(0, 10);
    const weekday = weekdayFor(date) as Weekday;
    for (const group of schedulesByGroup) {
      for (const schedule of group.schedules.filter((item) => item.weekday === weekday)) {
        const lesson = await prisma.lessonOccurrence.upsert({
          where: { scheduleId_lessonDate: { scheduleId: schedule.id, lessonDate: new Date(`${date}T00:00:00.000Z`) } },
          update: {},
          create: { scheduleId: schedule.id, lessonDate: new Date(`${date}T00:00:00.000Z`), startsAt: tashkentDateTime(date, schedule.startTime), endsAt: tashkentDateTime(date, schedule.endTime), groupId: group.groupId, groupName: group.groupName, branchId: branches.find((branch) => branch.name === group.branchName)!.id, branchName: group.branchName, teacherId: group.teacherId, courseId: group.courseId },
        });
        if (date === today) continue;
        await prisma.attendance.createMany({
          data: group.students.map((student) => ({ studentId: student.studentId, lessonOccurrenceId: lesson.id, markedById: group.teacherUserId, status: statusPattern[(student.index + dayOffset + group.students.length) % statusPattern.length], markedAt: new Date(lesson.endsAt.getTime() + 10 * 60000) })),
          skipDuplicates: true,
        });
      }
    }
  }

  await prisma.systemSetting.upsert({ where: { key: 'demoMode' }, update: { value: 'true', updatedById: superadmin.id }, create: { key: 'demoMode', value: 'true', updatedById: superadmin.id } });
  console.info(`Demo seed ready: 1 Superadmin, 3 Admins, 9 Teachers, ${studentRows.length} Students, 12 Groups, attendance history in Asia/Tashkent.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
