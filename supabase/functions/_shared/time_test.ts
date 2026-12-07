import {
  addDaysToDateKey,
  isValidDateKey,
  isValidTime,
  isWorkingWeekday,
  localDateTimeValue,
  zonedDateTimeToUtc,
} from "./time.ts";

function assertEquals(actual: unknown, expected: unknown): void {
  if (actual !== expected) {
    throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

Deno.test("date validation rejects calendar rollover and malformed values", () => {
  assertEquals(isValidDateKey("2026-02-28"), true);
  assertEquals(isValidDateKey("2024-02-29"), true);
  assertEquals(isValidDateKey("2026-02-29"), false);
  assertEquals(isValidDateKey("2026-02-31"), false);
  assertEquals(isValidDateKey("2026-13-01"), false);
  assertEquals(isValidDateKey("2026-1-01"), false);
  assertEquals(isValidDateKey("1999-12-31"), false);
});

Deno.test("time validation only accepts HH:mm in 24-hour format", () => {
  assertEquals(isValidTime("09:00"), true);
  assertEquals(isValidTime("23:59"), true);
  assertEquals(isValidTime("24:00"), false);
  assertEquals(isValidTime("9:00"), false);
  assertEquals(isValidTime("12:60"), false);
});

Deno.test("date helpers handle month boundaries and working weekdays", () => {
  assertEquals(addDaysToDateKey("2026-01-31", 1), "2026-02-01");
  assertEquals(addDaysToDateKey("2024-02-28", 1), "2024-02-29");
  assertEquals(isWorkingWeekday("2026-01-16"), true); // Friday
  assertEquals(isWorkingWeekday("2026-01-17"), false); // Saturday
  assertEquals(isWorkingWeekday("2026-01-18"), false); // Sunday
});

Deno.test("Sao Paulo conversion uses the offset in effect on the requested date", () => {
  // Brazil observed daylight saving time in January 2018 (UTC-02).
  assertEquals(
    zonedDateTimeToUtc("2018-01-15", "09:00").toISOString(),
    "2018-01-15T11:00:00.000Z",
  );
  // Standard time in July 2018 (UTC-03).
  assertEquals(
    zonedDateTimeToUtc("2018-07-15", "09:00").toISOString(),
    "2018-07-15T12:00:00.000Z",
  );
  // Current standard time, without relying on a hard-coded offset in the implementation.
  assertEquals(
    zonedDateTimeToUtc("2026-01-15", "09:00").toISOString(),
    "2026-01-15T12:00:00.000Z",
  );
});

Deno.test("local formatting round-trips an instant in the business timezone", () => {
  const instant = zonedDateTimeToUtc("2026-06-10", "16:00");
  assertEquals(localDateTimeValue(instant), "2026-06-10T16:00:00");
});