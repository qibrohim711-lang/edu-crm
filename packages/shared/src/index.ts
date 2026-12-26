import { z } from 'zod';

export const roles = ['SUPERADMIN', 'ADMIN', 'TEACHER'] as const;
export const attendanceStatuses = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;
export const loginSchema = z.object({ username: z.string().trim().min(1).max(100), password: z.string().min(1).max(200) });
export const attendanceItemSchema = z.object({ studentId: z.string().uuid(), status: z.enum(attendanceStatuses) });
export const bulkAttendanceSchema = z.object({ lessonOccurrenceId: z.string().uuid(), entries: z.array(attendanceItemSchema).min(1).max(200) }).refine((v) => new Set(v.entries.map((e) => e.studentId)).size === v.entries.length, 'Duplicate students are not allowed');
export type RoleName = (typeof roles)[number];
export type AttendanceStatus = (typeof attendanceStatuses)[number];
export const businessTimezone = 'Asia/Tashkent';
