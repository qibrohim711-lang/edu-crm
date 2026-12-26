import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Language, RoleName, Weekday } from '@prisma/client';
import { IsArray, IsBoolean, IsEnum, IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AuthGuard } from '../auth/auth.guard';
import { RequestWithUser } from '../auth/auth.types';
import { Roles } from '../auth/roles.decorator';
import { CoreService } from './core.service';

class BranchDto { @IsString() @MinLength(2) @MaxLength(120) name!: string; }
class BranchUpdateDto { @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string; @IsOptional() @IsBoolean() isActive?: boolean; }
class UserDto {
  @IsString() @MinLength(3) @MaxLength(100) username!: string;
  @IsString() @MinLength(12) @MaxLength(200) password!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) firstName!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) lastName!: string;
  @IsOptional() @IsString() phone?: string;
  @IsEnum(RoleName) role!: RoleName;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) branchIds?: string[];
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) courseIds?: string[];
}
class ScheduleDto { @IsEnum(Weekday) weekday!: Weekday; @IsString() startTime!: string; @IsString() endTime!: string; }
class GroupDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsUUID() branchId!: string; @IsUUID() courseId!: string; @IsUUID() teacherId!: string;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) students?: string[];
  @IsArray() @ValidateNested({ each: true }) @Type(() => ScheduleDto) schedules!: ScheduleDto[];
}
class StudentDto {
  @IsString() @IsNotEmpty() @MaxLength(100) firstName!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) lastName!: string;
  @IsOptional() @IsString() phone?: string; @IsOptional() @IsString() parentPhone?: string;
  @IsUUID() branchId!: string; @IsUUID() groupId!: string;
}
class CourseDto { @IsString() @MinLength(2) @MaxLength(150) name!: string; @IsOptional() @IsString() description?: string; }
class CourseUpdateDto { @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string; @IsOptional() @IsString() description?: string | null; @IsOptional() @IsBoolean() isActive?: boolean; }
class ActiveDto { @IsBoolean() isActive!: boolean; }
class SettingDto { @IsIn(['ALLOW','DENY','UNSET']) value!: string; }
class LanguagePreferenceDto { @IsEnum(Language) language!: Language; }
class UserUpdateDto { @IsOptional() @IsString() @MinLength(3) @MaxLength(100) username?: string; @IsOptional() @IsString() @MinLength(1) @MaxLength(100) firstName?: string; @IsOptional() @IsString() @MinLength(1) @MaxLength(100) lastName?: string; @IsOptional() @IsString() phone?: string | null; @IsOptional() @IsString() @MinLength(12) @MaxLength(200) password?: string; @IsOptional() @IsArray() @IsUUID('all',{each:true}) branchIds?: string[]; @IsOptional() @IsArray() @IsUUID('all',{each:true}) courseIds?: string[]; }
class GroupUpdateDto { @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string; @IsOptional() @IsUUID() courseId?: string; @IsOptional() @IsUUID() teacherId?: string; @IsOptional() @IsBoolean() isActive?: boolean; @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ScheduleDto) schedules?: ScheduleDto[]; }
class StudentUpdateDto { @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) firstName?: string; @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) lastName?: string; @IsOptional() @IsString() phone?: string | null; @IsOptional() @IsString() parentPhone?: string | null; @IsOptional() @IsBoolean() isActive?: boolean; }

