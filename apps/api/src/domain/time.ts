export const BUSINESS_TZ = 'Asia/Tashkent';

export function businessDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function tashkentDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+05:00`);
}

export function weekdayFor(date: string): string {
  const d = new Date(`${date}T12:00:00+05:00`);
  return new Intl.DateTimeFormat('en-US', { timeZone: BUSINESS_TZ, weekday: 'long' }).format(d).toUpperCase();
}

export function isTeacherAttendanceOpen(now = new Date()): boolean {
  const local = new Intl.DateTimeFormat('en-GB', { timeZone: BUSINESS_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  return local < '20:00';
}

export function validateLessonWindow(start: string, end: string) {
  const parse = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? Number(v.slice(0, 2)) * 60 + Number(v.slice(3)) : NaN;
  const s = parse(start), e = parse(end);
  if (!Number.isFinite(s) || !Number.isFinite(e) || s < 540 || e > 1200 || e <= s) return false;
  return e <= 720 || s >= 840;
}
