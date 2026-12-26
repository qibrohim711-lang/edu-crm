import { resolve } from 'node:path';
import dotenv from 'dotenv';
import * as argon2 from 'argon2';
import { PrismaClient, RoleName } from '@prisma/client';

dotenv.config({ path: resolve(__dirname, '../../..', '.env') });
const prisma = new PrismaClient();
async function main() {
  for (const name of [RoleName.SUPERADMIN, RoleName.ADMIN, RoleName.TEACHER]) await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
  for (const name of ['Tinchlik', 'Chilonzor', 'Yunusobod']) await prisma.branch.upsert({ where: { name }, update: {}, create: { name } });
  const courses = [
    { name: 'Frontend Development', description: 'Veb interfeyslar ishlab chiqish' },
    { name: 'Backend Development', description: 'Server dasturlash va ma’lumotlar bazalari' },
    { name: 'Robotics', description: 'Robototexnika va amaliy muhandislik' },
  ];
  for (const course of courses) await prisma.course.upsert({ where: { name: course.name }, update: { description: course.description }, create: course });
  const username = process.env.INITIAL_SUPERADMIN_LOGIN;
  const password = process.env.INITIAL_SUPERADMIN_PASSWORD;
  if (username && password && password !== 'replace_before_first_seed') {
    const role = await prisma.role.findUniqueOrThrow({ where: { name: RoleName.SUPERADMIN } });
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.upsert({ where: { username }, update: {}, create: { username, passwordHash, firstName: 'Super', lastName: 'Admin', roleId: role.id } });
  } else {
    console.info('Initial Superadmin skipped. Set INITIAL_SUPERADMIN_LOGIN and a unique INITIAL_SUPERADMIN_PASSWORD before seeding.');
  }
}
main().finally(async () => prisma.$disconnect());
