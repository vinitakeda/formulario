import { TIME_ZONE } from "./booking.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type DateParts = {
  year: number;
  month: number;
  day: number;
};

export type ZonedDateTimeParts = DateParts & {
  hour: number;
  minute: number;
  second: number;
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** Strict calendar validation; Date.parse alone would accept dates such as 2026-02-31. */
export function parseDateKey(value: string): DateParts | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2000 || year > 9999 || month < 1 || month > 12 || day < 1) return null;

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > lastDay) return null;

  return { year, month, day };
}

export function isValidDateKey(value: string): boolean {
  return parseDateKey(value) !== null;
}

export function isValidTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

export function dateKeyToEpochDay(value: string): number {
  const parts = parseDateKey(value);
  if (!parts) throw new RangeError("Invalid date");
  return Date.UTC(parts.year, parts.month - 1, parts.day) / DAY_MS;
}

export function addDaysToDateKey(value: string, days: number): string {
  const parts = parseDateKey(value);
  if (!parts) throw new RangeError("Invalid date");

  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function daysBetweenDateKeys(from: string, to: string): number {
  return dateKeyToEpochDay(to) - dateKeyToEpochDay(from);
}

export function isWorkingWeekday(value: string): boolean {
  const parts = parseDateKey(value);
  if (!parts) return false;
  const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  return weekday >= 1 && weekday <= 5;
}

export function zonedParts(date: Date, timeZone: string = TIME_ZONE): ZonedDateTimeParts {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(date)) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    // Some ICU builds format midnight as 24 even with h23.
    hour: values.hour === 24 ? 0 : values.hour,
    minute: values.minute,
    second: values.second,
  };
}

export function zonedDateKey(date: Date, timeZone: string = TIME_ZONE): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

/**
 * Convert a wall-clock time in an IANA timezone to UTC without assuming a fixed offset.
 * Throws for invalid or non-existent local times (for example, a DST spring-forward gap).
 */
export function zonedDateTimeToUtc(
  dateKey: string,
  time: string,
  timeZone: string = TIME_ZONE,
): Date {
  const date = parseDateKey(dateKey);
  const timeMatch = TIME_PATTERN.exec(time);
  if (!date || !timeMatch) throw new RangeError("Invalid local date/time");

  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const desiredAsUtc = Date.UTC(date.year, date.month - 1, date.day, hour, minute, 0);

  let candidate = desiredAsUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const actual = zonedParts(new Date(candidate), timeZone);
    const actualAsUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );
    const difference = desiredAsUtc - actualAsUtc;
    if (difference === 0) break;
    candidate += difference;
  }

  const result = new Date(candidate);
  const check = zonedParts(result, timeZone);
  if (
    check.year !== date.year ||
    check.month !== date.month ||
    check.day !== date.day ||
    check.hour !== hour ||
    check.minute !== minute
  ) {
    throw new RangeError("Local time does not exist in the configured timezone");
  }

  return result;
}

export function localDateTimeValue(date: Date, timeZone: string = TIME_ZONE): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
}