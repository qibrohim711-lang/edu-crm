import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleName } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.module';
import { ROLES_KEY } from './roles.decorator';
import { AuthUser } from './auth.types';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService, private readonly reflector: Reflector) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const token = req.cookies?.edu_session;
    if (!token) throw new UnauthorizedException('Tizimga kiring');
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.length < 32) throw new UnauthorizedException('Sessiya sozlamasi noto‘g‘ri');
    let payload: { sub: string; role: RoleName };
    try { payload = jwt.verify(token, secret) as typeof payload; }
    catch { throw new UnauthorizedException('Sessiya tugagan'); }
    const dbUser = await this.prisma.user.findFirst({ where: { id: payload.sub, isActive: true, deletedAt: null }, include: { role: true } });
    if (!dbUser || dbUser.role.name !== payload.role) throw new UnauthorizedException('Hisob faol emas');
    if (dbUser.isDemo && process.env.NODE_ENV !== 'development') throw new UnauthorizedException('Demo hisobi faqat development muhitida ishlaydi');
    const user: AuthUser = { id: dbUser.id, username: dbUser.username, role: dbUser.role.name, firstName: dbUser.firstName, lastName: dbUser.lastName, preferredLanguage: dbUser.preferredLanguage, isDemo: dbUser.isDemo };
    req.user = user;
    const allowed = this.reflector.getAllAndOverride<RoleName[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (allowed?.length && !allowed.includes(user.role)) throw new ForbiddenException('Ruxsat yo‘q');
    return true;
  }
}
