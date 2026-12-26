import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

@Controller()
export class PublicController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('meta')
  async metadata() {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'demoMode' }, select: { value: true } });
    return { data: { demoMode: process.env.NODE_ENV === 'development' && setting?.value === 'true' } };
  }
}
