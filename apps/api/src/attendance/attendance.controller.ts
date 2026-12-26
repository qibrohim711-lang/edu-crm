import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AttendanceStatus, RoleName } from '@prisma/client';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsNotEmpty, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AuthGuard } from '../auth/auth.guard';
import { RequestWithUser } from '../auth/auth.types';
import { Roles } from '../auth/roles.decorator';
import { AttendanceService } from './attendance.service';

class EntryDto { @IsUUID() studentId!: string; @IsEnum(AttendanceStatus) status!: AttendanceStatus; }
class BulkDto { @IsUUID() lessonOccurrenceId!: string; @IsArray() @ArrayMinSize(1) @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => EntryDto) entries!: EntryDto[]; }
class CorrectionDto { @IsEnum(AttendanceStatus) status!: AttendanceStatus; @IsString() @IsNotEmpty() @MaxLength(1000) reason!: string; }

@ApiTags('Attendance')
@Controller('attendance')
@UseGuards(AuthGuard)
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}
  @Get('today') today(@Req() req: RequestWithUser) { return this.service.today(req.user); }
  @Get('lessons/:lessonId/students') students(@Req() req: RequestWithUser, @Param('lessonId') lessonId: string) { return this.service.lessonStudents(req.user, lessonId); }
  @Get('history') @Roles(RoleName.SUPERADMIN)
  history(@Query('date') date: string) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Sana YYYY-MM-DD formatida bo‘lishi kerak');
    return this.service.history(date);
  }
  @Post('bulk') @Roles(RoleName.TEACHER)
  save(@Req() req: RequestWithUser, @Body() body: BulkDto) { return this.service.saveBulk(req.user, body.lessonOccurrenceId, body.entries); }
  @Patch(':attendanceId/correction') @Roles(RoleName.SUPERADMIN)
  correct(@Req() req: RequestWithUser, @Param('attendanceId') id: string, @Body() body: CorrectionDto) { return this.service.correct(req.user, id, body.status, body.reason); }
}
