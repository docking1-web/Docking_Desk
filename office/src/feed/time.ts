import type { DeskEvent } from "./types";

/** Sample day runs from 4:30 AM through 9:00 PM ET. */
export const DAY_START = 4 * 60 + 30;
export const DAY_END = 21 * 60;

export function formatEt(minute: number): string {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.floor(minute)));
  const h24 = Math.floor(m / 60);
  const mins = m % 60;
  const ap = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${ap} ET`;
}

export function formatClock(minute: number): string {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.floor(minute)));
  const h24 = Math.floor(m / 60);
  const mins = m % 60;
  return `${String(h24).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function eventAt(events: DeskEvent[], minute: number): DeskEvent {
  let current = events[0];
  for (const event of events) {
    if (event.minute <= minute + 0.001) current = event;
    else break;
  }
  return current;
}

export function formatLongDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