@ApiTags('Core') @Controller() @UseGuards(AuthGuard)
export class CoreController {
  constructor(private readonly service: CoreService) {}
  @Get('dashboard') dashboard(@Req() req: RequestWithUser) { return this.service.dashboard(req.user); }
  @Get('branches') branches(@Req() req: RequestWithUser) { return this.service.branches(req.user); }
  @Post('branches') @Roles(RoleName.SUPERADMIN) createBranch(@Body() body: BranchDto) { return this.service.createBranch(body.name); }
  @Patch('branches/:id') @Roles(RoleName.SUPERADMIN) updateBranch(@Param('id') id: string, @Body() body: BranchUpdateDto) { return this.service.updateBranch(id, body); }
  @Get('courses') courses() { return this.service.courses(); }
  @Post('courses') @Roles(RoleName.SUPERADMIN) createCourse(@Body() body: CourseDto) { return this.service.createCourse(body.name, body.description); }
  @Patch('courses/:id') @Roles(RoleName.SUPERADMIN) updateCourse(@Param('id') id: string, @Body() body: CourseUpdateDto) { return this.service.updateCourse(id, body); }
  @Get('users') @Roles(RoleName.SUPERADMIN, RoleName.ADMIN) users(@Req() req: RequestWithUser) { return this.service.listUsers(req.user); }
  @Post('users') @Roles(RoleName.SUPERADMIN) createUser(@Body() body: UserDto) { return this.service.createUser(body); }
  @Patch('users/:id/status') @Roles(RoleName.SUPERADMIN) status(@Param('id') id: string, @Body() body: ActiveDto) { return this.service.setUserActive(id, body.isActive); }
  @Patch('users/:id') @Roles(RoleName.SUPERADMIN) updateUser(@Param('id') id: string, @Body() body: UserUpdateDto) { return this.service.updateUser(id, body); }
  @Get('groups') groups(@Req() req: RequestWithUser) { return this.service.groups(req.user); }
  @Post('groups') @Roles(RoleName.SUPERADMIN) createGroup(@Body() body: GroupDto) { return this.service.createGroup(body); }
  @Patch('groups/:id') @Roles(RoleName.SUPERADMIN) updateGroup(@Param('id') id: string, @Body() body: GroupUpdateDto) { return this.service.updateGroup(id, body); }
  @Get('students') students(@Req() req: RequestWithUser) { return this.service.students(req.user); }
  @Post('students') @Roles(RoleName.SUPERADMIN) createStudent(@Body() body: StudentDto) { return this.service.createStudent(body); }
  @Patch('students/:id') @Roles(RoleName.SUPERADMIN) updateStudent(@Param('id') id: string, @Body() body: StudentUpdateDto) { return this.service.updateStudent(id, body); }
  @Post('students/:studentId/groups/:groupId') @Roles(RoleName.SUPERADMIN) addMembership(@Param('studentId') studentId: string, @Param('groupId') groupId: string) { return this.service.addStudentToGroup(studentId, groupId); }
  @Delete('students/:studentId/groups/:groupId') @Roles(RoleName.SUPERADMIN) leaveMembership(@Param('studentId') studentId: string, @Param('groupId') groupId: string) { return this.service.removeStudentFromGroup(studentId, groupId); }
  @Get('reports/daily') reports(@Req() req: RequestWithUser, @Query('date') date: string, @Query('branchId') branchId?: string, @Query('groupId') groupId?: string, @Query('courseId') courseId?: string, @Query('teacherId') teacherId?: string) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Sana YYYY-MM-DD formatida bo‘lishi kerak');
    return this.service.report(req.user, date, branchId, groupId, courseId, teacherId);
  }
  @Get('audit-logs') @Roles(RoleName.SUPERADMIN) auditLogs() { return this.service.auditLogs(); }
  @Get('notifications') notifications(@Req() req: RequestWithUser) { return this.service.notifications(req.user.id); }
  @Patch('auth/preferences/language') @Roles(RoleName.SUPERADMIN, RoleName.ADMIN, RoleName.TEACHER)
  updateLanguage(@Req() req: RequestWithUser, @Body() body: LanguagePreferenceDto) { return this.service.updateLanguage(req.user.id, body.language); }
  @Get('settings') @Roles(RoleName.SUPERADMIN) settings() { return this.service.settings(); }
  @Patch('settings/:key') @Roles(RoleName.SUPERADMIN) updateSetting(@Req() req: RequestWithUser, @Param('key') key: string, @Body() body: SettingDto) { return this.service.updateSetting(req.user.id, key, body.value); }
}
