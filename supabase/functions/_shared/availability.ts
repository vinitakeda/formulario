import {
  MAX_ADVANCE_DAYS,
  MAX_AVAILABILITY_RANGE_DAYS,
  SLOT_DURATION_MINUTES,
  SLOT_TIMES,
} from "./booking.ts";
import {
  addDaysToDateKey,
  daysBetweenDateKeys,
  isValidDateKey,
  isValidTime,
  isWorkingWeekday,
  zonedDateKey,
  zonedDateTimeToUtc,
} from "./time.ts";

export type BusyInterval = {
  start: Date;
  end: Date;
};

export function intervalsOverlap(start: Date, end: Date, busyStart: Date, busyEnd: Date): boolean {
  return start.getTime() < busyEnd.getTime() && end.getTime() > busyStart.getTime();
}

export function hasBusyConflict(start: Date, end: Date, busy: readonly BusyInterval[]): boolean {
  return busy.some((interval) => {
    const busyStart = interval.start.getTime();
    const busyEnd = interval.end.getTime();
    if (!Number.isFinite(busyStart) || !Number.isFinite(busyEnd) || busyEnd <= busyStart) return false;
    return intervalsOverlap(start, end, interval.start, interval.end);
  });
}

export function validateAvailabilityRange(from: string, to: string): "INVALID_RANGE" | "RANGE_TOO_LARGE" | null {
  if (!isValidDateKey(from) || !isValidDateKey(to)) return "INVALID_RANGE";
  const difference = daysBetweenDateKeys(from, to);
  if (difference < 0) return "INVALID_RANGE";
  if (difference + 1 > MAX_AVAILABILITY_RANGE_DAYS) return "RANGE_TOO_LARGE";
  return null;
}

export function maxBookableDateKey(now: Date): string {
  return addDaysToDateKey(zonedDateKey(now), MAX_ADVANCE_DAYS);
}

/** A slot is bookable only on a working weekday, in the future, and within 100 local days. */
export function isBookableSlot(
  date: string,
  time: string,
  now: Date,
  busy: readonly BusyInterval[] = [],
): boolean {
  if (!isValidDateKey(date) || !isValidTime(time) || !isWorkingWeekday(date)) return false;
  if (!(SLOT_TIMES as readonly string[]).includes(time)) return false;
  if (date > maxBookableDateKey(now)) return false;

  let start: Date;
  try {
    start = zonedDateTimeToUtc(date, time);
  } catch {
    return false;
  }

  if (start.getTime() <= now.getTime()) return false;
  const end = new Date(start.getTime() + SLOT_DURATION_MINUTES * 60_000);
  return !hasBusyConflict(start, end, busy);
}

/** Returns every requested date, including dates with no bookable slots. */
export function buildAvailabilityDays(
  from: string,
  to: string,
  now: Date,
  busy: readonly BusyInterval[] = [],
): Record<string, string[]> {
  const rangeError = validateAvailabilityRange(from, to);
  if (rangeError) throw new RangeError(rangeError);

  const days: Record<string, string[]> = {};
  for (let date = from; ; date = addDaysToDateKey(date, 1)) {
    days[date] = SLOT_TIMES.filter((time) => isBookableSlot(date, time, now, busy));
    if (date === to) break;
  }
  return days;
}