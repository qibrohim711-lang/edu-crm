import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AttendanceService } from './attendance.service';
import { BUSINESS_TZ } from '../domain/time';

@Injectable()
export class OccurrenceScheduler implements OnApplicationBootstrap {
  constructor(private readonly attendance: AttendanceService) {}

  async onApplicationBootstrap() {
    await this.attendance.ensureTodayOccurrences();
  }

  @Cron('5 0 * * *', { name: 'materialize-daily-lessons', timeZone: BUSINESS_TZ })
  async materializeDailyLessons() {
    await this.attendance.ensureTodayOccurrences();
  }
}
