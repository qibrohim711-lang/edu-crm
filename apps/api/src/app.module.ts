import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthController } from './auth/auth.controller';
import { AuthGuard } from './auth/auth.guard';
import { OriginGuard } from './auth/origin.guard';
import { PrismaModule } from './prisma/prisma.module';
import { CoreController } from './core/core.controller';
import { CoreService } from './core/core.service';
import { OccurrenceScheduler } from './attendance/occurrence.scheduler';
import { StudentController } from './student/student.controller';
import { StudentService } from './student/student.service';
import { StudentAuthGuard } from './auth/student-auth.guard';
import { PublicController } from './public/public.controller';

@Module({ imports: [PrismaModule, AttendanceModule, ScheduleModule.forRoot(), ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }])], controllers: [AuthController, CoreController, StudentController, PublicController], providers: [CoreService, StudentService, StudentAuthGuard, OccurrenceScheduler, { provide: APP_GUARD, useClass: ThrottlerGuard }, { provide: APP_GUARD, useClass: OriginGuard }, AuthGuard] })
export class AppModule {}
