/** Civil time in a named zone, without a date library. Used by the clock and the sample-day adapter. */

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  let hour = Number(read("hour"));
  if (hour === 24) hour = 0;
  return {
    year: Number(read("year")),
    month: Number(read("month")),
    day: Number(read("day")),
    hour,
    minute: Number(read("minute")),
    second: Number(read("second")),
  };
}

/** Minutes from midnight, plus a fraction of the current minute. */
export function minuteOfDay(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  return parts.hour * 60 + parts.minute + parts.second / 60;
}

/** Zone offset in minutes east of UTC. New York in December is -300. */
export function offsetMinutes(epochMs: number, timeZone: string): number {
  const zoned = zonedParts(new Date(epochMs), timeZone);
  const utc = zonedParts(new Date(epochMs), "UTC");
  const zonedMs = Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute, zoned.second);
  const utcMs = Date.UTC(utc.year, utc.month - 1, utc.day, utc.hour, utc.minute, utc.second);
  return Math.round((zonedMs - utcMs) / 60000);
}

/**
 * UTC epoch for a clock time on a calendar date in `timeZone`.
 * `minuteOfDay` may include a fractional minute; leftover seconds are added.
 */
export function zonedLocalToEpoch(isoDate: string, minuteOfDayValue: number, timeZone: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  const whole = Math.floor(minuteOfDayValue);
  const hour = Math.floor(whole / 60);
  const minute = whole % 60;
  const second = Math.min(59, Math.round((minuteOfDayValue - whole) * 60));
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const first = offsetMinutes(asUtc, timeZone);
  let epoch = asUtc - first * 60000;
  const secondOffset = offsetMinutes(epoch, timeZone);
  if (secondOffset !== first) epoch = asUtc - secondOffset * 60000;
  return epoch;
}

export function formatIso(epochMs: number, timeZone: string): string {
  const parts = zonedParts(new Date(epochMs), timeZone);
  const offset = offsetMinutes(epochMs, timeZone);
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}
