import {
  buildAvailabilityDays,
  hasBusyConflict,
  isBookableSlot,
  validateAvailabilityRange,
} from "./availability.ts";
import { zonedDateTimeToUtc } from "./time.ts";

function assertEquals(actual: unknown, expected: unknown): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    throw new Error(`Expected ${expectedJson}, got ${actualJson}`);
  }
}

Deno.test("availability range is limited to 101 real calendar days", () => {
  assertEquals(validateAvailabilityRange("2026-01-01", "2026-04-11"), null);
  assertEquals(validateAvailabilityRange("2026-01-01", "2026-04-12"), "RANGE_TOO_LARGE");
  assertEquals(validateAvailabilityRange("2026-02-31", "2026-03-02"), "INVALID_RANGE");
  assertEquals(validateAvailabilityRange("2026-03-02", "2026-03-01"), "INVALID_RANGE");
});

Deno.test("overlap uses half-open intervals", () => {
  const busy = [{
    start: new Date("2026-01-15T12:00:00.000Z"),
    end: new Date("2026-01-15T13:00:00.000Z"),
  }];

  assertEquals(
    hasBusyConflict(
      new Date("2026-01-15T13:00:00.000Z"),
      new Date("2026-01-15T14:00:00.000Z"),
      busy,
    ),
    false,
  );
  assertEquals(
    hasBusyConflict(
      new Date("2026-01-15T12:30:00.000Z"),
      new Date("2026-01-15T13:30:00.000Z"),
      busy,
    ),
    true,
  );
});

Deno.test("bookable slots exclude past times, weekends, and slots beyond 100 days", () => {
  const now = zonedDateTimeToUtc("2026-01-15", "09:00"); // Thursday

  assertEquals(isBookableSlot("2026-01-15", "09:00", now), false);
  assertEquals(isBookableSlot("2026-01-15", "10:00", now), true);
  assertEquals(isBookableSlot("2026-01-17", "10:00", now), false);
  assertEquals(isBookableSlot("2026-04-24", "10:00", now), true); // day 99, Friday
  assertEquals(isBookableSlot("2026-04-25", "10:00", now), false); // Saturday
  assertEquals(isBookableSlot("2026-04-27", "10:00", now), false); // day 102
});

Deno.test("availability combines DB-style busy intervals and keeps empty dates", () => {
  const now = zonedDateTimeToUtc("2026-01-15", "08:00");
  const days = buildAvailabilityDays("2026-01-15", "2026-01-17", now, [
    {
      start: zonedDateTimeToUtc("2026-01-15", "10:00"),
      end: zonedDateTimeToUtc("2026-01-15", "11:00"),
    },
  ]);

  assertEquals(Object.keys(days), ["2026-01-15", "2026-01-16", "2026-01-17"]);
  assertEquals(days["2026-01-15"], ["09:00", "11:00", "14:00", "15:00", "16:00"]);
  assertEquals(days["2026-01-16"], ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"]);
  assertEquals(days["2026-01-17"], []);
});