import { Body, Controller, ForbiddenException, Get, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RoleName } from '@prisma/client';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Request, Response } from 'express';
import * as argon2 from 'argon2';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.module';
import { AuthGuard } from './auth.guard';

class LoginDto {
  @IsString() @MinLength(1) @MaxLength(100) username!: string;
  @IsString() @MinLength(1) @MaxLength(200) password!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('login') @HttpCode(200) @Throttle({ default: { limit: 5, ttl: 60000 } })
  login(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response) { return this.staffLogin(body, res); }

  @Post('teacher/login') @HttpCode(200) @Throttle({ default: { limit: 5, ttl: 60000 } })
  teacherLogin(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response) { return this.staffLogin(body, res, RoleName.TEACHER); }

  private async staffLogin(body: LoginDto, res: Response, requiredRole?: RoleName) {
    const user = await this.prisma.user.findFirst({ where: { username: body.username.trim(), isActive: true, deletedAt: null }, include: { role: true } });
    if (!user || !(await argon2.verify(user.passwordHash, body.password))) throw new UnauthorizedException('Login yoki parol notoвЂgвЂri');
    if (requiredRole && user.role.name !== requiredRole) throw new ForbiddenException('Bu portalga kirish huquqi yoвЂq');
    if (user.isDemo && process.env.NODE_ENV !== 'development') throw new UnauthorizedException('Demo hisobi faqat development muhitida ishlaydi');
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters');
    const token = jwt.sign({ sub: user.id, role: user.role.name }, secret, { expiresIn: '8h', issuer: 'edu-crm' });
    res.cookie('edu_session', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000, path: '/' });
    return { data: { id: user.id, username: user.username, role: user.role.name, firstName: user.firstName, lastName: user.lastName, preferredLanguage: user.preferredLanguage } };
  }

  @Post('student/login') @HttpCode(200) @Throttle({ default: { limit: 5, ttl: 60000 } })
  async studentLogin(@Body() body: LoginDto, @Res({ passthrough: true }) res: Response) {
    const credential = await this.prisma.studentCredential.findFirst({ where: { username: body.username.trim(), isActive: true, student: { isActive: true, deletedAt: null } }, include: { student: true } });
    if (!credential || !(await argon2.verify(credential.passwordHash, body.password))) throw new UnauthorizedException('Login yoki parol notoвЂgвЂri');
    if ((credential.isDemo || credential.student.isDemo) && process.env.NODE_ENV !== 'development') throw new UnauthorizedException('Demo hisobi faqat development muhitida ishlaydi');
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters');
    const token = jwt.sign({ sub: credential.id, role: 'STUDENT' }, secret, { expiresIn: '8h', issuer: 'edu-crm' });
    res.cookie('edu_student_session', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000, path: '/' });
    return { data: { id: credential.student.id, username: credential.username, role: 'STUDENT', firstName: credential.student.firstName, lastName: credential.student.lastName, preferredLanguage: credential.student.preferredLanguage } };
  }

  @Post('logout') @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) { res.clearCookie('edu_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }); return { data: { loggedOut: true } }; }

  @Post('student/logout') @HttpCode(200)
  studentLogout(@Res({ passthrough: true }) res: Response) { res.clearCookie('edu_student_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }); return { data: { loggedOut: true } }; }

  @Get('me') @UseGuards(AuthGuard)
  me(@Req() req: Request & { user: unknown }) { return { data: req.user }; }
}
