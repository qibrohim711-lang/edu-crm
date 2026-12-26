import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Language } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import { AuthenticatedStudent } from './auth.types';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class StudentAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = request.cookies?.edu_student_session;
    const secret = process.env.SESSION_SECRET;
    if (!token || !secret || secret.length < 32) throw new UnauthorizedException('Talaba sessiyasiga kiring');
    let payload: { sub: string; role: string };
    try { payload = jwt.verify(token, secret, { issuer: 'edu-crm' }) as typeof payload; }
    catch { throw new UnauthorizedException('Talaba sessiyasi tugagan'); }
    if (payload.role !== 'STUDENT') throw new UnauthorizedException('Talaba sessiyasi yaroqsiz');
    const credential = await this.prisma.studentCredential.findFirst({ where: { id: payload.sub, isActive: true, student: { isActive: true, deletedAt: null } }, include: { student: true } });
    if (!credential || (credential.isDemo || credential.student.isDemo) && process.env.NODE_ENV !== 'development') throw new UnauthorizedException('Talaba hisobi faol emas');
    const student: AuthenticatedStudent = { id: credential.student.id, username: credential.username, firstName: credential.student.firstName, lastName: credential.student.lastName, preferredLanguage: credential.student.preferredLanguage as Language, isDemo: credential.isDemo || credential.student.isDemo };
    request.student = student;
    return true;
  }
}
