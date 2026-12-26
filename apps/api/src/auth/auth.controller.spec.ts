import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import * as jwt from 'jsonwebtoken';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';

describe('Authentication', () => {
  const password = 'Correct-Horse-Battery-42';
  const secret = 'a-long-test-only-secret-that-is-over-32-chars';
  const role = { name: 'TEACHER' };
  const baseUser = { id: 'user-1', username: 'teacher-1', firstName: 'Test', lastName: 'Teacher', passwordHash: '', role, isDemo: false, preferredLanguage: 'UZ' };
  const res = { cookie: jest.fn(), clearCookie: jest.fn() };

  beforeEach(async () => {
    process.env.SESSION_SECRET = secret;
    process.env.NODE_ENV = 'test';
    baseUser.passwordHash = await argon2.hash(password);
    res.cookie.mockClear();
    res.clearCookie.mockClear();
  });

  it('logs in with a valid password and never returns a password hash', async () => {
    const prisma = { user: { findFirst: jest.fn().mockResolvedValue(baseUser) } };
    const controller = new AuthController(prisma as never);
    const response = await controller.login({ username: 'teacher-1', password }, res as never);
    expect(response.data).toEqual({ id: 'user-1', username: 'teacher-1', role: 'TEACHER', firstName: 'Test', lastName: 'Teacher', preferredLanguage: 'UZ' });
    expect(JSON.stringify(response)).not.toContain('passwordHash');
    expect(res.cookie).toHaveBeenCalledWith('edu_session', expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: 'lax' }));
  });

  it('rejects invalid and blocked account login', async () => {
    const prisma = { user: { findFirst: jest.fn().mockResolvedValue(null) } };
    const controller = new AuthController(prisma as never);
    await expect(controller.login({ username: 'blocked', password }, res as never)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({ where: { username: 'blocked', isActive: true, deletedAt: null }, include: { role: true } });
  });

  it('allows only a teacher role through the dedicated teacher login', async () => {
    const admin = { ...baseUser, role: { name: 'ADMIN' } };
    const prisma = { user: { findFirst: jest.fn().mockResolvedValue(admin) } };
    const controller = new AuthController(prisma as never);
    await expect(controller.teacherLogin({ username: admin.username, password }, res as never)).rejects.toBeInstanceOf(ForbiddenException);
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('authenticates a Student credential separately and sets a separate cookie', async () => {
    const passwordHash = await argon2.hash(password);
    const credential = { id: 'student-credential-1', username: 'student-1', passwordHash, isDemo: false, isActive: true, student: { id: 'student-1', firstName: 'Test', lastName: 'Student', isDemo: false, preferredLanguage: 'UZ' } };
    const prisma = { studentCredential: { findFirst: jest.fn().mockResolvedValue(credential) } };
    const controller = new AuthController(prisma as never);
    const response = await controller.studentLogin({ username: 'student-1', password }, res as never);
    expect(response.data).toEqual({ id: 'student-1', username: 'student-1', role: 'STUDENT', firstName: 'Test', lastName: 'Student', preferredLanguage: 'UZ' });
    expect(res.cookie).toHaveBeenCalledWith('edu_student_session', expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: 'lax' }));
    expect(JSON.stringify(response)).not.toContain('passwordHash');
  });

  it('rejects an expired session token', async () => {
    const prisma = { user: { findFirst: jest.fn() } };
    const reflector = { getAllAndOverride: jest.fn() };
    const guard = new AuthGuard(prisma as never, reflector as never);
    const req = { cookies: { edu_session: jwt.sign({ sub: 'user-1', role: 'TEACHER' }, secret, { expiresIn: -1 }) } };
    const context = { switchToHttp: () => ({ getRequest: () => req }), getHandler: () => ({}), getClass: () => ({}) };
    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a teacher session on an admin-only endpoint', async () => {
    const user = { ...baseUser, isDemo: false, preferredLanguage: 'UZ' };
    const prisma = { user: { findFirst: jest.fn().mockResolvedValue(user) } };
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['ADMIN']) };
    const guard = new AuthGuard(prisma as never, reflector as never);
    const req = { cookies: { edu_session: jwt.sign({ sub: user.id, role: 'TEACHER' }, secret) } };
    const context = { switchToHttp: () => ({ getRequest: () => req }), getHandler: () => ({}), getClass: () => ({}) };
    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
