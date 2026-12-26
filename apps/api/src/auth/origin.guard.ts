import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

@Injectable()
export class OriginGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
    const origin = req.headers.origin;
    const allowed = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
    if (!origin || origin !== allowed) throw new ForbiddenException('So‘rov manbasi ruxsat etilmagan');
    return true;
  }
}
