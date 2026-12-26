import { businessDate, isTeacherAttendanceOpen, validateLessonWindow, weekdayFor } from './time';

describe('Asia/Tashkent business time', () => {
  it('uses Tashkent date rather than UTC date', () => {
    expect(businessDate(new Date('2026-12-25T20:30:00.000Z'))).toBe('2026-12-26');
  });
  it('resolves weekday for a business date', () => {
    expect(weekdayFor('2026-12-26')).toBe('SATURDAY');
  });
  it('keeps the 20:00 cutoff exclusive', () => {
    expect(isTeacherAttendanceOpen(new Date('2026-12-26T14:59:59.000Z'))).toBe(true);
    expect(isTeacherAttendanceOpen(new Date('2026-12-26T15:00:00.000Z'))).toBe(false);
  });
});

describe('lesson time validation', () => {
  it('accepts allowed windows and exact boundaries', () => {
    expect(validateLessonWindow('09:00', '12:00')).toBe(true);
    expect(validateLessonWindow('14:00', '20:00')).toBe(true);
  });
  it('rejects break overlap, break lessons and hours outside the work day', () => {
    expect(validateLessonWindow('11:00', '13:00')).toBe(false);
    expect(validateLessonWindow('12:00', '14:00')).toBe(false);
    expect(validateLessonWindow('13:00', '15:00')).toBe(false);
    expect(validateLessonWindow('08:59', '10:00')).toBe(false);
    expect(validateLessonWindow('19:00', '20:01')).toBe(false);
  });
});
