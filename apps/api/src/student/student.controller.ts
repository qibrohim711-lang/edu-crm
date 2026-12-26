import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { Language } from '@prisma/client';
import { StudentAuthGuard } from '../auth/student-auth.guard';
import { StudentRequest } from '../auth/auth.types';
import { StudentService } from './student.service';

class LanguagePreferenceDto {
  @IsEnum(Language) language!: Language;
}

@ApiTags('Student Portal')
@Controller('student')
@UseGuards(StudentAuthGuard)
export class StudentController {
  constructor(private readonly service: StudentService) {}

  @Get('me') me(@Req() req: StudentRequest) { return { data: req.student }; }
  @Get('dashboard') dashboard(@Req() req: StudentRequest) { return this.service.dashboard(req.student.id); }
  @Get('notifications') notifications(@Req() req: StudentRequest) { return this.service.notifications(req.student.id); }
  @Patch('preferences/language') updateLanguage(@Req() req: StudentRequest, @Body() body: LanguagePreferenceDto) { return this.service.updateLanguage(req.student.id, body.language); }
}
